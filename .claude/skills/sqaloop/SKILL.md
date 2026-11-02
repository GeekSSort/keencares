---
name: sqaloop
description: The KeenCares QA loop. Use after building or changing any feature, and always before anything is merged to main (also when the user says "sqaloop", "run the tests then main", or "test and release"). Builds, smoke, unit, functional, quality, then the full e2e suite; fix and re-test on failure; main only when every stage is green.
---

# SQA loop

One rule: **nothing reaches `main` until `bash sqaloop.sh` ends with "ALL STAGES PASSED".** The script (repo root) runs the
stages from cheap to expensive and stops at the first failure.

| # | Stage | What it proves |
|---|---|---|
| 1 | build | backend / storefront / app type-check, lint, `next build`, deploy scripts parse |
| 2 | smoke | the `@smoke` e2e tests: the shop is alive (fails fast) |
| 3 | unit | backend unit tests, storefront `*.check.mts` rule checks |
| 4 | functional | API, checkout, orders, account, sign-in, storefront, admin flows |
| 5 | quality | accessibility, SEO, visual snapshots, phone layout |
| 6 | e2e | the whole Playwright suite: the final gate |

## The loop

1. Build the feature. Add or update the tests that cover it (a unit test for a rule, an e2e spec for a flow; page objects in `e2e/pages`, never selectors in a spec).
2. `bash sqaloop.sh --fix-stock` (Docker must be running; `--fix-stock` raises the local dev stock for the run and puts it back).
3. **Green:** go to "Release" below.
4. **Red:** the script names the stage. Decide which of three it is, then fix that and nothing else:
   - **a real bug** (the product is wrong): fix the code;
   - **a stale test or snapshot** (the product is right, the test is old): fix the test; regenerate a visual baseline only after looking at `checkout-expected.png` / `-actual.png` / `-diff.png` in `e2e/reports/artifacts/<test>/`;
   - **setup or data** (the stack, stock, a port): fix the setup. Do not edit tests to hide it.
5. Re-run **from the failed stage** (`bash sqaloop.sh --from <stage> --fix-stock`). A code fix can break an earlier stage, so when you changed product code, re-run from `build`. Repeat 4 and 5 until green. Never skip a stage, never mark a failing test `skip` to get through, never loosen an assertion to match a bug.

## Release (only when green)

1. Commit on a branch (GitButler, `type(scope): summary`). Push. Open a PR **into `staging`**; before merging check `gh pr view <n> --json baseRefName` says `staging` (a PR once switched to `main` by itself and went to production).
2. CI green on the PR: `backend`, `storefront`, `deploy-files`. The `Kilo Code Review` check fails on every PR (no credits) and is ignored.
3. Merge into `staging` and wait for the Dokploy deploy: `gh run list` shows `Deploy (Dokploy)`, and the staging containers are rebuilt (a deploy can sit behind a production build, so "did not start a deployment" after 60 s is not always a failure: look at Dokploy's deployment list before re-running).
4. Open the PR `staging` → `main`, CI green, merge. Check production: `https://keencares.com`, `https://api.keencares.com/health`, and that Googlebot / GPTBot are still answered with 200.

## Known traps (each cost time once)

- **No buyable product:** the checkout tests need a single-variant, unrestricted product with more than 2 in stock; local dev stock is deliberately 1. Medusa reads `raw_stocked_quantity`, not `stocked_quantity` (`--fix-stock` handles both). If a run is interrupted: `bash sqaloop.sh --restore-stock`.
- **Docker is not running:** the local database and Redis come from `docker-compose.dev.yml`; open Docker Desktop first.
- **Ports 8000 / 9000 / 4010 busy:** a leftover dev server blocks the stack. Stop it (`bash e2e/run.sh down`, or the process on that port); never leave a preview server running while you test.
- **Only one e2e run at a time:** two runs share the database and the ports.
- **Staging is behind a Cloudflare Access login** and cannot be tested by the suite; the suite runs on the local stack by design.
- Failures come in groups: read the first error of each group before changing anything (99 of 100 failures once had one cause).
