# CLAUDE.md — KeenCares project context

Context for AI coding assistants (and new developers) working in this repo. Read this before changing code. User-facing docs are in `README.md`.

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
| backend | **Medusa 2.21.2** (Node 20+/22), admin at `/app` |
| storefront | **Next.js 16.3** (App Router, Turbopack, `output: "standalone"`), **React 19.3** |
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
  src/lib/                shared logic — bd.ts (phone utils, SMS texts, HMAC tokens), orders.ts, couriers.ts,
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
tools/mock-gateways/      fake SSLCommerz/bKash/Steadfast/Pathao/SMS on :4010 for local end-to-end tests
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
# inside storefront/
npx tsc --noEmit && npx eslint src --quiet
npx next build             # must pass before pushing UI changes
```
Without keys, SMS and e-mail are **logged**, not sent. Look for `[sms:dev]`, `[email:dev]` and `[otp:dev] <phone> -> <code>` in the backend output.

## Conventions
- **Money formulas live in `backend/src/lib/finance.ts`** (sales rule, gross and net profit, average cost, refunds, cash drawer) as plain functions, each checked by `src/lib/__tests__/finance.unit.spec.ts` (`yarn test:unit`). Change a formula there, never inline in a route or page, and add a test with it. Books are exact to the paisa (a percentage discount can leave paisa on an order); only the cash drawer is rounded to whole taka. `taka()` prints paisa when an amount has them.
- **Money:** Medusa v2 amounts are whole currency units (BDT, *not* cents). Format with `convertToLocale` (storefront) or `taka()` (backend).
- **Phones:** always run them through `normalizeBdPhone()` → `01XXXXXXXXX`. Store in that form and match variants (`+88…`, `88…`) when querying.
- **Guests with no e-mail** get `${phone}@phone.invalid`. Use `hasRealEmail()` before sending mail, and hide these addresses in the UI.
- **Order state lives in `order.metadata`:**
  - `kc_confirmation` (pending | confirmed | cancelled), `kc_payment` (cod | prepaid)
  - `kc_courier` {name, consignment_id, tracking_code, tracking_url, status, courier_status, …}
  - `kc_note`, `kc_staff_note`
  - Write with `setOrderMeta()`, which re-reads before merging.
- **Never name metadata keys `raw_*`.** Medusa treats them as BigNumber and corrupts both the key and its sibling (this broke `raw_status` once; it's now `courier_status`).
- **SMS / e-mail helpers never throw.** A failed message must not break an order flow.
- **Payments:** never trust the browser redirect. Always re-verify with the gateway server-to-server before `completeCartWorkflow`. The SSLCommerz IPN completes orders on its own.
- **Product extras live in `product.metadata`:**
  - `kc_origin`, `kc_importer`, `kc_net_qty`, `kc_mrp`, `kc_batch`, `kc_expiry` (YYYY-MM), `kc_refill_days`
  - `kc_highlights` (newline list), `kc_how_to_use`, `kc_ingredients`, `kc_warnings`
  - `kc_videos` [{url, title}], `kc_restricted` (blocks add-to-cart server-side)
- **Bundles:** line items carry `metadata.kc_bundle_group/kc_bundle_id/kc_bundle_title` with custom `unit_price` + `compare_at_unit_price`. Middleware locks quantity changes, and removing one item removes the whole group.
- **Rate limits** are in-memory per IP (`lib/rate-limit.ts`). That's fine for the single-server setup; move to Redis if you ever scale out.
  - The IP comes from `clientIp()`: `X-Forwarded-For` is believed only when the peer is on a private address (Caddy, the storefront container, localhost). The storefront forwards the shopper's IP on non-GET `sdk.client.fetch` calls (`lib/config.ts`). Checked by `yarn test:unit`.
- **Storefront data access** goes through server actions in `src/lib/data`. Revalidate with `revalidateTag(await getCacheTag("carts"), { expire: 0 })`. Cookies use `sameSite: "lax"`, which is required for the gateway round trip.
- **Admin extensions** use `@medusajs/ui`, `@tanstack/react-query`, and `sdk` from `src/admin/lib/sdk.ts` (session auth). Admin print pages open via `openPrint()`.

## Info pages & business details
- `storefront/src/lib/site.ts` (`SITE`) holds the phone numbers, hours, address, socials, licences, delivery days and return windows. The footer, the info pages, the product delivery box and checkout all read from it. Keep the `process.env.NEXT_PUBLIC_*` references literal, or client bundles won't get them.
- Info pages live under `app/[countryCode]/(main)/{about,contact,faq,delivery,returns,terms,privacy}` and share `modules/info/info-page.tsx` (hero, Bangla summary, side nav, numbered sections). Add a new page to `INFO_PAGES` there.
- Contact form → `POST /store/support-tickets` → `SupportTicket` (`KC-Tyymmdd-XXXX`, due in 72 h). It sends an SMS receipt, e-mails `SUPPORT_EMAIL`/`STORE_EMAIL`, and sends an e-mail receipt if the customer gave one. Staff work tickets in admin **Support**.

## Admin dashboard
- Admin **Dashboard** (`backend/src/admin/routes/dashboard`), data from `lib/dashboard.ts` via `GET /admin/kc/dashboard`: sales today / 7 days / 30 days, a 14-day chart (website and counter stacked), what is waiting for staff, best sellers and products running low.
- "Sales" means the value of orders placed, cancelled ones left out; a COD order counts on the day it is ordered. Days are Dhaka days (`dhakaMidnight()` / `dhakaDay()` in `lib/bd.ts`).
- Profit is gross profit: what products sold for minus their cost price. The cost price is `variant.metadata.kc_cost`, entered on admin **Inventory** (or the `cost` column of `yarn set-stock`). The `order.placed` subscriber `order-cost.ts` copies it onto each order line (`order_line_item.metadata.kc_cost`), so later cost changes leave old sales alone; orders from before fall back to today's cost. Read that snapshot from the `order_line_item` entity: `items.metadata` on an order read is the versioned order-item metadata and does not carry it. Products with no cost price are left out and counted separately.
- Expenses: admin **Expenses** (`backend/src/admin/routes/expenses`, model `kc_expense`, API `/admin/kc/expenses`) holds running costs (rent, salaries, ads...), one line per payment, dated by Dhaka day (`spent_on` "YYYY-MM-DD"). The dashboard's net profit is the last 30 days of gross profit minus the expenses of the same 30 days. Product purchase cost does not go here; that is the cost price. Categories are listed in `api/admin/kc/expenses/validators.ts` and mirrored in the page.
- The chart is inline SVG, no chart library. Its two series colours were checked with the dataviz palette validator for light and dark; keep the legend, tooltip and table view if you change it.
- The sidebar's grouping (Today / Catalogue / Customers and marketing) is CSS `order` rules in `src/admin/theme/keencares.css`; a new admin page needs a rule there or it lands in the last group.

## Counter sales (the physical shop)
- Staff ring up walk-in customers in admin **Counter sale** (`backend/src/admin/routes/counter`): scan a barcode or search by name, choose cash / bKash / card, optional customer phone, then a till receipt prints (80 mm, `doc=receipt` in `lib/print.ts`).
- Logic is in `backend/src/lib/counter.ts`; API under `/admin/kc/counter/{items,sales,barcode}`.
- A counter sale is a normal order built the same way as a website order (cart → `completeCartWorkflow`), so prices, promotions and stock are shared. It is then captured and marked delivered at once.
- What marks it is `order.metadata.kc_channel = "counter"` (plus `kc_counter_payment`). Check with `isCounterOrder()`: the `order.placed` subscriber sends nothing for these and the Order desk leaves them out.
- It uses a ৳0 delivery option named "Shop counter", created on first use with `enabled_in_store = false` so the website can never pick it.
- Stock: the Shopify import left stock tracking **off** for products that were available (`manage_inventory: false`), so they sell without limit until counted. Entering a quantity (admin **Inventory**, or `STOCK_FILE=stock.csv yarn set-stock` for a `sku,quantity` file) calls `setStock()`, which creates the inventory item and level and turns tracking on. Tiles show Not counted / N in stock / Low (≤5) / Out of stock.
- Admin **Inventory** (`backend/src/admin/routes/stock`, `GET /admin/kc/stock`, `listStock()`) is the simple inventory page: every product, its status, and one box for the shelf count. It replaces Medusa's Inventory link in the sidebar (hidden by CSS; still at `/app/inventory`, linked as "Advanced").
- Returns: receipts and invoices print `KC<display_id>` as a Code 128 barcode and a QR code (`qrSvg()` in `lib/barcode.ts`). Scanning one at the till (or typing `KC-209`, or the Return button) opens the return drawer (`admin/components/counter-return.tsx`). `returnAtCounter()` runs Medusa's return workflows in one go (request → confirm → receive, which restocks counted products), records the refund on the payment and logs it in `order.metadata.kc_returns`. API: `GET/POST /admin/kc/counter/returns`. Today's drawer totals do not subtract refunds yet.
- Scanner: a keyboard-mode scanner types into the scan box. A serial-mode scanner is read with Web Serial (`useScanner` in the counter page; Chrome / Edge only, "Connect scanner" once).
- Purchases: admin **Purchases** (`backend/src/admin/routes/purchases`, model `kc_purchase`, `lib/purchases.ts`, API `/admin/kc/purchases`). Saving one adds each line's quantity to the shelf count (`setStock`) and sets the cost price to the quantity-weighted average of what was on the shelf and what arrived (`setCost`). The supplier is a name on the purchase (no supplier table); what is owed is `total - paid`, paid off with `POST /admin/kc/purchases/:id/pay`. Purchases cannot be deleted, because the stock has already moved.
- Cash closing: "Close the day" on the till (`admin/components/cash-closing.tsx`, model `kc_cash_closing`, `lib/cashup.ts`, API `/admin/kc/counter/closing`). Expected cash = what the last closing left in the drawer + cash counter sales since then (payment amounts, not `order.total`, which drops after a return) - cash refunds since then (`refundsSince()` reads `order.metadata.kc_returns`). The figures are recomputed on the server at save time.
- Staff roles: `user.metadata.kc_role` is `cashier` or absent (owner). `cashierGuard` in `lib/roles.ts` runs on every `/admin/*` request and lets a cashier reach only the till routes (`/admin/kc/counter/{items,sales,returns,barcode,customer,closing}`, `/admin/kc/print`) plus a few read-only routes the admin shell needs. A new till route must be added to `TILL` there or cashiers get a 403. The owner sets the role on the user's page (widget `staff-role.tsx`, `POST /admin/kc/staff/:id`). The script in `medusa-config.ts` adds `kc-cashier` to `<html>` and sends a cashier back to `/app/counter`; that part is tidiness only. A newly invited user is an owner until changed.
- Barcodes: a scanned code matches a variant's `barcode`, `ean`, `upc` or `sku`. An unknown barcode can be linked to a product from the same screen ("Use this barcode").

## Promotional banners
- The client adds them in admin **Banners** (`backend/src/admin/routes/banners`): image (1600x400), optional phone image (800x600), link, where (after any home page section: `placement` is a slot such as `after_hero`, `after_why` or `after_trending`, listed in `api/admin/kc/banners/validators.ts`; there is no slot above the hero), start and end time, on/off, order.
- Model `kc_banner` in `src/modules/kc`; admin API `/admin/kc/banners`; `GET /store/banners` returns only banners that are live now (active and inside their dates).
- Storefront: `getBanners()` in `lib/data/kc.ts` (cached 60 s, so schedules take effect within a minute) and `modules/home/components/promo-banners`. Nothing renders when no banner is live.

## Promo popups
- The client adds them in admin **Popups** (`backend/src/admin/routes/popups`): headline, text, optional picture, discount code and button, colour, trigger (after a wait / when leaving / on the thank-you page), which pages, "show again after N days", start and end time, on/off. The code is only displayed; it must exist in Promotions.
- Model `kc_popup`; admin API `/admin/kc/popups`; `GET /store/popups` returns the live ones (cached 60 s by `getPopups()`).
- Storefront: `modules/layout/components/promo-popup`, mounted in the `(main)` layout. Rules: one popup per visit (`sessionStorage`), a closed popup stays away for its frequency (`localStorage`), never on bag / checkout / account, bottom sheet on phones. Phones have no exit-intent signal, so a scroll back up after half the page stands in.

## Design system (storefront)
- **Look:** "colour-blocked & bold". Brand green `#00873F` is primary (darkened from the logo's `#009245` so white text on it passes WCAG AA at 4.6:1; don't revert). Use `text-blk-leaf` for green text on light surfaces.
- **Colour tokens:** the interface uses four colours only: white / paper `#F3F6F1`, ink `#10201A`, brand green `#00873F` and one bright accent, lime `#BDEB3B` (`blk-lime`; a touch greener and less fluorescent than the original `#D4F53C`. A pale pastel version was tried and looked dull).
  - Rose, sky, sun, cobalt, tangerine, violet and plum are still defined in `tailwind.config.js` but are no longer used in components; don't reintroduce them.
  - Outside the four on purpose: `bg-red-100` for cancelled / error states and amber for warnings and low stock (add `kc-light` so the text stays dark in dark mode).
  - Category colours live in `lib/util/category-theme.ts`: bright, clear blocks with ink text (supplements keeps the brand green with white text); product photos sit on the pale `tint`, never on the bright block. They are for the nav dots, the bento, category banners and hero slides only.
- **Dark mode:** `class="dark"` on `<html>`, set before paint by `THEME_SCRIPT` (saved choice in `localStorage["kc-theme"]`, else the device). Toggle: `modules/layout/components/theme/theme-toggle.tsx`; logo swaps via `BrandLogo`.
  - `blk-ink`, `blk-paper`, `white`, `kc-ink/forest/muted/mist` and the hard shadow (`rgb(var(--kc-shadow))`) are CSS variables in `globals.css` ("Theme"), so most UI flips with no `dark:` classes.
  - Colour blocks (lime, sun, rose, sky, green, cobalt…) keep light-mode inks inside them. A dark band that must stay dark (marquee, "Trending" section, bundle tile) gets `kc-light`.
  - Product photo wells stay white (multiply-blended images). Scrims use a fixed `bg-[#0A110D]/50`, never `bg-blk-ink/…`.
  - Write new hard shadows as `shadow-[4px_4px_0_rgb(var(--kc-shadow))]`, never a hex.
- **Type scale:** `text-[Npx]` uses only 12, 14, 16, 18, 20, 24, 28, 32, 36, 40, 44, 48, 56, 64, 72, 80, 96 (a few giant banner headings above 96 are one-offs). Don't add in-between sizes such as 13, 15 or 17.
- **Type:** headlines use `.kc-shout` (Anek Bangla, condensed, heavy). Body is Hind Siliguri. Use `.kc-bn` for Bangla display text. Fonts are self-hosted via fontsource; no Google Fonts requests.
- **Components:** `border-2 border-blk-ink`, big radii (`rounded-[28px]`, pills), hard offset shadows `shadow-[4px_4px_0_#10201A]`.
- **Animation:** user-facing UI should be animated (`animate-kc-pop`, `kc-fade-up`, `kc-wiggle`, sheet / slide keyframes in `globals.css`), always behind `motion-safe:` or a reduced-motion fallback.
- **Phones should feel like a native app:**
  - bottom `TabBar` (hidden on product pages, which have their own buy bar) and the hide-on-scroll header (`--kc-head` CSS var for sticky offsets)
  - bottom sheets, tap press states, `env(safe-area-inset-bottom)`
  - check 390px width and avoid horizontal overflow (`min-w-0` / `minmax(0,1fr)` on grid children)
- **Copy:** plain English with Bangla where it helps. SMS texts are Bangla and short (70-char segments).

## Version rules (don't "upgrade" blindly)
- **Tailwind stays 3.4:** the Medusa UI preset doesn't support v4.
- **ESLint stays 9:** `eslint-config-next` 16 plugins break on v10.
- **Next 16 conventions:** `proxy.ts` (not `middleware.ts`), async `params`/`searchParams`, `revalidateTag(tag, { expire: 0 })`, `images.qualities`, `dangerouslyAllowLocalIP` for local images. Read `storefront/node_modules/next/dist/docs/` before using unfamiliar Next APIs (see `storefront/AGENTS.md`).
- **Backend package name stays `medusa-starter-default`:** renaming it broke the Yarn workspace once.
- **Don't commit `storefront/next-env.d.ts` changes** made by `next dev` (it points at `.next/dev/types`).

## Testing approach
- **Gateways:** run `node tools/mock-gateways/server.js` and set the `*_BASE_URL` overrides (see its README). Use `curl localhost:4010/_log?path=sms` to read sent SMS.
- **End-to-end:** the Playwright suite lives in `e2e/` (see `e2e/README.md`). `bash e2e/run.sh` starts the mocks and the stack with the mock env, runs everything, and stops what it started.
  - It covers COD checkout (validation, totals, tracking, SMS confirm link), phone sign-up / sign-in / reset, Store API edge cases, the admin order desk (confirm → book courier → delivered), SEO, accessibility (axe), visual snapshots and the 390px layout.
  - Not covered yet: bKash / SSLCommerz (specs skip until the providers are enabled for the region), bundles, restricted products, review photo upload.
  - Tests that send SMS only run with `E2E_MOCKS=1`, so they can never text real numbers. Specs use page objects from `e2e/pages`; never put selectors in a spec.
  - Open bugs are tracked in `e2e/bugs/bugs.json` (→ `bug-log.xlsx`), and their tests are marked `knownBug("BUG-00X")`.
  - `node e2e/load/load.mjs` is a read-only load test; run it against `next build && next start`, not `next dev`.
- **Before pushing:** run tsc + eslint + `next build`, and look at changed UI at desktop width and at 390px.

## Deploy
- **Live now:** shared Contabo VPS `13.140.141.131`, code in `/opt/apps/keencares`, plain http on the IP (`docker-compose.ip.yml`): shop `:3040`, API and admin `:4040`. Traefik there belongs to other sites; don't run `setup-vps.sh` on it.
- **Pipeline:** push to `main` → CI → `.github/workflows/deploy.yml` sends that commit over ssh and the server runs `deploy/ci-receive.sh` (database copy, `deploy.sh`, back to the previous images if it fails). Host, user and URLs are written in the workflow; the only secret is `VPS_SSH_KEY`.
- The server runs an installed copy of `ci-receive.sh` (`/usr/local/bin/keencares-deploy`): reinstall it by hand after changing that file.

## Git
- **Remote:** `https://github.com/GeekSSort/keencares`, branch `main`.
- **Commit identity:** `Sirajul Islam <shirajulislamparvez@gmail.com>`.
- **Never commit:** `.env`, `.env.local`, uploads (`backend/static/`), backups, `node_modules`, `.next`, `.medusa`, `.yarn/cache`.
- **Commit messages:** a short imperative subject plus a body explaining *why*.

## Still to build (as of Oct 2026)
- **Bangla/English switch.**
- **Meta Pixel + CAPI and GA4.**
- **Abandoned-cart SMS and refill reminders.** Consent is stored as `cart.metadata.kc_sms_ok`.
