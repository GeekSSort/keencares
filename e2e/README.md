# KeenCares E2E tests

Playwright tests for the storefront (`:8000`), the Store API and the admin (`:9000/app`), plus a local
load test and a bug log. Everything here is test code; nothing in it ships to customers.

## Run it

```bash
cd e2e && npm install            # once
bash run.sh                      # starts mocks + the stack, runs everything, stops what it started
bash run.sh tests/checkout       # any Playwright arguments work
bash run.sh up                   # start the stack with mocks and leave it running
E2E_MOCKS=1 npx playwright test  # run against a stack started with "up"
bash run.sh down                 # stop it
npm run report                   # open the HTML report (reports/html)
```

`run.sh` starts `tools/mock-gateways` and `dev.sh` with the SMS and courier settings pointed at the
mock server, as environment variables. `backend/.env` is never edited.

**Why `E2E_MOCKS` matters.** Placing an order or asking for a login code sends an SMS. The app only
accepts real-looking Bangladeshi numbers, so against a backend with real SMS keys a test would text a
stranger. Tests that send SMS are therefore skipped unless `E2E_MOCKS=1`, and `run.sh` only sets it
for a stack it started itself. If you start the backend yourself with the mock env from
`tools/mock-gateways/README.md`, export `E2E_MOCKS=1` to tell the suite so.

Admin tests need a dedicated admin user: `bash scripts/create-admin.sh` creates one in the local
database and saves its login in `e2e/.env` (git-ignored). Without it the admin project is skipped.

## Layout

```
config/      env.ts (URLs, flags, read from e2e/.env) · test-data.ts (customers, phones, money parsing)
pages/       page objects: one class per screen, the only place selectors live
fixtures/    index.ts: page objects + data fixtures (product, productInBag, placedOrder, registered)
utils/       backend-api.ts (Store API client) · mocks.ts (SMS/courier mock client) · seo.ts · a11y.ts
tests/
  storefront/  smoke, bag, product states, contact form
  checkout/    COD, validation matrix, totals and submission, online gateways
  orders/      tracking page, SMS confirm link
  auth/        phone sign-up, sign-in, reset, SMS-code login
  account/     order history, access between customers
  api/         Store API contracts and edge cases (OTP, accounts, orders, tickets, reviews)
  admin/       order desk: confirm -> book courier -> delivered, cancel, access control
  seo/         robots, sitemap, canonicals, schema, noindex, status codes
  a11y/        axe-core WCAG 2.1 AA
  visual/      screenshot comparison (baselines in tests/visual/__screenshots__)
  mobile/      390px layout: overflow, field sizes
load/        load.mjs: read-only load test
bugs/        bugs.json (source of truth) -> bug-log.xlsx
reports/     HTML report, results.json, traces/videos of failures (git-ignored)
```

Projects (`playwright.config.ts`): `desktop` (everything except mobile/admin), `phone` (390x844: mobile
layout, COD checkout, a11y, visual), `admin` (signed-in admin session, saved once by `auth.setup.ts`).

## Conventions

- **Page objects only.** Specs call page-object methods; selectors live in `pages/`. The app renders
  separate phone and desktop markup, so page objects pick the visible one (`BasePage.visible`).
- **No fixed sleeps.** Web-first assertions and `expect.poll` wait for the real condition.
- **Each test makes its own data** (a fresh bag, order, phone number), so tests run in parallel and in
  any order. Test orders are easy to spot: name "E2E Tester", address "E2E test order - do not ship".
- **Known bugs stay visible.** A test for behaviour that is currently broken is marked
  `knownBug("BUG-00X", …)`. It is expected to fail; when the bug is fixed it starts passing, Playwright
  reports that, and the mark must be removed. See `bugs/bug-log.xlsx`.
- **Rate limits.** API tests send their own `X-Forwarded-For`, so each has a separate bucket. UI tests
  go through the storefront, which shares one bucket (BUG-001): the UI sends at most 4 OTP requests and
  1 contact ticket per run. Two full runs inside ten minutes can hit the OTP limit.

## Visual tests

```bash
npx playwright test tests/visual                     # compare with the baselines
npx playwright test tests/visual --update-snapshots  # after an intended design change
```

Baselines are per project and per OS (`desktop-darwin`, `phone-darwin`): fonts render differently on
Linux, so CI needs its own baselines generated on the CI machine. Until it has them, the GitHub run
(`.github/workflows/e2e.yml`: pull requests into `staging`, and by hand) leaves the visual tests out.
Catalogue-driven areas are masked.

## Load test

```bash
node load/load.mjs                          # 20 virtual users, 30 s
node load/load.mjs --stages 5,20,50         # ramp
node load/load.mjs --target api             # Store API only
```

Read-only: it never adds to a bag, orders, or asks for a code. It exits 1 when a scenario's p95 goes
over `--max-p95` (2000 ms) or errors go over `--max-errors` (1%). Results are saved in `load/results/`.
Numbers from `next dev` on a laptop are not VPS numbers; for anything you will quote, run it against
`next build && next start`.

## Bug log

`bugs/bugs.json` is the source of truth. After changing a status there:

```bash
python3 bugs/build_bug_log.py    # rewrites bugs/bug-log.xlsx
```

## Not covered yet

- bKash / SSLCommerz payments: the specs exist but skip themselves, because those providers are not
  enabled for the region in the local database (`yarn sync-settings` with the mock env enables them).
- Bundles and restricted products: the catalogue has neither, so there is nothing to test against.
- Review photo upload, back-in-stock SMS job, courier-sync job timing, e-mail content.
- Browsers other than Chromium.
