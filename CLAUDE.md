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
- **Storefront data access** goes through server actions in `src/lib/data`. Revalidate with `revalidateTag(await getCacheTag("carts"), { expire: 0 })`. Cookies use `sameSite: "lax"`, which is required for the gateway round trip.
- **Admin extensions** use `@medusajs/ui`, `@tanstack/react-query`, and `sdk` from `src/admin/lib/sdk.ts` (session auth). Admin print pages open via `openPrint()`.

## Info pages & business details
- `storefront/src/lib/site.ts` (`SITE`) holds the phone numbers, hours, address, socials, licences, delivery days and return windows. The footer, the info pages, the product delivery box and checkout all read from it. Keep the `process.env.NEXT_PUBLIC_*` references literal, or client bundles won't get them.
- Info pages live under `app/[countryCode]/(main)/{about,contact,faq,delivery,returns,terms,privacy}` and share `modules/info/info-page.tsx` (hero, Bangla summary, side nav, numbered sections). Add a new page to `INFO_PAGES` there.
- Contact form → `POST /store/support-tickets` → `SupportTicket` (`KC-Tyymmdd-XXXX`, due in 72 h). It sends an SMS receipt, e-mails `SUPPORT_EMAIL`/`STORE_EMAIL`, and sends an e-mail receipt if the customer gave one. Staff work tickets in admin **Support**.

## Design system (storefront)
- **Look:** "colour-blocked & bold". Brand green `#00873F` is primary (darkened from the logo's `#009245` so white text on it passes WCAG AA at 4.6:1; don't revert). Use `text-blk-leaf` for green text on light surfaces.
- **Colour tokens** (`tailwind.config.js` `blk.*`): ink `#10201A`, lime `#D4F53C`, rose `#FF7EB0`, sky `#8FD3FF`, sun `#FFC93C`, cobalt, tangerine, violet, paper `#F3F6F1`. Category colours come from `lib/util/category-theme.ts`.
- **Dark mode:** `class="dark"` on `<html>`, set before paint by `THEME_SCRIPT` (saved choice in `localStorage["kc-theme"]`, else the device). Toggle: `modules/layout/components/theme/theme-toggle.tsx`; logo swaps via `BrandLogo`.
  - `blk-ink`, `blk-paper`, `white`, `kc-ink/forest/muted/mist` and the hard shadow (`rgb(var(--kc-shadow))`) are CSS variables in `globals.css` ("Theme"), so most UI flips with no `dark:` classes.
  - Colour blocks (lime, sun, rose, sky, green, cobalt…) keep light-mode inks inside them. A dark band that must stay dark (marquee, "Trending" section, bundle tile) gets `kc-light`.
  - Product photo wells stay white (multiply-blended images). Scrims use a fixed `bg-[#0A110D]/50`, never `bg-blk-ink/…`.
  - Write new hard shadows as `shadow-[4px_4px_0_rgb(var(--kc-shadow))]`, never a hex.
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
- **End-to-end:** Playwright against `localhost:8000` and `localhost:9000/app` covers checkout (COD / bKash / SSLCommerz), phone sign-up, sign-in and reset, reviews with photos, bundles, and the admin order cockpit (confirm → book courier).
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
- **Promo popups** (the `Popup` model exists): delay, exit-intent and after-order triggers.
- **Bangla/English switch.**
- **Meta Pixel + CAPI and GA4.**
- **Abandoned-cart SMS and refill reminders.** Consent is stored as `cart.metadata.kc_sms_ok`.
