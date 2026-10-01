# KeenCares — online shop (Medusa + Next.js)

The new **keencares.com**: a single-vendor e-commerce store for **original healthcare, supplements, beauty and baby-care products in Bangladesh**. It replaces the Shopify site with a store you own completely and run on one low-cost **Contabo VPS**.

Everything is open source. Your only costs are the VPS, the domain, and optional pay-per-use services (SMS, payment gateway fees, courier charges).

---

## Contents

1. [What this project does](#1-what-this-project-does)
2. [Feature tour](#2-feature-tour)
3. [How it is built](#3-how-it-is-built)
4. [Folder structure](#4-folder-structure)
5. [Run it on your computer](#5-run-it-on-your-computer)
6. [Settings (.env)](#6-settings-env)
7. [Running the shop day to day](#7-running-the-shop-day-to-day)
8. [Connecting payments, SMS, couriers and e-mail](#8-connecting-payments-sms-couriers-and-e-mail)
9. [Go live on a Contabo VPS](#9-go-live-on-a-contabo-vps)
10. [Updates, backups and restore](#10-updates-backups-and-restore)
11. [Customising](#11-customising)
12. [Troubleshooting](#12-troubleshooting)
13. [For developers](#13-for-developers)
14. [Still to build](#14-still-to-build)
15. [Versions](#15-versions)

---

## 1. What this project does

| Goal | How the shop handles it |
|---|---|
| Sell to all of Bangladesh | BDT prices, a 64-district address form, Inside Dhaka / Outside Dhaka delivery charges, free delivery above a set amount |
| Take the payments people actually use | **Cash on Delivery**, **bKash** and **SSLCommerz** (cards, Nagad, Rocket, net banking) |
| Cut fake COD orders | SMS confirmation link, a risk score per phone number (your own history plus Pathao's delivery record), and a call-to-confirm step for staff |
| Ship fast | One-click **Steadfast** / **Pathao** booking, automatic tracking SMS, status checks every 30 minutes |
| Build trust | Reviews with customer photos, "Verified buyer" badges, product facts (importer, batch, expiry, MRP), a prescription-medicine lock |
| Sell more | Bundles, "frequently bought together", back-in-stock SMS, a blog, rich product pages |
| Feel like an app on phones | Bottom tab bar, bottom sheets, smooth animations, installable to the home screen (PWA) |
| Stay cheap | Runs on a single Contabo VPS with Docker. No monthly SaaS fees. |

---

## 2. Feature tour

### Shop (customers)
- **Home:** colour-blocked KeenCares design, animated hero, category tiles, "shop by need" shelves, brand marquee, blog teaser.
- **Header:** centred mega menu with live product previews and instant search with suggestions.
- **Phones:** a bottom tab bar (Home · Categories · Search · Bag · Account), a header that hides on scroll, bottom sheets, a light haptic tick on "add to bag", and install to the home screen.
- **Product page:**
  - photo and video gallery (swipe, zoom)
  - rating, "sold" count, key benefits
  - MRP vs price, live stock, quantity stepper
  - Add to bag, **Buy now** and **Order on WhatsApp**
  - delivery dates for inside and outside Dhaka
  - frequently bought together, **Bundle & save**
  - product facts, "How to use", ingredients and warnings
  - video reels
  - **reviews with photos** (filter, sort, helpful votes, shop replies)
  - "Also bought", "You may also like", recently viewed
  - a sticky buy bar on phones
- **Bag:** a slide-in drawer (bottom sheet on phones) and a full bag page. It shows a free-delivery progress bar, groups bundle items, and takes promo codes.
- **Checkout:** one page covering details, district → delivery charge, and payment (COD / bKash / card). SMS updates are opt-in.
- **After ordering:**
  - thank-you page with confetti and progress steps
  - printable invoice
  - `/track` page (phone + order number)
  - COD confirmation page reached from the SMS link
- **Accounts:**
  - mobile number + password
  - sign-up confirmed by SMS code
  - sign in with an SMS code, "forgot password" by SMS, and email sign-in for older accounts
  - order history with status and Buy again
  - addresses and profile
- **Also on the site:** blog (English and Bangla posts), bundles page (`/bundles`), offline page.

### Admin (staff) — `https://API_DOMAIN/app`
- **KeenCares branding:** logo login page, green theme.
- **Order desk:**
  - three tabs: *To confirm* → *To ship* → *With courier*
  - tap-to-call phone numbers
  - bulk print labels, packing slips and invoices
- **Order page:**
  - progress line and **the next step** in plain words (call and confirm → book courier → on the way → delivered)
  - money summary ("Collect ৳3,020 in cash"), customer card, print buttons
  - Medusa's own sections are folded under "Advanced"
- **Printing:**
  - A4 invoice / cash memo with BIN
  - packing slip with batch, expiry and a checklist
  - 4×6" delivery label with a big COD amount and a scannable barcode
- **Reviews:** approve, hide or reply. Verified buyers are published automatically.
- **Bundles:** pick products and set % off or a fixed price, with optional start and end dates.
- **Blog:** Markdown editor with preview, cover image, tags, SEO fields, scheduled publishing.
- **Product page details (on every product):**
  - origin, importer, net quantity, MRP, batch, expiry, refill days
  - benefits, how to use, ingredients, warnings
  - videos
  - **prescription lock** (blocks online ordering)
- **E-mails:** preview every customer e-mail on desktop and phone widths.
- **Plus everything standard in Medusa:** products, inventory, customers, promotions and discount codes, price lists (sales), regions, users.

### Automatic messages
| When | SMS (everyone) | E-mail (if the customer gave one) |
|---|---|---|
| Order placed | ✓ with a one-tap confirm link for COD | ✓ order summary + invoice link |
| Confirmed / cancelled | ✓ | – |
| Booked with courier | ✓ with the tracking number | ✓ with a tracking button |
| Delivered | ✓ | ✓ with a review request |
| Back in stock | ✓ (customer asked on the product page) | – |
| Sign-up / login code | ✓ 6-digit code | ✓ welcome e-mail |

---

## 3. How it is built

```
              Customers (phone / desktop)                      Staff
                          │                                      │
                 https://keencares.com                 https://api.keencares.com/app
                          │                                      │
                ┌─────────▼──────────────────────────────────────▼─────────┐
                │ Caddy  (free HTTPS certificates, gzip, routing)          │
                └─────────┬──────────────────────────────────────┬─────────┘
                          │                                      │
              ┌───────────▼───────────┐             ┌────────────▼────────────┐
              │ storefront            │  REST API   │ backend (Medusa 2)       │
              │ Next.js 16 / React 19 ├────────────►│ API + admin dashboard    │
              │ the shop pages        │             │ custom modules, jobs     │
              └───────────────────────┘             └──┬────────┬──────┬──────┘
                                                       │        │      │
                                              PostgreSQL     Redis   uploads volume
                                             (all data)  (cache, jobs) (product images)

   Outside services the backend talks to: SSLCommerz · bKash · BulkSMSBD · Steadfast · Pathao · your SMTP
```

- **Medusa 2** is the commerce engine: products, carts, orders, customers, promotions and admin. KeenCares features are added as custom modules, API routes, scheduled jobs, subscribers and admin extensions, so Medusa itself stays untouched and upgradable.
- **Next.js** renders the shop on the server (fast first load, good SEO), with small client components for the interactive parts.
- **Docker Compose** runs the five containers on the VPS: `postgres`, `redis`, `backend`, `storefront` and `caddy`.

---

## 4. Folder structure

```
keencares/
├── backend/                     Medusa server + admin
│   ├── medusa-config.ts         modules, payment/SMS/e-mail providers, admin theme
│   ├── data/                    offline sample catalogue (22 products)
│   └── src/
│       ├── admin/               admin extensions
│       │   ├── routes/          Order desk, Bundles, Reviews, Blog, E-mails pages
│       │   ├── widgets/         order cockpit, product page details, login logo
│       │   └── theme/           KeenCares admin colours + logo
│       ├── api/                 custom API routes (store/*, admin/*, hooks/*, payments/*)
│       ├── jobs/                courier status sync, back-in-stock SMS (every 30 min)
│       ├── lib/                 shared logic: SMS texts, couriers, risk, OTP, print, e-mails
│       ├── modules/
│       │   ├── kc/              reviews, stock alerts, bundles, OTP codes, popups, tickets
│       │   ├── blog/            blog posts
│       │   ├── sslcommerz/      SSLCommerz payment provider
│       │   ├── bkash/           bKash tokenized-checkout payment provider
│       │   ├── sms/             BulkSMSBD SMS provider
│       │   └── email/           SMTP e-mail provider
│       ├── scripts/             setup-store, import-shopify, sync-settings
│       └── subscribers/         order placed → SMS/e-mail, welcome e-mail
├── storefront/                  Next.js shop
│   ├── public/                  logo, app icons, sw.js (PWA), offline.html
│   └── src/
│       ├── app/[countryCode]/   pages (home, products, cart, checkout, account, blog, bundles, track…)
│       ├── lib/data/            server actions that call the Medusa API
│       └── modules/             UI components by area (products, kc-cart, kc-checkout, account, layout…)
├── deploy/                      setup-vps.sh, deploy.sh, backup.sh
├── docker-compose.yml           production stack (Contabo)
├── docker-compose.dev.yml       Postgres + Redis for local development
├── Caddyfile                    HTTPS + routing
├── .env.example                 every production setting, with comments
├── dev-setup.sh                 one-time local setup
└── dev.sh                       start everything locally
```

---

## 5. Run it on your computer

### You need
- **Node.js 20 or newer**: <https://nodejs.org>
- **Docker Desktop**, opened and running (it provides PostgreSQL + Redis): <https://www.docker.com/products/docker-desktop/>
- About 3 GB of free disk space

Yarn is bundled in the project, so you don't need to install it.

### First time
```bash
cd keencares
bash dev-setup.sh
```
This will:
1. start Postgres (port **5433**) and Redis (port **6380**) in Docker
2. install packages
3. create the database tables
4. set up the store (BDT, Bangladesh, delivery options, categories)
5. import the catalogue from keencares.com, or the offline sample if there's no internet
6. apply delivery and payment settings
7. ask for an admin e-mail and password
8. connect the shop to the backend

### Every day
```bash
bash dev.sh
```
| Open | Address |
|---|---|
| Shop | http://localhost:8000 |
| Admin | http://localhost:9000/app |

`dev.sh` also installs new packages and applies database updates, so run it after every code update. Stop everything with **Ctrl + C**.

### Good to know when testing locally
- **SMS isn't sent** until you add an SMS key. The text is printed in the terminal instead, including login codes: look for `[otp:dev] 017… -> 123456`.
- **E-mails are only logged** (`[email:dev]`) until `SMTP_HOST` is set.
- **Test payments:** add *sandbox* SSLCommerz / bKash keys to `backend/.env`, then run `yarn sync-settings` inside `backend/`.
- **Start over with an empty database:** `bash dev-setup.sh --reset`.
- **Port clash:** if another Postgres or Redis already runs on your Mac it doesn't matter, because this project uses ports 5433 and 6380.

### Useful commands (inside `backend/`)
Shortcut: `y` = `node .yarn/releases/yarn-4.12.0.cjs`

| Command | What it does |
|---|---|
| `y import-shopify` | Import new products from keencares.com (skips products already imported) |
| `y import-sample` | Import the 22-product offline sample |
| `y setup-store` | Re-run the store setup (safe to repeat) |
| `y sync-settings` | Apply delivery fees, free delivery and the available payment methods from `.env` |
| `npx medusa user -e you@example.com -p 'Password123'` | Add another admin user |
| `npx medusa db:migrate --execute-safe-links --execute-safe-search` | Apply database changes |

---

## 6. Settings (.env)

| File | Used for |
|---|---|
| `.env` (project root, **on the VPS**) | Production. Copy `.env.example`; `deploy.sh` generates the secrets for you. |
| `backend/.env` | Local backend (created by `dev-setup.sh` from `.env.template`) |
| `storefront/.env.local` | Local shop (created by `dev-setup.sh`) |

Everything except the domains is optional. A feature without keys falls back safely: SMS and e-mail are logged, payment methods and courier buttons are hidden.

| Group | Settings | Notes |
|---|---|---|
| Domains | `SHOP_DOMAIN`, `API_DOMAIN` | e.g. `keencares.com`, `api.keencares.com` |
| Secrets | `POSTGRES_PASSWORD`, `JWT_SECRET`, `COOKIE_SECRET`, `REVALIDATE_SECRET` | random; generated by `deploy.sh` |
| Shop | `DEFAULT_REGION` (`bd`), `WHATSAPP_NUMBER` (8801XXXXXXXXX), `SUPPORT_PHONE` | WhatsApp buttons appear once set |
| Delivery | `INSIDE_DHAKA_FEE`, `OUTSIDE_DHAKA_FEE`, `FREE_DELIVERY_OVER` | Taka; `0` = no free delivery |
| Business | `STORE_NAME`, `STORE_ADDRESS`, `STORE_PHONE`, `STORE_EMAIL`, `STORE_BIN`, `STORE_TRADE_LICENSE` | printed on invoices, labels and e-mails |
| SSLCommerz | `SSLCOMMERZ_STORE_ID`, `SSLCOMMERZ_STORE_PASSWORD`, `SSLCOMMERZ_LIVE` | `false` = sandbox |
| bKash | `BKASH_APP_KEY`, `BKASH_APP_SECRET`, `BKASH_USERNAME`, `BKASH_PASSWORD`, `BKASH_LIVE` | tokenized checkout |
| SMS | `SMS_API_KEY`, `SMS_SENDER_ID` | BulkSMSBD |
| Steadfast | `STEADFAST_API_KEY`, `STEADFAST_SECRET_KEY`, `STEADFAST_WEBHOOK_TOKEN` | |
| Pathao | `PATHAO_CLIENT_ID`, `PATHAO_CLIENT_SECRET`, `PATHAO_USERNAME`, `PATHAO_PASSWORD`, `PATHAO_STORE_ID`, `PATHAO_SANDBOX` | |
| E-mail | `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`, `EMAIL_REPLY_TO` | any SMTP |

After changing payment keys or delivery fees on the VPS, run:
```bash
docker compose up -d backend
docker compose exec backend npx medusa exec ./src/scripts/sync-settings.js
```
After changing `WHATSAPP_NUMBER`, `SUPPORT_PHONE` or the delivery fees, **rebuild the shop**, because those values are built into its pages:
```bash
bash deploy/deploy.sh
```

---

## 7. Running the shop day to day

### Order workflow
1. **A customer orders.**
   - *COD:* they get an SMS with a one-tap **confirm** link.
   - *bKash/card:* the order arrives already paid and confirmed.
2. **Admin › Order desk › To confirm.**
   - Open an order and check the **risk score**.
   - Call the customer (tap the number), then press **✓ Customer confirmed** or **Cancel order**.
   - If the customer tapped the SMS link, the order has already moved on.
3. **To ship.**
   - Print the **packing slip**, then pack (the slip lists batch and expiry).
   - Press **Book Steadfast** or **Book Pathao**. The tracking number is saved, texted and e-mailed to the customer, and the order moves to *With courier*.
   - Print the **delivery label** and stick it on the parcel.
   - To do many at once, tick orders in the Order desk and use **Print labels** / **Packing slips**.
4. **With courier.** The status is checked every 30 minutes (Steadfast can also push updates instantly). When a parcel is delivered, the order is completed, the COD cash is recorded, and the customer gets a thank-you SMS/e-mail asking for a review.

### Products
- **Add or edit products** in *Products*. Each product page has a **Product page details** box: origin, importer, net quantity, MRP, batch, expiry, benefits, how to use, ingredients, warnings, videos and the prescription lock.
- **Sale prices:** use *Price Lists* (type Sale). The shop shows the crossed-out price and "Save X%".
- **Discount codes:** use *Promotions*.
- **Bundles:** *Bundles › New bundle* → search and add products, then set % off or a fixed bundle price.
- **Stock:** *Inventory*. Customers can ask to be told when a product is back, and they're texted automatically.

### Content
- **Blog:** *Blog › New post* (Markdown, English or Bangla, cover image, tags, SEO title and description, scheduled date).
- **Reviews:** *Reviews › Pending* → Approve / Hide / Reply. Reviews from verified buyers appear straight away.
- **E-mails:** *E-mails* shows what customers receive.

---

## 8. Connecting payments, SMS, couriers and e-mail

Each of these works as soon as its keys are in `.env`. Test with sandbox keys first.

### SSLCommerz (cards, Nagad, Rocket, net banking)
1. Create a sandbox account at <https://developer.sslcommerz.com/registration/>. You get a store ID and password.
2. Put them in `SSLCOMMERZ_STORE_ID` / `SSLCOMMERZ_STORE_PASSWORD`, keep `SSLCOMMERZ_LIVE=false`, then run `sync-settings`.
3. In the SSLCommerz merchant panel, set the **IPN URL** to `https://API_DOMAIN/hooks/payment/sslcommerz_sslcommerz`.
4. For live payments: apply for a live store with SSLCommerz, swap in the live keys, and set `SSLCOMMERZ_LIVE=true`.

How it works: the backend never trusts what the browser sends back. It re-checks every payment with SSLCommerz before it places the order, and the IPN completes the order even if the customer closes the tab.

### bKash (tokenized checkout)
1. Get merchant API credentials from bKash (app key, app secret, username, password). Sandbox credentials come from bKash's developer portal or your bKash account manager.
2. Put them in the `BKASH_*` settings, keep `BKASH_LIVE=false` for sandbox, then run `sync-settings`.
3. The callback URL is set automatically: `https://API_DOMAIN/payments/bkash/return`.

### SMS (BulkSMSBD)
1. Open an account at <https://bulksmsbd.net>, buy credit, and get an **API key**. Ask for a **sender ID** ("KeenCares") or use their default.
2. Set `SMS_API_KEY` and `SMS_SENDER_ID`.

Texts are in Bangla and kept short, since a Bangla SMS segment is 70 characters. You can edit them in `backend/src/lib/bd.ts` → `SMS`.

### Steadfast
1. Steadfast merchant panel → **API**: copy the API key and secret into `STEADFAST_API_KEY` / `STEADFAST_SECRET_KEY`.
2. For instant status updates, set a long random `STEADFAST_WEBHOOK_TOKEN`. In the Steadfast panel, add the webhook `https://API_DOMAIN/hooks/steadfast` with that token as the Bearer token.

### Pathao
1. Pathao merchant panel → developer API: copy the client ID and secret, plus your merchant login e-mail and password, into the `PATHAO_*` settings.
2. Set `PATHAO_STORE_ID` to the ID of your pickup store. Use `PATHAO_SANDBOX=true` while testing.

With Pathao keys set, the risk score also includes Pathao's delivery success rate for each customer's phone number.

### E-mail (any SMTP)
Options, all free to start:
- your domain's mailbox, e.g. from your domain host
- **Google Workspace / Gmail** with an *app password* (`smtp.gmail.com`, port 587)
- **Zoho Mail**
- **Brevo** (300 e-mails/day free)

Set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` and `EMAIL_FROM` (e.g. `KeenCares <orders@keencares.com>`).

To stop mail going to spam, add the **SPF** and **DKIM** records your mail provider gives you to your domain's DNS.

---

## 9. Go live on a Contabo VPS

### What to order
- **Product:** Contabo **Cloud VPS**. The entry plan (4 vCPU / 8 GB RAM / NVMe class) is plenty for this shop.
- **Region:** the closest to Bangladesh that Contabo offers, e.g. **Singapore** (or India if listed).
- **Image:** **Ubuntu 24.04**.
- **Login:** add your **SSH key** during checkout (safer than a password). Contabo e-mails you the **IP address**.

### Step 1 — Point your domain at the server
In your domain's DNS panel, create:

| Type | Name | Value |
|---|---|---|
| A | `@` (keencares.com) | your VPS IP |
| A | `www` | your VPS IP |
| A | `api` | your VPS IP |

**Tip:** to keep the Shopify site live while you test, use `shop.keencares.com` + `api.keencares.com` first. Switch `@` and `www` over on launch day.

### Step 2 — Put the code on the server
```bash
ssh root@YOUR_VPS_IP
git clone <your-repo-url> /opt/keencares        # or upload the folder with SFTP (e.g. FileZilla)
cd /opt/keencares
bash deploy/setup-vps.sh
```
`setup-vps.sh` updates Ubuntu, installs Docker, adds swap, and turns on the firewall (only SSH, 80 and 443 are open).

### Step 3 — Settings
```bash
bash deploy/deploy.sh      # first run creates .env with random secrets, then stops
nano .env                  # set SHOP_DOMAIN, API_DOMAIN and whichever keys you already have
```

### Step 4 — Launch
```bash
ADMIN_EMAIL=you@keencares.com ADMIN_PASSWORD='a-strong-password' bash deploy/deploy.sh
```
The first run takes about 10 minutes. It:
1. builds and starts the database, Redis, backend and Caddy (HTTPS certificates are issued automatically)
2. sets up the store and **imports every product from keencares.com**
3. applies payment and delivery settings, and creates your admin user
4. builds and starts the shop

| Open | Address |
|---|---|
| Shop | `https://SHOP_DOMAIN` |
| Admin | `https://API_DOMAIN/app` |

### Step 5 — Launch-day checklist
- [ ] Place a test COD order and a small real bKash/card payment, then refund it from the gateway panel.
- [ ] Check that the order SMS and e-mail arrive.
- [ ] Book a test parcel with Steadfast or Pathao, then cancel it in their panel.
- [ ] Print an invoice, a packing slip and a label.
- [ ] Fill in the business details (`STORE_*`) and WhatsApp / support numbers.
- [ ] Set the SSLCommerz IPN and Steadfast webhook URLs (section 8).
- [ ] Turn on daily backups (section 10) and take a Contabo **snapshot**.
- [ ] Move the `@` and `www` DNS records from Shopify to the VPS.

---

## 10. Updates, backups and restore

### Deploy new code
```bash
cd /opt/keencares
git pull
bash deploy/deploy.sh
```
Database changes are applied automatically when the backend starts.

### Daily backups
```bash
crontab -e
# add this line (runs every night at 3 AM, keeps 7 days):
0 3 * * * bash /opt/keencares/deploy/backup.sh
```
Each backup is saved in `/opt/keencares/backups/`:
- `db-DATE.sql.gz`: the whole database
- `uploads-DATE.tgz`: uploaded images

Copy them off the server regularly, e.g. `scp root@IP:/opt/keencares/backups/* ./`. Also use Contabo's **snapshot** feature before big changes.

### Restore
```bash
cd /opt/keencares
docker compose stop backend storefront
gunzip -c backups/db-2026-10-01.sql.gz | docker compose exec -T postgres psql -U medusa -d medusa
docker run --rm -v keencares_uploads:/u -v "$PWD/backups:/b" alpine sh -c "cd /u && tar xzf /b/uploads-2026-10-01.tgz"
docker compose up -d
```
Restore into an **empty** database, i.e. on a fresh server or after `docker compose down -v`.

### Watching the server
- **Logs:** `docker compose logs -f backend` (or `storefront`, `caddy`)
- **Status:** `docker compose ps`
- **Disk / memory:** `df -h`, `free -m`
- **Free uptime alert:** add `https://SHOP_DOMAIN` and `https://API_DOMAIN/health` to UptimeRobot.

---

## 11. Customising

| Change | Where |
|---|---|
| Delivery fees / free-delivery amount | `.env` (`INSIDE_DHAKA_FEE`, `OUTSIDE_DHAKA_FEE`, `FREE_DELIVERY_OVER`), then run `sync-settings` and redeploy |
| Colours and fonts (shop) | `storefront/tailwind.config.js` (`blk` and `kc` colours), `storefront/src/styles/globals.css` |
| Category colours | `storefront/src/lib/util/category-theme.ts` |
| Home page sections | `storefront/src/app/[countryCode]/(main)/page.tsx` |
| SMS texts (Bangla) | `backend/src/lib/bd.ts` → `SMS` |
| E-mail design and texts | `backend/src/lib/emails.ts` |
| Invoice, slip and label layout | `backend/src/lib/print.ts` |
| Admin colours / login page | `backend/src/admin/theme/keencares.css` |
| COD risk scoring | `backend/src/lib/risk.ts` |
| Districts list | `storefront/src/lib/util/bd-districts.ts` |
| App icon / name (PWA) | `storefront/public/icon-*.png`, `storefront/src/app/manifest.ts` |
| Logo | `storefront/public/keencares-logo.svg` (+ `keencares-logo-email.png` for e-mails) |

---

## 12. Troubleshooting

| Problem | Fix |
|---|---|
| `dev-setup.sh` says Docker isn't running | Open Docker Desktop, wait until it says *running*, then try again |
| `role "postgres" does not exist` | Another Postgres answered; this project uses port **5433**. Check `DATABASE_URL` in `backend/.env` |
| Shop shows no products | Run `y import-shopify` (or `y import-sample`) in `backend/`, and check `NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY` in `storefront/.env.local` |
| Images don't load (`hostname not configured`) | Add the image host to `remotePatterns` in `storefront/next.config.js` |
| bKash / card doesn't show at checkout | Keys missing, or `sync-settings` not run after adding them |
| Customer paid but no order | Check `docker compose logs backend \| grep -i sslcommerz`. The IPN URL must be set in SSLCommerz |
| No SMS | `SMS_API_KEY` missing, or no SMS credit. Look for `[sms]` lines in the backend logs |
| Courier buttons greyed out | Steadfast / Pathao keys missing in `.env` |
| HTTPS certificate error | DNS must point to the VPS *before* the first deploy. Check with `docker compose logs caddy` |
| VPS build runs out of memory | `setup-vps.sh` adds 2 GB swap; on a very small VPS run `docker compose build storefront` on its own |
| Admin looks unstyled after an update | Hard refresh (Ctrl/Cmd + Shift + R) |

---

## 13. For developers

- **Commerce engine:** Medusa 2 docs at <https://docs.medusajs.com>. Custom data lives in the `kc` and `blog` modules (`backend/src/modules`).
  - After changing a model: `npx medusa db:generate kc`, then `npx medusa db:migrate --execute-safe-links --execute-safe-search`.
- **Custom API** (`backend/src/api`):

| Route | Purpose |
|---|---|
| `POST /store/otp/request`, `/store/otp/verify` | SMS login codes |
| `POST /store/phone-auth/login`, `/register`, `/reset` | Phone + password accounts |
| `GET/POST /store/reviews`, `POST /store/reviews/uploads` | Reviews + photo upload |
| `GET /store/bundles`, `POST /store/bundles/:id/add` | Bundles |
| `GET /store/kc/products/:id/together` | Bought-together + units sold |
| `POST /store/stock-alerts` | Back-in-stock requests |
| `POST /store/payments/sslcommerz`, `/store/payments/bkash` | Start an online payment |
| `GET/POST /store/order-confirmations/:id` | COD confirm link |
| `POST /store/kc/track` | Order tracking (phone + order no.) |
| `GET /store/kc/orders/:id/invoice` | Customer invoice |
| `/admin/kc/*` | Order cockpit, courier booking, Order desk, printing, reviews, bundles, e-mail previews |
| `/hooks/steadfast`, `/hooks/payment/sslcommerz_sslcommerz` | Webhooks |

- **Rules the code follows:**
  - Never trust payment results from the browser; always re-verify with the gateway.
  - Never name order-metadata keys `raw_*`, because Medusa treats them as numbers.
  - SMS and e-mail never throw, so a failed message can't break an order.
- **Shop:** Next.js 16 (App Router, `proxy.ts` instead of `middleware.ts`, Turbopack).
  - Data access is in `storefront/src/lib/data/*` (server actions).
  - Check your work with `npx tsc --noEmit` and `npx eslint src`.

---

## 14. Still to build

- **Legal pages** (Terms, Returns & refunds, Delivery, Privacy — Bangla + English) and licence numbers in the footer. Checkout and sign-in already link to `/terms`, `/returns` and `/privacy`.
- **Promo popups:** delay, exit-intent and after-order "thank you + next-order code" (the database model is ready).
- **Bangla / English switch** for the whole site.
- **Tracking:** Meta Pixel + Conversions API, and Google Analytics 4.
- **Abandoned-bag SMS** and refill reminders (consent is already collected at checkout).
- **Contact page** with complaint tickets (72-hour reply target).

---

## 15. Versions

| Part | Version | Note |
|---|---|---|
| Next.js | 16.3 | `proxy.ts` replaces `middleware.ts` |
| React | 19.3 | |
| Medusa | 2.21.2 | backend, admin, JS SDK, UI |
| Tailwind CSS | 3.4 | Medusa UI's preset doesn't support Tailwind 4 yet |
| TypeScript | 5.9 | |
| ESLint | 9.39 | `eslint-config-next` 16 doesn't support ESLint 10 yet |
| Node.js | 20+ (22 in Docker) | |
| PostgreSQL / Redis | 16 / 7 | |
