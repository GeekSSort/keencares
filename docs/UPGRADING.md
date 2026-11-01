# Upgrading Medusa

Medusa itself is never edited in this project: no patches, no forks. Everything of ours lives in the places
Medusa provides (`backend/src/modules`, `src/api`, `src/admin`, `src/lib`, `src/jobs`, `src/subscribers`), and
every `@medusajs/*` package is pinned to one exact version. So nothing changes until you decide to upgrade.

## When
About twice a year, or sooner for a security fix. Medusa ships a feature version roughly every three to four
weeks; you do not need each one. Never upgrade during a busy week, and never on the live server first.

## Steps
1. **Read the release notes** of every version you are skipping (github.com/medusajs/medusa/releases). Look for
   "breaking", and for changes to: cart completion, returns and refunds, tax, pricing, inventory, the admin.
2. **On a branch**, pin the Medusa engine, admin SDK, CLI, framework, types, JS SDK and test packages to the same
   exact release (no `^`). Resolve UI packages to their co-released versions from the registry; they can use a
   different version series. Do the same in `storefront/package.json`. Then install in each:
   `node .yarn/releases/yarn-4.12.0.cjs install`.
3. **Migrate a copy of the database**, never the only one:
   `npx medusa db:migrate --execute-safe-links --execute-safe-search` in `backend/` against the local database.
4. **Start the shop** (`bash dev.sh`) and run `bash upgrade-check.sh`. It must end with "All upgrade checks passed".
5. **Look at it once by hand**: the menu order, one counter sale with a printed receipt, one return, Close the day,
   one website order through checkout.
6. Run the full suite (`bash e2e/run.sh`), then merge and deploy. The deploy keeps the previous images and goes
   back to them if the new one does not start.

## 2.22.2 compatibility and rollback
- Medusa packages, icons and UI preset are pinned to `2.22.2`; `@medusajs/ui` is `4.2.9`, matching the dashboard.
- 2.22.2 disables a payment provider whose keys are no longer in the config (it stays in the table, `is_enabled = false`), and a region cannot take a disabled one: `sync-settings` lists only enabled providers for that reason.
- Node.js must be `22.22.0` or newer. Docker and CI use Node 22; ensure existing hosts meet the minimum before upgrading.
- Keep the original database and a dump. Run migrations and test orders on a separate restored database, selected
  through the local `DATABASE_URL`. No live database or deployment is part of local verification.
- To roll back locally, stop the servers, unapply the upgrade branch with GitButler, reinstall from the previous
  lockfiles, and point `DATABASE_URL` back to the original database. Do not run older code against the migrated copy.

## What can break, and what catches it
| What | Why it is fragile | Caught by |
|---|---|---|
| Menu order, hidden Medusa links, theme | CSS that matches Medusa's own HTML (`src/admin/theme/keencares.css`) | `e2e/tests/admin/admin-shell.spec.ts` |
| The cashier redirect and theme hook | a script injected into the admin page in `medusa-config.ts` | by hand (step 5); the server-side cashier lock in `lib/roles.ts` does not depend on it |
| Sales, returns, refunds, stock, prices, tax | they call Medusa's built-in workflows, often with forced types (`as any`) that the compiler cannot check | `e2e/tests/admin/shop-books.spec.ts` (every amount to the taka) |
| A renamed or removed Medusa function | imports from `@medusajs/*` | the type check (step 2 of the script) |
| Our own money formulas | not Medusa's, but worth knowing they still hold | `yarn test:unit` |
| Website checkout, order desk, SMS | Store API and admin API changes | the full e2e suite |

## Rules that keep upgrades cheap
- Never edit anything under `node_modules`, and never add a patch for a Medusa package. If Medusa cannot do
  something, build it beside Medusa (a route, a module, a widget), not inside it.
- Keep Medusa calls in `backend/src/lib`, not in pages or routes, so a changed call is fixed in one file.
- New data goes in the `kc` module's own tables or in `metadata`; never add columns to Medusa's tables.
- A new money flow gets a line in `shop-books.spec.ts`. A new admin page gets a line in `admin-shell.spec.ts`
  and a sidebar rule in `keencares.css`.
