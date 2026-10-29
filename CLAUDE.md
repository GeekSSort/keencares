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
| backend | **Medusa 2.22.1** (Node 22.22.0+), admin at `/app` |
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
- **Sales tax (VAT / GST):** set by the owner on admin **Tax** (`routes/tax`, `lib/tax.ts`, `GET/POST /admin/kc/tax`): on or off, name, rate, whether shelf prices include it, registration number. Country buttons only fill in usual values; nothing is fixed to Bangladesh. The settings live in `store.metadata.kc_tax` and are pushed into Medusa's tax engine (the tax region's default rate, and the tax-inclusive price preference), so every cart and order works it out and stores `tax_total`. A product can have its own rate (`setProductTax()`, a tax rate with a product rule, code `kc-product-<id>`; 0 = exempt). Profit uses sales net of tax (`item.total - item.tax_total`). The monthly figure (`lib/tax-report.ts`) is tax collected on sales minus the tax typed on purchases (`kc_purchase.tax`). In the storefront never use `item_subtotal` for what the shopper sees: with tax-inclusive prices it has the tax removed; use `shelfSubtotal()` and `taxLine()` from `lib/util/tax.ts`.
- **Phones:** always run them through `normalizeBdPhone()` → `01XXXXXXXXX`. Store in that form and match variants (`+88…`, `88…`) when querying.
- **Guests with no e-mail** get `${phone}@phone.invalid`. Use `hasRealEmail()` before sending mail, and hide these addresses in the UI.
- **Order state lives in `order.metadata`:**
  - `kc_confirmation` (pending | confirmed | cancelled), `kc_payment` (cod | prepaid)
  - `kc_courier` {name, consignment_id, tracking_code, tracking_url, status, courier_status, …}
  - `kc_note`, `kc_staff_note`
  - Write with `setOrderMeta()`, which re-reads before merging.
- **Never name metadata keys `raw_*`.** Medusa treats them as BigNumber and corrupts both the key and its sibling (this broke `raw_status` once; it's now `courier_status`).
- **Courier keys** (Steadfast, Pathao, the Steadfast webhook token) and on/off live on admin **Courier settings** (`routes/couriers`, `lib/courier-settings.ts`, `/admin/kc/couriers`), in `store.metadata.kc_couriers` with secrets encrypted by `COOKIE_SECRET` (changing it loses them). A saved value wins; an empty one falls back to `.env`. Courier functions take the container and read `courierConfig()`; never read the `STEADFAST_*` / `PATHAO_*` env directly.
  - The page (`routes/couriers/page.tsx`) shows one card per courier with a status that means something: green Connected (balance for Steadfast), red Problem (the courier's message, or "could not reach" for network errors), orange Not set up / Almost ready (Pathao without a Store ID), grey Switched off / Checking. The status is a live `POST /admin/kc/couriers/test` made when the page opens and after every save, not a stored value. A saved secret shows as dots with **Change** (it never comes back to the browser); "Save and test" saves first because the test reads what is saved. The Steadfast card also shows the webhook address to paste into Steadfast (`<backend origin>/hooks/steadfast`), steps, and "Make one for me" for the webhook token (visible only until saved). A card folds to one row (chevron): it starts open when the courier is not set up or has a problem, folded when it works or is off, and stays open while there are unsaved edits; the webhook block is a `<details>` that starts open only until a token is saved. **On a phone (`usePhone()` in `components/kc.tsx`)** both couriers start folded as tappable rows (status line under the name, the switch at the right), only one opens at a time, the webhook block starts folded, the long help text is hidden, and Save / Save and test sit in a bar that stays above the tab bar (`.kc-sticky-act`).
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
- The dashboard is grouped the way the owner reads it: **Today** (three big tiles: sales with the website / counter split, profit, cash in the drawer), **Website orders** (confirmation, delivery and cancellation rates), **Look at these first** (expired, expiring within 90 days, out of stock, not selling in 30 days), **Money** (cash on delivery still unpaid, supplier and customer dues, refunds today, this month's expenses, stock value at cost), tax when on, and **Last 30 days** (three big tiles). Only the few figures read daily are big tiles (`Stat` / `Group`); the rest are rows of one card (`List`), two columns wide, to keep the page calm. A new figure is a row in a `List`, not a new tile. Each tile or row links to the page where the thing is dealt with.
- Expiry: `product.metadata.kc_expiry` ("YYYY-MM", good until the last day of that month; `lib/expiry.ts`, unit-tested). It is entered on Inventory (under the product name), on a purchase line, or in Add product. A product bought more than once can have several dates on the shelf; see "Expiry batches" below.
- "Sales" means the value of orders placed, cancelled ones left out; a COD order counts on the day it is ordered. Days are Dhaka days (`dhakaMidnight()` / `dhakaDay()` in `lib/bd.ts`).
- Profit is gross profit: what products sold for minus their cost price. The cost price is `variant.metadata.kc_cost`, entered on admin **Inventory** (or the `cost` column of `yarn set-stock`). The `order.placed` subscriber `order-cost.ts` copies it onto each order line (`order_line_item.metadata.kc_cost`), so later cost changes leave old sales alone; orders from before fall back to today's cost. Read that snapshot from the `order_line_item` entity: `items.metadata` on an order read is the versioned order-item metadata and does not carry it. Products with no cost price are left out and counted separately.
- Expenses: admin **Expenses** (`backend/src/admin/routes/expenses`, model `kc_expense`, API `/admin/kc/expenses`) holds running costs (rent, salaries, ads...), one line per payment, dated by Dhaka day (`spent_on` "YYYY-MM-DD"). Entering one is two steps on the page: tap what it was for, type the amount and press Enter (today unless changed; "Same as last time" repeats a regular cost). The dashboard's net profit is the last 30 days of gross profit minus the expenses of the same 30 days. Product purchase cost does not go here; that is the cost price. Categories are listed in `api/admin/kc/expenses/validators.ts` and mirrored in the page.
- The chart is inline SVG, no chart library. Its two series colours were checked with the dataviz palette validator for light and dark; keep the legend, tooltip and table view if you change it.
- Filters: a list page narrows with `Pick` drop-downs and `ClearFilters` from `admin/components/kc.tsx`, in the row under the title (the first option is the label and means "everything"). History (kind of change, who, dates), Inventory (category, missing cost / barcode / expiry) and Reviews (rating) filter on the server; the Order desk (area, payment), Purchases (supplier, still owed), Expenses (tap a bar) and Reminders (website / counter, sort) filter what is already loaded or pass `where` / `sort`.
- **Phones and tablets (under 1024px) get an app shell**: a bottom tab bar (Today, Orders, Counter, Inventory, More) and a "More" sheet with every other page, from `src/admin/theme/mobile-shell.js`, styled at the end of `keencares.css`. Medusa has no slot for a global layout piece, so the script is inlined into the admin page by the vite hook in `medusa-config.ts` (like the CSS and the cashier script) and builds plain DOM; it switches pages with `history.pushState` plus a `popstate` event, which Medusa's router follows without a reload. Labels follow the shop language (`localStorage["kc-lang"]`, Bangla when `bn`). It is hidden on wide screens, for cashier logins (they only have the till) and on login pages, and slides away while a box has focus (the keyboard). A **new admin page** that should be on the bar or in More needs a line in `TABS` / `MORE` in that file, next to its sidebar `order` rule. Fixed bars at the bottom of a page (the till's `kc-pay-bar`) must sit above the tab bar: give them that class or an equivalent offset. Boxes are forced to 16px on phones so iOS does not zoom in. **The More sheet is a modal bottom sheet** (all in `mobile-shell.js`, styled under "a modal bottom sheet" in `keencares.css`): grab handle (swipe the top down to close), title with the signed-in email (`/admin/users/me`), a close button, a search box that filters pages in both languages, an icon on every page (`PAGE_ICON`, keyed by the last part of the address), a **Recent** row of the last four pages opened from it (`localStorage["kc-more-recent"]`, the current page left out), the page list scrolling in the middle, and a footer that never scrolls away (Sign out, and Open the shop inside the phone app). It sits on the tab bar, shrinks above the keyboard, and Back closes it. A new page needs an icon in `PAGE_ICON` or it gets a plain circle.
- **How a phone screen must behave** (the rules the shell and the till follow; a new page should too):
  - **App bar on top** (`#kc-topbar`): the screen's name (from the page's registered label, or `window.__KC_TITLE__` while a page shows a step), and a **back arrow on every screen that is not one of the four tabs**. Medusa's own top bar is hidden on phones, and `PageHead` titles carry `kc-page-title` so the name is not shown twice.
  - **Back always goes up one level, never out of the app by accident.** A page that opens a step or a sheet gives it a history entry (`history.pushState`) and closes it on `popstate`; the phone's Back button, the swipe and the arrow then all do the same. The till's payment screen does this; so does the More sheet. A page with a step open sets `window.__KC_BACK__` (what the arrow does) and `__KC_TITLE__`, and clears them when it ends; while set, the tab bar steps aside (`html.kc-flow`) so the step's buttons are in thumb reach.
  - **Primary action at the bottom, in thumb reach** (the till's Pay bar sits above the tab bar). No hover-only controls, no keyboard-shortcut hints (`Key` is hidden under 768px), targets at least 44px.
  - **Never pop the keyboard up on its own on a touch screen** (`(pointer: coarse)`): no `autoFocus` on boxes the person has not tapped; quick-pick buttons (cash amounts) before typing.
  - **Pages are made phone-friendly in `keencares.css` under `@media (max-width: 767px)` (the end of the file), never by changing what a computer sees.** Shared rules: 40/44px buttons and boxes, less side padding, a drop-down row may wrap, `.kc-filters` is one scrolling line, `PageHead` (`.kc-head`) lets its buttons drop under the title. A table becomes a list of cards by giving it `className="kc-rows"` and each cell a `data-label` (Inventory is the model): the attributes are invisible on a computer. **After a phone change, check the desktop did not move**: take a layout fingerprint of every page at 1280px (rounded boxes of `#medusa aside, main, main *`, hashed) before and after, and compare. Pages that load data show different element counts if the wait is too short; compare two runs after the change instead.
  - **Lists over cards on a phone** (the till defaults to the compact list), one screen, one job; sheets instead of modals; a light vibration on add, tab change and a finished sale (`navigator.vibrate`).
- The sidebar's grouping (Today / Catalogue / Customers and marketing) is CSS `order` rules in `src/admin/theme/keencares.css`; a new admin page needs a rule there or it lands in the last group.

## Counter sales (the physical shop)
- Staff ring up walk-in customers in admin **Counter sale** (`backend/src/admin/routes/counter`): scan a barcode or search by name, choose cash / bKash / card, optional customer phone, then a till receipt prints (80 mm, `doc=receipt` in `lib/print.ts`).
- Logic is in `backend/src/lib/counter.ts`; API under `/admin/kc/counter/{items,sales,barcode}`.
- A counter sale is a normal order built the same way as a website order (cart → `completeCartWorkflow`), so prices, promotions and stock are shared. It is then captured and marked delivered at once.
- What marks it is `order.metadata.kc_channel = "counter"` (plus `kc_counter_payment`). Check with `isCounterOrder()`: the `order.placed` subscriber sends nothing for these and the Order desk leaves them out.
- It uses a ৳0 delivery option named "Shop counter", created on first use with `enabled_in_store = false` so the website can never pick it.
- Stock: the Shopify import left stock tracking **off** for products that were available (`manage_inventory: false`), so they sell without limit until counted. Entering a quantity (admin **Inventory**, or `STOCK_FILE=stock.csv yarn set-stock` for a `sku,quantity` file) calls `setStock()`, which creates the inventory item and level and turns tracking on. Tiles show Not counted / N in stock / Low (≤5) / Out of stock.
- Admin **Inventory** (`backend/src/admin/routes/stock`, `GET /admin/kc/stock`, `listStock()`) is the simple inventory page: every product, its status, and one box for the shelf count. It replaces Medusa's Inventory link in the sidebar (hidden by CSS; still at `/app/inventory`, linked as "Advanced").
- A till discount is added as line adjustments flagged tax-inclusive when prices include tax; without the flag the tax is added to the discount (৳15 off took ৳17.25 off at 15% VAT).
- Discount at the till: a whole-taka amount typed on the payment step (5% / 10% shortcuts fill it in). `sellAtCounter()` shares it over the cart lines by value with `spreadDiscount()` and adds it as line adjustments (code `COUNTER`) before the payment is set up, so the receipt, later refunds and profit all use the reduced price. Stored as `order.metadata.kc_counter_discount`. Any login that can use the till can give one.
- Returns: receipts and invoices print `KC<display_id>` as a Code 128 barcode and a QR code (`qrSvg()` in `lib/barcode.ts`). Scanning one at the till (or typing `KC-209`, or the Return button) opens the return drawer (`admin/components/counter-return.tsx`). `returnAtCounter()` runs Medusa's return workflows in one go (request → confirm → receive, which restocks counted products), records the refund on the payment and logs it in `order.metadata.kc_returns`. API: `GET/POST /admin/kc/counter/returns`. 
- Scanner: a keyboard-mode scanner types into the focused box. A serial-mode scanner is read with Web Serial (`useScanner` in `admin/lib/scanner.ts`; Chrome / Edge only, "Connect scanner" once); the till, Inventory and Purchases use it. A scan while the "Add a product" panel is open goes to its barcode box (a `kc-scan` window event).
- Adding products by barcode: "Add a product" starts with the barcode box. An unknown barcode opens it with the barcode filled in from three places: the till ("It is a new product", owner only), Inventory (search for a barcode no product has) and Purchases ("Add as a new product", which also puts the new product on the purchase).
- Purchases: admin **Purchases** (`backend/src/admin/routes/purchases`, model `kc_purchase`, `lib/purchases.ts`, API `/admin/kc/purchases`). Saving one adds each line's quantity to the shelf count (`setStock`) and sets the cost price to the quantity-weighted average of what was on the shelf and what arrived (`setCost`). The supplier is a name on the purchase (no supplier table); what is owed is `total - paid`, paid off with `POST /admin/kc/purchases/:id/pay`. The page shows only who is owed and what was bought; recording a delivery is the "New purchase" screen, which asks three questions in order (who from, what arrived, how much was paid). Paying a supplier is `POST /admin/kc/purchases/pay-supplier` (`paySupplier()`), which takes the money off their oldest unpaid purchases first.
- Cash closing: "Close the day" on the till (`admin/components/cash-closing.tsx`, model `kc_cash_closing`, `lib/cashup.ts`, API `/admin/kc/counter/closing`). Expected cash = what the last closing left in the drawer + cash counter sales since then (payment amounts, not `order.total`, which drops after a return) - cash refunds since then (`refundsSince()` reads `order.metadata.kc_returns`). The figures are recomputed on the server at save time.
- Staff roles: `user.metadata.kc_role` is `cashier` or absent (owner). `cashierGuard` in `lib/roles.ts` runs on every `/admin/*` request and lets a cashier reach only the till routes (`/admin/kc/counter/{items,sales,returns,barcode,customer,closing}`, `/admin/kc/print`) plus a few read-only routes the admin shell needs. A new till route must be added to `TILL` there or cashiers get a 403. The owner sets the role on the user's page (widget `staff-role.tsx`, `POST /admin/kc/staff/:id`). The script in `medusa-config.ts` adds `kc-cashier` to `<html>` and sends a cashier back to `/app/counter`; that part is tidiness only. A newly invited user is an owner until changed.
- Discount codes: admin **Discount codes** (`routes/discounts`) is a short front for Medusa promotions (code, % or taka off, on/off). Medusa's own Promotions link is hidden in the sidebar by CSS and reachable from that page as "More options". **On a phone** the page has two tabs (Codes, Automatic sales), each add form is behind a "New code" / "New sale" button, and a row is two lines (name and switch, then the amount with Change and Delete at 44px); forms get the class `kc-form` (full-width fields, shared-width choices, big buttons, in `keencares.css`). The shop's own admin screens show one language at a time, English or Bangla, chosen by the owner in Settings > Store (`widgets/shop-language.tsx`, kept in `store.metadata.kc_lang`). Write text as `<T en="…" bn="…" />` or `tt("…", "…")` from `admin/lib/lang.tsx`; never show both side by side (it was tried and crowded the screen). The till is fully translated; other pages have their headings and main actions translated and the rest still in English.
- Automatic sales: the second section of **Discount codes** (`lib/sales.ts`, API `/admin/kc/sales`, History kind `autosale.*`). A % or ৳ off, no code, on the whole shop / one category / chosen products, between two dates. Each is a Medusa price list of type `sale` marked `metadata.kc_sale` (its setup), so the website, bag, checkout and till show the sale price with the base price crossed out; Medusa charges the lowest price, so overlaps are safe. Prices are a snapshot taken from the regular selling price (the imported sale price when there is one, else the base price; `regularPrices()`), via `salePrice()` in `lib/finance.ts` (whole taka, at least ৳1). They do not follow later price changes: "Refresh prices" works them out again. `setPrice()` changes the price under a kc sale and refreshes the sales that hold the product; `setOldPrice()` refuses a product whose only "old price" is the sale's.
- Staff use the keyboard and the scanner more than the mouse, so every admin flow works from the keys and shows the key on the button (`Key`, `enterNext` in `admin/components/kc.tsx`). The till: Enter in the empty scan box takes payment, Enter in a payment box confirms, Enter on Done starts the next customer; F2 does the next step from anywhere; Esc goes back; + and - change the last line; F7 / F8 / F9 pick cash / bKash / card; F4 return; F10 close the day; arrows move across product tiles. Purchases: F2 opens and saves, Enter walks along a line. Expenses: 1-9 pick the kind. Inventory and Add product: Enter moves to the next box. Avoid F1, F3, F5, F6, F11, F12 (the browser's own).
- Everything staff enter can be corrected where it is listed: an expense (pencil on its row), a purchase's details or the whole purchase (`editPurchase()` / `deletePurchase()`, which takes its quantities back off the stock), a discount code's amount, a product's name / photo / category / barcode (the name in the Inventory row opens the short panel, `editProduct()`), how a counter sale was paid (`editCounterPayment()`, owner only) and the most recent cash closing (`editLastClosing()`, owner only). A new record type needs its edit and delete at the same time as its add. Returns and refunds are not editable: they are financial records.
- The admin's users are shop staff, not technical people: keep one job on one screen, save inline, and count clicks. Inventory (`routes/stock`) is that one screen for a product: quantity, cost price and selling price in a row, Enter saves and moves down. The selling price is `setPrice()` in `lib/counter.ts`: it changes the price the customer pays (the price-list sale price when there is one, else the base price). "Add product" on that page (`components/add-product.tsx`, `lib/quick-product.ts`, `POST /admin/kc/products`) replaces Medusa's three-step create form. The Order desk confirms or cancels from the row. **On a phone** its four stage tabs scroll in one row, the help text is hidden, the print buttons appear only once an order is ticked, search and the two filters take two short rows, a cancelled order carries a red Cancelled badge, and "No courier is connected yet" is a full-width tappable block (`usePhone()`; the rest is `.kc-orders` in `keencares.css`).
- Barcodes: a scanned code matches a variant's `barcode`, `ean`, `upc` or `sku`. An unknown barcode can be linked to a product from the same screen ("Use this barcode").

## Importing the catalogue (Shopify CSV)
- Admin **Import products** (`backend/src/admin/routes/import`, owner only, in the Catalogue group): choose the Shopify `products_export_1.csv`, see a preview, press Import, watch a progress bar. Medusa's own Products > Import is not used: it shows no progress, loses its errors (the failure notification goes to a "feed" provider this shop does not have) and rejects Shopify's columns.
- Pure half: `lib/shopify-csv.ts` (CSV reader, `fromShopify()`, `categoryFor()`, `duplicateTitles()`; `shopify-csv.unit.spec.ts`). Database half: `lib/import-catalogue.ts` (`preview()`, `startImport()`, `currentJob()`). API: `POST /admin/kc/import/preview` (multipart `file`, creates nothing), `POST /admin/kc/import/start` `{id}`, `GET /admin/kc/import` (the page polls it every second while running).
- What it does to a product: web address kept (a character that is not URL safe, such as "®", is dropped: Medusa rejects the whole batch for one), `Pack: Default` single variant unless Shopify has a real option, selling price in BDT, SKU (leading apostrophe stripped; a SKU used twice in the file, or already by another product in the shop, is left blank, because a SKU clash would fail that product), up to all pictures, description as plain text, the shop's sales channel and shipping profile, `manage_inventory: false` (counted later on Inventory). The category is a guess from Shopify's category path, tags and title (`categoryFor()`; the first matching rule wins). A product whose web address is already in the shop is skipped, never changed, so a file can be imported twice safely.
- Not imported: compare-at (crossed-out) prices, tags, cost price, barcode, expiry, stock counts, brands.
- The preview and the running job are kept in server memory (one server), so a restart forgets them: choose the file again. Products are created 10 at a time so the bar moves smoothly; if a batch fails, its products are retried one by one so only the bad one is reported. The page shows four steps (choose, check, adding, done), the bar with speed and time left, and the last 8 products added (`job.recent`). It is reached from the sidebar, right under Products (CSS `order: 20`); a widget on the Products list was tried and Medusa draws it below the list, out of sight.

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
- **Upgrading Medusa:** follow `docs/UPGRADING.md` and run `bash upgrade-check.sh` (versions pinned, types, unit tests, and the `@upgrade` e2e specs: `tests/admin/shop-books.spec.ts` for the till's money flows and `tests/admin/admin-shell.spec.ts` for the menu). Never patch a Medusa package or edit `node_modules`; a new money flow or admin page gets a line in those specs.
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
- **Docs site:** `docs/` (VitePress) is served by the `docs` container behind one login (`DOCS_USER` / `DOCS_PASSWORD` in the server's `.env`). `deploy.sh` builds and starts it only when `DOCS_PASSWORD` is set; with no password the container refuses to start. On the IP setup it answers on `DOCS_PORT` (5040), with a domain on `DOCS_DOMAIN` through Caddy. Its guide pages are cut from `README.md` at build time, so the manual is still written there.

## Git
- **Remote:** `https://github.com/GeekSSort/keencares`, branch `main`.
- **Commit identity:** `Sirajul Islam <shirajulislamparvez@gmail.com>`.
- **Never commit:** `.env`, `.env.local`, uploads (`backend/static/`), backups, `node_modules`, `.next`, `.medusa`, `.yarn/cache`.
- **Commit messages:** a short imperative subject plus a body explaining *why*.

## Credit, split payment, write-offs, batches (the till's money rules)
- **How a sale was paid** is `order.metadata.kc_counter_parts`, e.g. `{ cash: 300, bkash: 200 }` or `{ due: 790 }` (`splitPayment()` in `lib/finance.ts`; read it with `partsOf()` in `lib/counter.ts`, which also handles older orders that only have `kc_counter_payment`). The till sends the main `payment` plus an optional `also: { method, amount }`; the main method takes the rest. Never add up a method from `kc_counter_payment` alone.
- **Credit (baki):** method `due`. The customer's number is required. What is still owed on a sale is `dueLeftOn(order)`: the `due` part, less `metadata.kc_due_paid` (collections) and returns refunded `by: "due"`. `listDues()` / `collectDue()` (oldest sale first); till drawer "Dues", API `/admin/kc/counter/dues` (cashiers may use it). Cash collected goes into the drawer (`cashState().cash_collected`). Medusa still records the order's payment as captured; the debt lives only in the metadata.
- **Cashier discount limit and the owner's daily SMS** are `store.metadata.kc_rules` (`lib/shop-rules.ts`, Settings > Store > "Shop rules"). The limit is checked in `sellAtCounter()` from the login's role, never from the browser. The SMS (`SMS.dayClosed`) is sent when the day is closed.
- **Write-offs:** damaged / expired / lost pieces are taken off the shelf with "Write off" on an Inventory row (`lib/writeoffs.ts`, model `kc_writeoff`, `/admin/kc/writeoffs`), never by lowering the quantity by hand: the loss (pieces x cost) comes off net profit. Undo puts the pieces back.
- **Expiry batches:** a purchase line with an expiry is a batch (kept in `kc_purchase.items[].expiry`). `batchesLeft(stock, batches, base)` in `lib/expiry.ts` says which dates are still on the shelf, assuming the oldest sells first; `product.metadata.kc_expiry` is the date of pieces no delivery explains, and typing it on Inventory (`kc_expiry_at`) replaces every earlier delivery. The dashboard lists one line per date still on the shelf.
- **Reports and lists:** `GET /admin/kc/report?month=YYYY-MM` is the month's books as CSV (`lib/report.ts`, same formulas as the dashboard through `lib/profit.ts`); `GET /admin/kc/purchases/reorder` is what to buy, by last supplier.
- **Barcode labels:** `GET /admin/kc/print/barcodes?variant_id=&count=&size=` (Inventory > Labels). A product with no barcode or SKU is given a 12-digit shop barcode starting `20`, saved on the variant. Label sizes are in `LABEL_SIZES` in `lib/print.ts`.
- **Held sales** ("Hold this sale") are kept on the server (model `kc_held_sale`, API `/admin/kc/counter/held`, `DELETE /held/:id`, in `TILL`), so every till computer sees them and a cleared browser loses nothing. Sales held in the old `localStorage` key `kc-held-sales` are sent up once on the next visit. Taking one back puts the current sale on hold in its place.
- **Till sounds** (`admin/lib/sound.ts`, Web Audio, no files): `play("add" | "error" | "sale")` is a scanner beep, a low double buzz (out of stock, unknown barcode, failed sale) and a "ka-ching". The bell button on the till turns them off, kept in `localStorage["kc-till-sound"]`. Browsers lock sound until the first click or key press; `sound.ts` unlocks on that.
- **The till on a phone (under 768px)** is three screens, each with its own history entry so Back goes up one level: the products with a green bar at the bottom (total, "N items · Review", Pay), the **Bag** (`review` state in `routes/counter/page.tsx`: the sale section, hidden on a phone until Review is tapped, or when the bag is empty so held sales stay reachable), and **Payment** with a one-tap "Exact ৳X · done" for cash (hidden once an amount is typed, and on computers). Return / Dues / Close the day and the day's totals sit behind the "…" button on a phone. All of it is `max-md:` classes; the computer layout is unchanged (the `contents` wrappers keep the header row as it was). The Pay bar is a solid dock (`kc-pay-bar`, 61px above the bottom, flush on the tab bar) and the page gets `max-md:pb-24` so the last product is not under it; the Payment screen does not list the items again (the Bag did).
- **Printing from the phone app:** the Android web view ignores `window.print()`. `mobile/android/.../MainActivity.java` adds a `KcPrint` JavaScript interface that opens Android's print dialog (PrintManager) for the current page, and the print pages (`renderPrint` in `lib/print.ts`) call it when it exists. Receipts and labels then go to any wifi printer the phone can see (the built-in service finds it, e.g. the HP Smart Tank); an A4 inkjet prints the 80 mm receipt small at the top of the page, a thermal printer needs its own Android print service. Changing `MainActivity.java` needs a new APK (`npm run apk` in `mobile/`).
- **Finding products:** the pills above the products include **Recent** (the last 12 products sold on this computer, kept in `localStorage` `kc-recent-items`, read fresh through `GET /admin/kc/counter/items?ids=`), and a **Photos / List** switch (`kc-counter-view`) for staff who know products by name. The Done step has "Undo this sale", which opens the return drawer for that receipt: a sale is only ever undone by a return, never deleted.

## Reminders and analytics
- Jobs: `abandoned-cart` (every 30 min; carts with `metadata.kc_sms_ok`, untouched 1-24 h, once per cart) and `refill-reminder` (daily; see "Reminders" below). Counter sales carry no consent, so they get a refill text only if the owner turns on texting counter customers in Reminders.
- Storefront `modules/layout/components/analytics`: GA4 and the Meta Pixel load only when `NEXT_PUBLIC_GA_ID` / `NEXT_PUBLIC_META_PIXEL_ID` are set; use `track()` / `<Track>` for events. Backend subscriber `order-capi.ts` sends the same Purchase to Meta's Conversions API (`META_PIXEL_ID`, `META_CAPI_TOKEN`) with the order id as the event id, so the pair is counted once.
- Storefront language: `lib/i18n` (`getT()` on the server, `useT()` in client components, text written as `t("English", "বাংলা")`), chosen with the header toggle and kept in the `kc_lang` cookie. One language at a time; database content is not translated.

## The owner's Telegram
- The owner has no app; the shop writes to him on Telegram through the bot `@keencaresbot` (`lib/telegram.ts`, `tellOwner()`; texts in `TG`, checked by `telegram.unit.spec.ts`). It never throws, and without `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID` it logs `[telegram:dev]`.
- What is sent: a new website order (subscriber `order-telegram.ts`; counter sales are left out, there are dozens a day), a support ticket, the day's closing (with the owner's SMS, in the closing route) and a summary at 9 am Dhaka (job `owner-morning`). A new kind of message is a function in `TG` plus one `tellOwner()` call.
- The bot only writes to the chat ids in `.env` and answers nobody. `yarn telegram-chat` lists who has pressed Start, and sends a test message once the id is set. `e2e/run.sh` blanks both settings so test orders never reach him.

## Loyalty points
- Admin **Loyalty** (`backend/src/admin/routes/loyalty`, model `kc_loyalty_entry`, `lib/loyalty.ts`, API `/admin/kc/loyalty`): customers earn points when an order is **delivered** — the moment the sale is real, so fake COD orders never earn — and redeem the whole balance for a **single-use voucher**: a Medusa promotion (code `KCL-…`, `limit: 1`) typed into the bag, checkout, or the till.
- The customer is the **mobile number** (the `lib/refills.ts` rule): website, guest and counter orders of one person share one balance. The ledger is append-only; a balance is the sum of its rows.
- The award is called in `markDelivered()` (`lib/orders.ts`), so counter sales earn at once and website orders on delivery; the job `kc-loyalty-backfill` (every 30 min) awards any delivered order that has no row yet. Orders delivered before `settings.since` earn nothing.
- Redemption creates the promotion first, then the ledger row — a failure can never take points without giving a code. Website: `GET /store/kc/loyalty` and `POST /store/kc/loyalty/redeem` (need a signed-in customer; middleware `authenticate("customer", …)` in `api/middlewares.ts`). Till: `GET/POST /admin/kc/counter/loyalty` (in `TILL`), code goes into the sale's `promo_code`.
- Settings are `store.metadata.kc_loyalty` (`on`, `earn_per_taka`, `point_taka`, `min_redeem`, `since`), changed on the Loyalty page and recorded in History. Manual adjustments (+/− points with a note) are owner-only and recorded too. **On a phone** the page shows the three totals, the search and a card per customer (big points, full-width Adjust points), then the latest movements, with the Rules folded at the end (`usePhone()`); computers keep the Rules first and the Balances table. Returns do not take points back automatically; the owner adjusts by hand.
- The storefront page is `app/[countryCode]/(main)/account/@dashboard/loyalty` (nav link in `modules/account/components/account-nav`); data actions in `lib/data/loyalty.ts`. The native app does not show points yet.

## History (who changed what)
- Admin **History** (`backend/src/admin/routes/history`, `GET /admin/kc/activity`, owner only) lists every change with the time and the login that made it. Model `kc_activity`; rows are only ever added.
- A route that corrects, deletes or changes something calls `record(req, kind, title, detail)` from `lib/activity.ts` after the change, with the old and new value in `detail`. It never throws. A new edit or delete route needs this call.
- Changes made on Medusa's own screens (Products, Orders, Discount codes, Settings) go straight to Medusa's API, so the `auditNative` middleware on `/admin/*` records them: who, which thing, and the names of the fields sent. It never records values (a body can hold a password), so those lines have no "from → to".

## The customer's shelf (website and app)
- What a customer bought, each product counting down the days it has left, with a Refill button. Website: `/account/shelf` (`app/[countryCode]/(main)/account/@dashboard/shelf`, linked from the account menu). App: the home tab.
- One rule, kept in two files that must change together: `storefront/src/lib/util/shelf.ts` (checked by `shelf.check.mts`) and `app/src/lib/shelf.ts`. Days left = `product.metadata.kc_refill_days` x quantity, from the newest non-cancelled order with that product; gone from the shelf 45 days after it ran out. A product with no "Lasts about (days)" is listed with no number.
- It reads the signed-in customer's orders, so a guest order shows up only after that phone number signs in (the same customer record is upgraded), and a counter sale only when the number already had an account.

## Reminders (the shop's CRM)
- Admin **Reminders** (`backend/src/admin/routes/reminders`, owner only): who is about to run out of what, one button to remind them, and whether they bought again. Tabs: Remind now / Reminded / Later / All customers / How long products last.
- The rule is `lib/refills.ts` (plain functions, `__tests__/refills.unit.spec.ts`): the same countdown as the customer's shelf, but the customer is the **mobile number**, so website, guest and counter orders of one person count together. Days left go negative after a pack runs out; 45 days later the line is dropped.
- `lib/crm.ts` reads the orders, products and contact log; API `/admin/kc/crm` (`GET` a tab, `POST` a contact), `/crm/customer`, `/crm/settings`, `/crm/lasts`. Model `kc_contact` is the log: one row per SMS / WhatsApp / call / note / stop / resume, only ever added. A line is "reminded" when a contact row has its phone, product and order; buying again makes a new order, so the line starts over by itself.
- SMS only goes to a customer who agreed (`order.metadata.kc_sms_ok`), or to counter customers when the owner turns that on; everyone else gets WhatsApp (a `wa.me` link with the same text) or a call, and staff press the button to record it. "Stop reminders" on the customer card takes a number off every list.
- Settings are `store.metadata.kc_crm` (`auto`, `days_before`, `counter_sms`), changed on the page. The daily job `refill-reminder` calls `autoRemind()`: one text per customer, however many products are due.
- Nothing works for a product without `kc_refill_days`: the last tab lists products without it, best sellers first, one number per row.

## Desktop app (`desktop/`)
- Electron window around the admin on the server (`/app`); no admin screens live in it. Windows for the counter PC, Mac for the owner. See `desktop/README.md`.
- It adds only what a browser tab cannot: silent printing of receipts and barcode labels (it catches the admin's `window.open` of `/admin/kc/print…`, so a new print page that should print silently needs a line in `printerFor()` in `desktop/main.js`), a serial scanner with no permission prompt, and a counter mode (till, full screen, starts with the PC).
- **Offline till:** the counter keeps selling when the internet is down. The app keeps a catalogue copy (`GET /admin/kc/counter/offline`), sells from `desktop/till.html`, saves each sale to a file, and sends them to `POST /admin/kc/counter/offline` when back (`backend/src/lib/offline.ts`: idempotent by the sale's own id, booked at what was charged, oversold stock lifted and reported). Its sums are `desktop/till-math.js`, which must match `lib/finance.ts`.
- Built by hand or by `.github/workflows/desktop.yml` (manual run, or a `desktop-v*` tag); it is not part of the deploy. Unsigned, no auto-update yet.

## Still to build (as of Oct 2026)
- **Cart recovery link:** the abandoned-cart SMS links to `/cart`, which only shows the bag on the device that made it.
- **bKash / SSLCommerz and courier booking** have never run with real keys.
