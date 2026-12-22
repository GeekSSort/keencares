# CLAUDE.md — KeenCares project context

Context for AI coding assistants (and new developers) working in this repo. This file holds what most tasks need. The detail for each area is in `docs/dev/notes/`: **before you change an area, read its note** (table at the end). User-facing docs are in `README.md`.

## What this is
**KeenCares** (keencares.com) is a single-vendor e-commerce store for original healthcare, supplements, beauty and baby-care products in **Bangladesh**. It replaces a Shopify store.
- Owner: Sirajul Islam (GitHub `siraajul`, repo `GeekSSort/keencares`).
- Production target: **one Contabo VPS** running Docker Compose. Keep it cheap: no paid SaaS dependencies.
- Market specifics drive most decisions:
  - BDT (৳) currency
  - Cash on Delivery first, plus bKash and SSLCommerz
  - Inside Dhaka / Outside Dhaka delivery fees
  - SMS rather than e-mail as the main channel
  - phone number as the account identity
  - Bangla text in SMS and design

## Stack (pinned on purpose — see "Version rules")
| Part | Version |
|---|---|
| backend | **Medusa 2.25.0** (Node 22.22.0+), admin at `/app` (React 19, Vite 8, Tailwind 4; see `docs/UPGRADING.md`) |
| storefront | **Next.js 16.4** (App Router, Turbopack, `output: "standalone"`), **React 19.3** |
| Styling | **Tailwind 3.4** + Medusa UI preset |
| TypeScript | 5.9 |
| Lint | ESLint 9 flat config |
| Data | PostgreSQL 16, Redis 7 |
| Infra | Docker Compose + Caddy (auto HTTPS) |
| Package manager | **Yarn 4**, bundled per app at `.yarn/releases/yarn-4.12.0.cjs` (no global yarn) |

## Repo map
```
backend/
  medusa-config.ts        modules + providers (payment: sslcommerz/bkash, notification: sms/email), admin vite theme hook
  src/modules/kc/         custom data: Review, StockAlert, Bundle, OtpCode, Popup, SupportTicket (MedusaService)
  src/modules/blog/       BlogPost
  src/modules/{sslcommerz,bkash}/   payment providers (AbstractPaymentProvider)
  src/modules/{sms,email}/          notification providers (BulkSMSBD, SMTP/nodemailer)
  src/lib/                shared logic — small leaf helpers phone.ts / dates.ts / urls.ts / taka.ts (no container, so modules/* may use them), tokens.ts (HMAC tokens), sms-texts.ts, kc-service.ts (the `kc(container)` accessor), order-feed.ts, order-meta.ts, counter-rules.ts / counter-catalogue.ts / counter-stock.ts / counter-sale.ts / counter-returns.ts (the till), orders.ts, couriers.ts,
                          courier-sync.ts, risk.ts, reviews.ts, bundles.ts, otp.ts, print.ts, barcode.ts, emails.ts
  src/api/store/*         public routes (reviews, bundles, otp, phone-auth, payments, track, order-confirmations…)
  src/api/admin/kc/*      admin routes (order cockpit data, courier booking, cod-queue, print, reviews, bundles, email-preview)
  src/api/hooks/steadfast, src/api/payments/*/return    webhooks / gateway returns
  src/api/middlewares.ts  zod validation, multer uploads, rate limits, restricted-product + bundle guards
  src/jobs/               courier-sync, back-in-stock (every 30 min)
  src/subscribers/        order.placed → SMS + e-mail; customer.created → welcome e-mail
  src/admin/              routes (Order desk, Bundles, Reviews, Support, Blog, E-mails), widgets (order-cockpit,
                          product-extras, login-brand), theme/ (keencares.css + logo, injected via vite plugin)
  src/scripts/            setup-store, import-shopify (also import-sample), sync-settings
storefront/
  src/app/[countryCode]/(main)/…      pages; (checkout)/checkout incl. complete/route.ts (gateway return)
  src/lib/data/*.ts       server actions calling Medusa (cart, checkout, pdp, bundles, otp, kc, orders…)
  src/lib/util/           money, cart-groups, bd-districts, fly-to-cart, category-theme
  src/modules/            UI: products/components/pdp/*, kc-cart/*, kc-checkout/*, bundles/*, account/*, layout/*
  src/proxy.ts            Next 16 name for middleware (region/country redirect)
  public/                 logo, PWA icons, sw.js, offline.html, keencares-logo-email.png
tools/mock-gateways/      fake SSLCommerz/bKash/Steadfast/Pathao/CarryBee/SMS on :4010 for local end-to-end tests
deploy/                   setup-vps.sh, deploy.sh, backup.sh (Contabo)
docs/                     README banner + screenshots
```

## Run / build / check
```bash
bash dev-setup.sh          # one time (Docker Postgres :5433, Redis :6380, migrate, seed, import, admin user)
bash dev.sh                # daily: installs, migrates, runs backend :9000 + storefront :8000
# inside backend/ ("y" = node .yarn/releases/yarn-4.12.0.cjs)
y sync-settings            # apply delivery fees, free delivery, region payment providers from .env
npx medusa db:generate kc  # after changing a model in src/modules/kc (or: blog)
npx medusa db:migrate --execute-safe-links --execute-safe-search   # flags avoid an interactive prompt
npx tsc --noEmit           # TS1479/TS1470 errors in src/admin are expected (vite-built ESM) — ignore those only
y lint                    # ESLint 9, small rule set (unused code, empty blocks); CI runs it after tsc
# inside storefront/
npx tsc --noEmit && npx eslint src --quiet
npx next build             # must pass before pushing UI changes
```
Without keys, SMS and e-mail are **logged**, not sent. Look for `[sms:dev]`, `[email:dev]` and `[otp:dev] <phone> -> <code>` in the backend output.

## Rules for every change

### Money, tax and stock
- Medusa v2 amounts are whole currency units (BDT, *not* cents). Format with `convertToLocale` (storefront) or `taka()` (backend).
- Money formulas live in `backend/src/lib/finance.ts`, each with a unit test. Never write one inline in a route or page.
- Never show a shopper `item_subtotal`: use `shelfSubtotal()` and `taxLine()` (`lib/util/tax.ts`). An old price goes through `getProductPrice` or `believableWas`.
- Adding or taking pieces off the shelf is `changeStock`, not `setStock` (that one is for a count by hand).
- New code that changes what a shopper sees in the catalogue (price, sale, stock, name, photo) calls `bumpCatalogVersion()`.
- New code that shows products to shoppers from `query.graph` or SQL checks `websiteShows()`.
- A form that adds money or stock sends `request_key` (`useRequestKey`) and its route runs inside `onceByKey`.

### Orders, customers and metadata
- Order state lives in `order.metadata`; write it with `setOrderMeta()`. An order's stage and what may change it come from `lib/order-lifecycle.ts` (`stageOf`, `courierMove`, `canBook`, `canCancel`, `canMarkDelivered`, `withOrderLock`), never your own `if`s.
- Read lists of orders with `readOrders()` (`lib/order-feed.ts`) and other full lists with `readRows()` / `graphAll()` (`lib/read-all.ts`), never a big fixed `take`.
- Every `kc_` metadata key is registered in `lib/order-meta.ts`. One the website or app sends on a cart also goes in `CART_META_ALLOWED`.
- **Never name a metadata key `raw_*`:** Medusa treats it as a BigNumber and corrupts it and its sibling. For the same reason stock is read from `raw_stocked_quantity`.
- Updating a **category's** or the **store's** metadata replaces all of it; a product's is merged. Save store settings with `saveStoreMeta`.
- **Product extras** are in `product.metadata`: `kc_highlights`, `kc_how_to_use`, `kc_ingredients`, `kc_warnings`, `kc_who`, `kc_faq`, `kc_mrp`, `kc_expiry`, `kc_refill_days`, `kc_restricted` and others.
- Phones go through `normalizeBdPhone()` (`01XXXXXXXXX`; match the `+88` and `88` variants when querying). A typed phone never proves who someone is.
- Guests with no e-mail get `${phone}@phone.invalid`: check `hasRealEmail()` before sending mail, and hide these addresses in the UI.
- Bundle lines share `metadata.kc_bundle_group`: their quantity is locked, and removing one removes the group.

### Payments, providers and messages
- Never trust a gateway's browser redirect: verify server-to-server before `completeCartWorkflow`.
- A cart id from an address or body goes through `requireCartId()`.
- Every outgoing `fetch` carries `signal: timeoutSignal()` (`lib/http-timeout.ts`).
- SMS, e-mail and Telegram helpers never throw: a failed message must not break an order.
- Courier settings come from `courierConfig()`, never from the env directly; courier names from `courierLabel()` / `courierName()`.
- Read env flags with `flag()` and base-URL overrides with `realBaseUrl()` (`lib/flags.ts`), never by comparing with `"true"`.
- Ad and analytics events go through `track()`, never `gtag` / `fbq` directly. Never send Umami a name, phone, address or order id; put `data-private` on blocks that show them.

### Backend code
- No import cycles. `lib/*` never imports `api/` or `admin/`; `admin/*` never imports the backend; `modules/*` import only the leaf lib files allowed in `layering.unit.spec.ts`. No backend file over 600 lines.
- Never name a folder `test`, `unit-tests` or `integration-tests` under `backend/src`: `medusa build` leaves it out.
- A route that edits, deletes or changes something calls `record()` (`lib/activity.ts`) with the old and new value. A new record type gets its edit and delete along with its add.
- A new till route is added to `TILL` in `lib/roles.ts`, or cashiers get a 403.
- Keep `resolutions` and `overrides` in `backend/package.json` the same: production installs with npm and does not use `yarn.lock`.
- A changed `/store` route, or a new `/admin/kc` one an app would use, is updated in `docs/mobile-api/build.py`, then rebuilt.

### Admin screens
- The users are shop staff, not technical people: one job on one screen, save inline, few clicks, keys as well as mouse.
- Use `@medusajs/ui`, `@tanstack/react-query` and `sdk` from `src/admin/lib/sdk.ts`. Start a page from `Hero` (`admin/components/visual.tsx`).
- Text is `<T en="…" bn="…" />` or `tt("…", "…")`, one language at a time. Number boxes use `numberBox()`, never `type="number"`, so Bangla digits work.
- Colours for payment ways, statuses, modes and staff come from `admin/lib/colors.ts`.
- A new page needs its sidebar `order` rule in `keencares.css`, a line in `MORE` and an icon in `PAGE_ICON` in `mobile-shell.js`. A setting the owner may change is a row on **Shop settings**.
- On phones: phone-only CSS, the main action marked `data-kc-fab`, and `usePhoneStep()` for a form or panel opened over a page.
- Never use an `<aside>` (the stylesheet paints it as the sidebar), and search `keencares.css` before naming a class.
- The shop's street address is shown nowhere (the owner's decision).

### Storefront code
- `lib/` never imports `modules/` or `app/`, `modules/` never imports `app/`, no import cycles, no file over 600 lines (`src/lib/structure.check.mts`).
- Data access goes through server actions in `src/lib/data`; revalidate with `revalidateTag(await getCacheTag("carts"), { expire: 0 })`. A `"use server"` file may export only async functions (only `next build` catches it).
- One person's data (cart, customer, orders) is read with `cache: "no-store"`.
- Links use `LocalizedClientLink` or `publicPath()`; never write the country code into an address.
- Text is `t("English", "বাংলা")` from `getT()` (server) or `useT()` (client). Shop phone, e-mail, hours and social links come from `getShopDetails()` / `useShop()`, delivery charges from `getDeliveryRules()`; never print `SITE.phone` or `DELIVERY_BASE`.
- Product lists read `FIELDS_LIST`: add a field there before a card uses it.
- A bag change is wrapped in `trackBag`; the count is `useBagCount`.
- No list has page numbers: use `InfiniteList`.
- Overlays are `NativeDialog` or `Sheet`, never `role="dialog"` with a hand-made focus trap.
- A new page folder is listed as public or private in `lib/util/page-cache.ts`; a dynamic route gets a `loading.tsx` at least one screen tall that awaits nothing.
- JSON-LD uses `jsonLd()`. Every `next/image` has `sizes`; widths come only from the lists in `next.config.js`. A new third-party script or host is added to the CSP there.
- Before writing HTML, CSS or client-side JS, search the `modern-web-guidance` skill. Browser target: Baseline Widely available.

### Storefront design
- Colours are the `blk-*` tokens in `globals.css`, never a hex: green `#00873F` is primary, lime the one accent, `blk-page` the background. Check light **and** dark mode; light is the default.
- Use the shared parts before writing a class string: `Pill` / `pillClass()`, `SectionHeading` / `SectionHead`, `CtaButton`, `SoftCard`, `QuickAdd`.
- Soft cards on the home page, footer, banners, reviews and product page: no 2px ink outlines or hard offset shadows there.
- `text-[Npx]` uses only 12, 14, 16, 18, 20, 24, 28, 32, 36, 40, 44, 48, 56, 64, 72, 80, 96. Headlines `.kc-shout`, Bangla display text `.kc-bn`.
- Icons are Phosphor, from `modules/common/icons/kc-icons.tsx`; never hand-drawn.
- A product photo sits on `bg-blk-photo`.
- Animate behind `motion-safe:` or a reduced-motion fallback.
- Phones should feel like an app: check 390px, no sideways overflow, tap targets at least 44px, fixed bottom bars placed with `var(--kc-tab)`.
- Social proof comes only from real reviews and sales; invent nothing. Copy is plain English with Bangla where it helps; SMS is short Bangla.

## Version rules (don't "upgrade" blindly)
- **Tailwind stays 3.4 in the storefront** (its Medusa UI preset doesn't support v4). The admin is Tailwind 4: use the v4 names there, such as `rounded-xs`.
- **ESLint stays 9:** `eslint-config-next` 16 plugins break on v10.
- **Next 16 conventions:** `proxy.ts` (not `middleware.ts`), async `params`/`searchParams`, `revalidateTag(tag, { expire: 0 })`, `images.qualities`, `dangerouslyAllowLocalIP` for local images. Read `storefront/node_modules/next/dist/docs/` before using unfamiliar Next APIs (see `storefront/AGENTS.md`).
- **Upgrading Medusa:** follow `docs/UPGRADING.md` and run `bash upgrade-check.sh` (versions pinned, types, unit tests, and the `@upgrade` e2e specs: `tests/admin/shop-books.spec.ts` for the till's money flows and `tests/admin/admin-shell.spec.ts` for the menu). Never patch a Medusa package or edit `node_modules`; a new money flow or admin page gets a line in those specs. Two more upgrade checks run with the unit and e2e suites: `lib/__tests__/admin-icons.unit.spec.ts` (every icon the admin imports from `@medusajs/icons` still exists) and `e2e/tests/admin/look.spec.ts` (stat cards and banners still have a real background colour, i.e. the `ui-tag-*` names still match). The cashier guard has its own test (`roles.unit.spec.ts`): a new page that must stay owner-only needs a case there only if it is under a till path.
- **Backend package name stays `medusa-starter-default`:** renaming it broke the Yarn workspace once.
- **Don't commit `storefront/next-env.d.ts` changes** made by `next dev` (it points at `.next/dev/types`).

## Testing and release
- **Before pushing:** run tsc + eslint + `next build`, and look at changed UI at desktop width and at 390px. `bash ci-local.sh` runs CI's steps.
- **`bash sqaloop.sh` (skill `sqaloop`) is the gate to `main`:** run it after every new feature; only a fully green run goes to staging, then main.
- Unit tests are `yarn test:unit` in `backend/`; storefront rule checks are `*.check.mts` (`node --experimental-strip-types`). Put a new decision in a pure function with a test. Some rules are copied between apps and drift tests compare them: change every copy.
- The Playwright suite is in `e2e/` (`bash e2e/run.sh`). Selectors live in `e2e/pages`, never in a spec. Tests must never text real numbers.
- **A push to `staging` or `main` deploys that stack.** Production's database is separate from the one on your Mac, so data travels as a one-time seed script.
- **The repository is public, with its whole history:** never commit a secret, a customer list, a database dump or a personal address.
- **CLAUDE.md and the notes are pages of the docs site:** put text like `<category>` in backticks, or the docs build (and the deploy) fails.

## Git
- **Remote:** `https://github.com/GeekSSort/keencares`, default branch `main` (production).
- **Branch flow: feature branch → `dev` → `staging` → `main`.** Everyone, including AI assistants, works like this:
  1. Make a branch from `dev` (`name/short-topic`) and open a pull request **into `dev`**. Write `Closes #N` in it. The `backend` and `storefront` checks must pass. Merge with **Squash**.
  2. `dev` is the integration branch: it collects reviewed work and has **no server**, so nothing deploys when you merge into it.
  3. When `dev` is OK, open a pull request **`dev` → `staging`** and merge it with a **merge commit**. Staging rebuilds from a GitHub webhook (see `deploy/DOKPLOY.md`). **QA checks staging.**
  4. When QA approves, open a pull request **`staging` → `main`** and merge it with a **merge commit**. Production rebuilds as soon as the merge lands on `main`.
  - **Never squash a promotion** (`dev` → `staging`, `staging` → `main`): a squash makes a new commit the older branch does not contain, so the branches drift and conflict (this happened: `staging` and `main` ended up 17 and 7 commits apart until they were merged back together). Only feature pull requests are squashed.
  - **A fix for production** (a hotfix): branch from `main`, pull request into `main`, then merge `main` back into `staging` and `dev` (merge commits) so nothing is lost.
  - `main`, `staging` and `dev` are protected the same way: pull request required, checks `backend` and `storefront` must pass, no force pushes or deletions. An issue closes when its pull request reaches `main`, not before.
  - Never delete `dev` or `staging`: do not turn on "delete branch on merge" in the repository settings (a promotion pull request has `dev` as its source).
- **Commit identity:** `Sirajul Islam <shirajulislamparvez@gmail.com>`.
- **Never commit:** `.env`, `.env.local`, uploads (`backend/static/`), backups, `node_modules`, `.next`, `.medusa`, `.yarn/cache`.
- **Commit messages:** a short imperative subject plus a body explaining *why*.

## Still to build (as of Oct 2026)
- **Cart recovery link:** the abandoned-cart SMS links to `/cart`, which only shows the bag on the device that made it.
- **bKash / SSLCommerz and courier booking** (Steadfast, Pathao, CarryBee) have never run with real keys.

## Notes by area (read the one you are changing)

| Note in `docs/dev/notes/` | Read it before you touch |
|---|---|
| `orders.md` | orders, the Order desk, couriers, webhooks, bKash / SSLCommerz, delivery fees |
| `accounts-settings.md` | customer or staff sign-in, phone numbers, rate limits, env flags, Shop settings, shop details |
| `till.md` | the till, returns, credit, cash closing, receipts, scanners, held sales |
| `money-stock.md` | formulas, tax, Inventory, purchases, write-offs, expiry, discounts and sales, reports, loyalty |
| `products-admin.md` | adding or editing products, categories, brands, bundles, hiding a product, CSV import, exports |
| `admin.md` | any admin page: layout, sidebar, phone shell, dashboard, colours, wording, History, load size |
| `storefront-design.md` | colours, type, cards, header, footer, dark mode, icons, blog cards, phone feel |
| `storefront-home.md` | home page shelves, hero, banners, offer pages, popups, category menu, admin Blog |
| `storefront-products.md` | the product page, category / Winter / list pages, addresses, photos, share pictures, old prices |
| `storefront-checkout.md` | the bag, drawer, Add button, checkout, quick order, promo codes, login page |
| `storefront-performance.md` | search, the fast catalogue read, page weight, images, fonts, caching, errors, CSP, dialogs, sitemap |
| `marketing.md` | Pixel / GA4 / consent, Umami, ad pages, Ads, Order map, reminders, Telegram, the customer's shelf |
| `deploy.md` | deploy scripts, Docker, Dokploy, Cloudflare, backups, seeds, uptime, error alerts |
| `testing.md` | sqaloop, e2e, GitHub Actions, Dependabot, Medusa upgrades, layering rules |
| `apps.md` | `app/`, `desktop/`, `docs/mobile-api/` |
