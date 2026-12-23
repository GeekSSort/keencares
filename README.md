<p align="center">
  <img src="docs/banner.png" alt="KeenCares — original health & beauty, delivered across Bangladesh" width="100%">
</p>

<h1 align="center">KeenCares — online shop</h1>

<p align="center">
  <b>Single-vendor e-commerce for original healthcare, supplements, beauty & baby care in Bangladesh.</b><br>
  Cash on delivery, bKash, SMS and couriers built in · Medusa 2 + Next.js 16 · one low-cost VPS · no monthly SaaS fees
</p>

<p align="center">
  <img alt="Next.js" src="https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white">
  <img alt="React" src="https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black">
  <img alt="Medusa" src="https://img.shields.io/badge/Medusa-2.22-7C3AED?logo=medusa&logoColor=white">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white">
  <img alt="Tailwind CSS" src="https://img.shields.io/badge/Tailwind-3.4-06B6D4?logo=tailwindcss&logoColor=white">
  <img alt="PostgreSQL" src="https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white">
  <img alt="Redis" src="https://img.shields.io/badge/Redis-7-DC382D?logo=redis&logoColor=white">
  <img alt="Docker" src="https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker&logoColor=white">
  <img alt="Caddy" src="https://img.shields.io/badge/Caddy-HTTPS-1F88C0?logo=caddy&logoColor=white">
  <img alt="PWA" src="https://img.shields.io/badge/PWA-installable-5A0FC8?logo=pwa&logoColor=white">
</p>
<p align="center">
  <img alt="Cash on delivery" src="https://img.shields.io/badge/💵_Cash_on_Delivery-✓-00873F">
  <img alt="bKash" src="https://img.shields.io/badge/bKash-✓-E2136E">
  <img alt="SSLCommerz" src="https://img.shields.io/badge/SSLCommerz-cards_·_Nagad_·_Rocket-2B6CB0">
  <img alt="Steadfast" src="https://img.shields.io/badge/Steadfast-✓-10201A">
  <img alt="Pathao" src="https://img.shields.io/badge/Pathao-✓-E41E26">
  <img alt="SMS" src="https://img.shields.io/badge/SMS-BulkSMSBD-FFC93C">
</p>

<p align="center">
  <a href="#screenshots"><b>📸 Screenshots</b></a> ·
  <a href="#run-locally"><b>🚀 Quick start</b></a> ·
  <a href="#contabo"><b>☁️ Deploy to Contabo</b></a> ·
  <a href="#operations"><b>📦 Daily operations</b></a> ·
  <a href="#troubleshooting"><b>🛠 Troubleshooting</b></a>
</p>

<p align="center">
  <img src="docs/screenshots/web/home.png" alt="KeenCares home page on desktop" width="100%">
</p>

---

## 📚 Contents

| | | |
|---|---|---|
| 🎯 [1. What this project does](#what) | ✨ [2. Feature tour](#features) | 🏗 [3. How it is built](#architecture) |
| 🗂 [4. Folder structure](#folders) | 💻 [5. Run it on your computer](#run-locally) | ⚙️ [6. Settings (.env)](#settings) |
| 🔌 [7. Connecting payments, SMS, couriers and e-mail](#integrations) | ☁️ [8. Go live on a Contabo VPS](#contabo) | 📦 [9. Running the shop day to day](#operations) |
| 💾 [10. Updates, backups and restore](#backups) | 🎨 [11. Customising](#customising) | 🛠 [12. Troubleshooting](#troubleshooting) |
| 👩‍💻 [13. For developers](#developers) | 🧭 [14. Still to build](#roadmap) | 🏷 [15. Versions](#versions) |

🔗 **[All access links](#links)**: the live shop, admin, staging and the dashboards, in one place.

---

<a id="links"></a>

## 🔗 Access links

Passwords and keys are never written here. Where a login is needed, the table says where it comes from.

### 🟢 Production (public, through Cloudflare)

| What | Link | Login |
|---|---|---|
| Shop | [keencares.com](https://keencares.com) (`www.` redirects here) | customers register with an email and a password |
| Admin | [api.keencares.com/app/login](https://api.keencares.com/app/login) (shortcut: [admin.keencares.com](https://admin.keencares.com)) | staff email and password (owner's password manager) |
| API documentation (Swagger) | [api.keencares.com/docs](https://api.keencares.com/docs) | none |
| API health check | [api.keencares.com/health](https://api.keencares.com/health) | none |
| This manual | [docs.keencares.com](https://docs.keencares.com) | user `keencares`; the password is `DOCS_PASSWORD` in the server's `.env` |
| Sitemap and robots | [sitemap.xml](https://keencares.com/sitemap.xml), [robots.txt](https://keencares.com/robots.txt) | none (search engines and AI crawlers are allowed) |

### 🟡 Staging (private: Cloudflare Access login)

The shop, the admin screens and the manual need a **one-time code sent by email**. Only the addresses in the Access policy get one: Cloudflare, Zero Trust, Access controls, Policies, **Owner emails**.

| What | Link | Login |
|---|---|---|
| Shop | [staging.keencares.com](https://staging.keencares.com) | email code (Cloudflare Access) |
| Admin | [api-staging.keencares.com/app/login](https://api-staging.keencares.com/app/login) (shortcut: [admin-staging.keencares.com](https://admin-staging.keencares.com)) | email code first, then the same staff login as production (staging is a copy of its data) |
| API | [api-staging.keencares.com](https://api-staging.keencares.com) (everything except `/app`) | open, because the staging phone apps call it; the admin screens under `/app` need the email code |
| Manual | [docs-staging.keencares.com](https://docs-staging.keencares.com) | email code, then the docs login |

### 🛠 Where things are managed

| What | Link | Notes |
|---|---|---|
| Code, pull requests, Actions | [github.com/GeekSSort/keencares](https://github.com/GeekSSort/keencares) | `staging` and `main` deploy on merge (section 10) |
| Server panel (Dokploy) | `http://169.58.227.117:3000` | shared VPS; the KeenCares project has a `production` and a `staging` stack |
| DNS, SSL, cache, bots | [dash.cloudflare.com](https://dash.cloudflare.com) | account "GeekSSort Service", site keencares.com (SSL Full strict, bots never blocked) |
| Staging login and who may enter | [dash.cloudflare.com](https://dash.cloudflare.com), Zero Trust | Access controls, Applications, **Staging (private)**; login methods: email code |
| Domain registrar and mail | [hostinger.com](https://www.hostinger.com) | the name servers point to Cloudflare; the mailboxes and MX records stay on Hostinger |

### 🌐 How the addresses reach the server

All nine names (`@`, `www`, `api`, `admin`, `docs`, `staging`, `api-staging`, `admin-staging`, `docs-staging`) are proxied through Cloudflare to the one VPS, so the server's own IP is not visible in DNS. The mail records are not proxied.

---

<a id="what"></a>

## 🎯 1. What this project does

| Goal | How the shop handles it |
|---|---|
| Sell to all of Bangladesh | BDT prices, a 64-district address form, Inside Dhaka / Outside Dhaka delivery charges, free delivery above a set amount |
| Take the payments people actually use | **Cash on Delivery**, **bKash** and **SSLCommerz** (cards, Nagad, Rocket, net banking) |
| Cut fake COD orders | SMS confirmation link, a risk score per phone number (your own history plus Pathao's delivery record), and a call-to-confirm step for staff |
| Ship fast | One-click **CarryBee** booking, automatic tracking SMS, status checks every 30 minutes |
| Build trust | Reviews with customer photos, "Verified buyer" badges, product facts (importer, batch, expiry, MRP), a prescription-medicine lock |
| Sell more | Bundles, "frequently bought together", back-in-stock SMS, a blog, rich product pages |
| Feel like an app on phones | Bottom tab bar, bottom sheets, smooth animations, installable to the home screen (PWA) |
| Stay cheap | Runs on a single Contabo VPS with Docker. No monthly SaaS fees. |

---

<a id="features"></a>

## ✨ 2. Feature tour

<a id="screenshots"></a>

### 📸 Screenshots

#### 💻 The shop on desktop

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/web/product.png" alt="Product page"><p align="center"><sub><b>Product page</b> — gallery, MRP vs price, stock, Buy now, delivery dates</sub></p></td>
    <td width="50%"><img src="docs/screenshots/web/store.png" alt="All products"><p align="center"><sub><b>All products</b> — filters, brands, quick add</sub></p></td>
  </tr>
</table>

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/web/categories.png" alt="Categories"><p align="center"><sub><b>Categories</b> — one bright block per department</sub></p></td>
    <td width="50%"><img src="docs/screenshots/web/checkout.png" alt="Checkout"><p align="center"><sub><b>Checkout</b> — one page: details, district, payment</sub></p></td>
  </tr>
</table>

<details>
<summary><b>More shop screens</b> — bag, thank-you page, sign-in, tracking, blog, contact</summary>
<br>

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/web/bag.png" alt="Bag"><p align="center"><sub><b>Bag</b> — free-delivery bar, promo code</sub></p></td>
    <td width="50%"><img src="docs/screenshots/web/order-confirmed.png" alt="Order confirmed"><p align="center"><sub><b>Thank you</b> — order progress and what happens next</sub></p></td>
  </tr>
</table>

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/web/account.png" alt="Sign in"><p align="center"><sub><b>Account</b> — mobile number + password, or an SMS code</sub></p></td>
    <td width="50%"><img src="docs/screenshots/web/track.png" alt="Track order"><p align="center"><sub><b>Track order</b> — phone + order number, no login</sub></p></td>
  </tr>
</table>

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/web/blog.png" alt="Blog"><p align="center"><sub><b>Blog</b> — guides in English and Bangla</sub></p></td>
    <td width="50%"><img src="docs/screenshots/web/contact.png" alt="Contact"><p align="center"><sub><b>Contact</b> — call, WhatsApp, e-mail, ticket form</sub></p></td>
  </tr>
</table>

</details>

<details>
<summary><b>The whole home page, top to bottom</b></summary>
<br>
<p align="center"><img src="docs/screenshots/web/home-full.jpg" alt="Full home page on desktop" width="78%"> <img src="docs/screenshots/mobile/home-full.jpg" alt="Full home page on a phone" width="20%"></p>
</details>

#### 📱 The shop on a phone

Built to feel like an app: a bottom tab bar, bottom sheets, a sticky buy bar, and it installs to the home screen.

<table>
  <tr>
    <td width="25%"><img src="docs/screenshots/mobile/home.png" alt="Phone home"><p align="center"><sub><b>Home</b> — search first, best sellers</sub></p></td>
    <td width="25%"><img src="docs/screenshots/mobile/categories.png" alt="Phone categories"><p align="center"><sub><b>Categories</b> — nine departments</sub></p></td>
    <td width="25%"><img src="docs/screenshots/mobile/product.png" alt="Phone product page"><p align="center"><sub><b>Product</b> — sticky Add to bag / Buy now</sub></p></td>
    <td width="25%"><img src="docs/screenshots/mobile/bag.png" alt="Phone bag"><p align="center"><sub><b>Bag</b> — free-delivery progress</sub></p></td>
  </tr>
</table>

<table>
  <tr>
    <td width="25%"><img src="docs/screenshots/mobile/checkout.png" alt="Phone checkout"><p align="center"><sub><b>Checkout</b> — short form, one button</sub></p></td>
    <td width="25%"><img src="docs/screenshots/mobile/order-confirmed.png" alt="Phone thank-you page"><p align="center"><sub><b>Thank you</b> — live order steps</sub></p></td>
    <td width="25%"><img src="docs/screenshots/mobile/account.png" alt="Phone sign in"><p align="center"><sub><b>Sign in</b> — phone number or SMS code</sub></p></td>
    <td width="25%"><img src="docs/screenshots/mobile/store.png" alt="Phone product list"><p align="center"><sub><b>All products</b> — sort, brand and category chips</sub></p></td>
  </tr>
</table>

#### 🧑‍💼 The admin

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/admin/order-desk.png" alt="Order desk"><p align="center"><sub><b>Order desk</b> — To confirm → To ship → With courier</sub></p></td>
    <td width="50%"><img src="docs/screenshots/admin/order.png" alt="Order page"><p align="center"><sub><b>Order page</b> — the next step in plain words</sub></p></td>
  </tr>
</table>

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/admin/popup-editor.png" alt="Popup editor"><p align="center"><sub><b>Popups</b> — design a promo popup with a live preview</sub></p></td>
    <td width="50%"><img src="docs/screenshots/admin/banners.png" alt="Banners"><p align="center"><sub><b>Banners</b> — schedule images between home page sections</sub></p></td>
  </tr>
</table>

<details>
<summary><b>More admin screens</b> — sign-in, product details, reviews, support, e-mails, blog, bundles</summary>
<br>

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/admin/sign-in.png" alt="Admin sign-in"><p align="center"><sub><b>Sign-in</b> — KeenCares branded</sub></p></td>
    <td width="50%"><img src="docs/screenshots/admin/product-details.png" alt="Product details"><p align="center"><sub><b>Product</b> — origin, batch, expiry, prescription lock</sub></p></td>
  </tr>
</table>

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/admin/reviews.png" alt="Reviews"><p align="center"><sub><b>Reviews</b> — approve, hide or reply</sub></p></td>
    <td width="50%"><img src="docs/screenshots/admin/support.png" alt="Support"><p align="center"><sub><b>Support</b> — contact-form tickets with due times</sub></p></td>
  </tr>
</table>

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/admin/emails.png" alt="E-mail preview"><p align="center"><sub><b>E-mails</b> — see what customers receive</sub></p></td>
    <td width="50%"><img src="docs/screenshots/admin/blog-editor.png" alt="Blog editor"><p align="center"><sub><b>Blog</b> — Markdown with a side-by-side preview</sub></p></td>
  </tr>
</table>

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/admin/bundle-new.png" alt="New bundle"><p align="center"><sub><b>Bundles</b> — pick products, set % off or a fixed price</sub></p></td>
  </tr>
</table>

</details>

### 🛍 Shop (customers)
- **Home:** colour-blocked KeenCares design, animated hero, category shelves, "Why KeenCares", an animated order story, customer reviews and videos in one carousel, blog highlights.
- **Dark mode:** follows the device, with a toggle that remembers the choice.
- **Banners and popups:** promotional banners between home page sections and promo popups (after a wait, when leaving, or on the thank-you page), both scheduled by staff in the admin.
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
- **Loyalty points:** earned when an order is delivered, and turned into a taka-off voucher code from the Loyalty page once the balance reaches the milestone. The counter takes them too.
- **Help & policy pages:** About, Contact, FAQ, Delivery, Return & refund, Terms and Privacy. Each has a Bangla summary, a side menu and numbered sections. All the business details (phones, hours, address, delivery days, return windows) come from one file: `storefront/src/lib/site.ts`.
- **Contact form:** creates a support ticket (`KC-T…`) and texts the customer the ticket number with a 72-hour reply promise.
- **Footer:** contact cards (call, WhatsApp, e-mail, map), category links, help links and payment badges.
- **Also on the site:** blog (English and Bangla posts), bundles page (`/bundles`), offline page.
- **Apps:** an Android app that wraps the shop in a web view (`mobile/`, Capacitor) and a native React Native app on the same store API (`app/`, Expo).

### 🧑‍💼 Admin (staff) — `https://API_DOMAIN/app`
- **KeenCares branding:** logo login page, and every page in the shop's green and lime.
- **Dashboard:** sales by day (website vs counter) and a to-do list of what needs attention.
- **Order desk:**
  - three tabs: *To confirm* → *To ship* → *With courier*
  - tap-to-call phone numbers
  - bulk print labels, packing slips and invoices
- **Support:** Contact-form tickets with due-in / overdue badges, tap-to-call, and staff notes; resolve or reopen.
- **Order page:**
  - progress line and **the next step** in plain words (call and confirm → book courier → on the way → delivered)
  - money summary ("Collect ৳3,020 in cash"), customer card, print buttons
  - Medusa's own sections are folded under "Advanced"
- **Printing:**
  - A4 invoice / cash memo with BIN
  - packing slip with batch, expiry and a checklist
  - 4×6" delivery label with a big COD amount and a scannable barcode
- **Counter sale:** ring up a walk-in customer (cash, bKash or card) from the same stock.
- **Stock:** one list of every product with *Running low* / *Out of stock* filters and quick plus / minus.
- **Analytics:** live visitors and an activity map.
- **Banners:** image, optional phone image, link, position on the home page, start and end time.
- **Popups:** headline, text, picture, discount code, colour, trigger, pages and schedule, with a live preview.
- **Reviews:** approve, hide or reply. Verified buyers are published automatically.
- **Bundles:** pick products and set % off or a fixed price, with optional start and end dates.
- **Loyalty:** the rules (points per taka spent, the point's worth, the redeem milestone), every customer's balance, and adding or taking points by hand.
- **Blog:** Markdown editor with preview, cover image, tags, SEO fields, scheduled publishing.
- **Product page details (on every product):**
  - origin, importer, net quantity, MRP, batch, expiry, refill days
  - benefits, how to use, ingredients, warnings
  - videos
  - **prescription lock** (blocks online ordering)
- **E-mails:** preview every customer e-mail on desktop and phone widths.
- **Plus everything standard in Medusa:** products, inventory, customers, promotions and discount codes, price lists (sales), regions, users.

### 📨 Automatic messages

```mermaid
flowchart LR
    A([🛒 Order placed]) -->|COD| B[📱 SMS with confirm link]
    A -->|bKash / card| C[✅ Confirmed automatically]
    B --> D{Customer taps link<br/>or staff calls}
    D -->|confirm| C
    D -->|cancel| X([❌ Cancelled + SMS])
    C --> E[🚚 Booked with courier<br/>SMS + e-mail with tracking no.]
    E --> F[📍 Status checked every 30 min<br/>+ Steadfast / CarryBee webhook]
    F --> G([🎉 Delivered<br/>cash recorded · review request])
```

| When | SMS (everyone) | E-mail (if the customer gave one) |
|---|---|---|
| Order placed | ✓ with a one-tap confirm link for COD | ✓ order summary + invoice link |
| Confirmed / cancelled | ✓ | – |
| Booked with courier | ✓ with the tracking number | ✓ with a tracking button |
| Delivered | ✓ | ✓ with a review request |
| Back in stock | ✓ (customer asked on the product page) | – |
| Sign-up / login code | ✓ 6-digit code | ✓ welcome e-mail |

---

<a id="architecture"></a>

## 🏗 3. How it is built

```mermaid
flowchart TB
    subgraph users[" "]
        direction LR
        C["📱💻 Customers<br/><b>keencares.com</b>"]
        S["🧑‍💼 Staff<br/><b>api.keencares.com/app</b>"]
    end

    subgraph vps["☁️ Contabo VPS — Docker Compose"]
        CA["🔒 Caddy<br/>free HTTPS · gzip · routing"]
        SF["🛍 storefront<br/>Next.js 16 · React 19"]
        BE["⚙️ backend<br/>Medusa 2 API + admin<br/>custom modules · jobs · subscribers"]
        PG[("🐘 PostgreSQL<br/>all data")]
        RD[("⚡ Redis<br/>cache · events · jobs")]
        UP[("🖼 uploads volume<br/>product & review photos")]
    end

    subgraph ext["🌐 Outside services"]
        direction LR
        PAY["💳 SSLCommerz · bKash"]
        SMS["📨 BulkSMSBD"]
        COU["🚚 Steadfast · Pathao · CarryBee"]
        MAIL["✉️ SMTP e-mail"]
    end

    C --> CA
    S --> CA
    CA -->|shop pages| SF
    CA -->|API · admin| BE
    SF -->|REST API| BE
    BE --- PG
    BE --- RD
    BE --- UP
    BE <--> PAY
    BE --> SMS
    BE <--> COU
    BE --> MAIL

    classDef green fill:#00873F,stroke:#10201A,color:#fff;
    classDef lime fill:#BDEB3B,stroke:#10201A,color:#10201A;
    classDef paper fill:#F3F6F1,stroke:#10201A,color:#10201A;
    class SF,BE green
    class CA lime
    class PG,RD,UP paper
    class PAY,SMS,COU,MAIL paper
```

- **Medusa 2** is the commerce engine: products, carts, orders, customers, promotions and admin. KeenCares features are added as custom modules, API routes, scheduled jobs, subscribers and admin extensions, so Medusa itself stays untouched and upgradable.
- **Next.js** renders the shop on the server (fast first load, good SEO), with small client components for the interactive parts.
- **Docker Compose** runs the five containers on the VPS: `postgres`, `redis`, `backend`, `storefront` and `caddy`.

---

<a id="folders"></a>

## 🗂 4. Folder structure

```
keencares/
├── backend/                     Medusa server + admin
│   ├── medusa-config.ts         modules, payment/SMS/e-mail providers, admin theme
│   ├── data/                    offline sample catalogue (22 products)
│   └── src/
│       ├── admin/               admin extensions
│       │   ├── routes/          Dashboard, Order desk, Counter sale, Stock, Analytics, Banners, Popups,
│       │   │                    Bundles, Reviews, Support, Blog, E-mails pages
│       │   ├── widgets/         order cockpit, product page details, login logo
│       │   └── theme/           KeenCares admin colours + logo
│       ├── api/                 custom API routes (store/*, admin/*, hooks/*, payments/*)
│       ├── jobs/                courier status sync, back-in-stock SMS (every 30 min)
│       ├── lib/                 shared logic: SMS texts, couriers, risk, OTP, print, e-mails
│       ├── modules/
│       │   ├── kc/              reviews, stock alerts, bundles, OTP codes, banners, popups, tickets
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
├── mobile/                      Android app: the shop in a web view (Capacitor)
├── app/                         native shopping app (Expo / React Native)
├── e2e/                         Playwright end-to-end tests + load test
├── tools/mock-gateways/         fake SSLCommerz / bKash / couriers / SMS for local tests
├── .github/workflows/           CI (typecheck + lint) and SSH deploy
├── deploy/                      setup-vps.sh, deploy.sh, backup.sh
├── docker-compose.yml           production stack (Contabo)
├── docker-compose.dev.yml       Postgres + Redis for local development
├── Caddyfile                    HTTPS + routing
├── .env.example                 every production setting, with comments
├── dev-setup.sh                 one-time local setup
└── dev.sh                       start everything locally
```

---

<a id="run-locally"></a>

## 💻 5. Run it on your computer

### 🧰 You need
- **Node.js 22.22.0 or newer**: <https://nodejs.org>
- **Docker Desktop**, opened and running (it provides PostgreSQL + Redis): <https://www.docker.com/products/docker-desktop/>
- About 3 GB of free disk space

Yarn is bundled in the project, so you don't need to install it.

### 🥇 First time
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

### ▶️ Every day
```bash
bash dev.sh
```
| Open | Address |
|---|---|
| Shop | http://localhost:8000 |
| Admin | http://localhost:9000/app |

`dev.sh` also installs new packages and applies database updates, so run it after every code update. Stop everything with **Ctrl + C**.

### 💡 Good to know when testing locally
- **SMS isn't sent** until you add an SMS key. The text is printed in the terminal instead, including login codes: look for `[otp:dev] 017… -> 123456`.
- **E-mails are only logged** (`[email:dev]`) until `SMTP_HOST` is set.
- **Test payments:** add *sandbox* SSLCommerz / bKash keys to `backend/.env`, then run `yarn sync-settings` inside `backend/`.
- **Start over with an empty database:** `bash dev-setup.sh --reset`.
- **Port clash:** if another Postgres or Redis already runs on your Mac it doesn't matter, because this project uses ports 5433 and 6380.

### ⌨️ Useful commands (inside `backend/`)
Shortcut: `y` = `node .yarn/releases/yarn-4.12.0.cjs`

| Command | What it does |
|---|---|
| `y import-shopify` | Import new products from keencares.com (skips products already imported) |
| `y import-sample` | Import the 22-product offline sample |
| `y setup-store` | Re-run the store setup (safe to repeat) |
| `y sync-settings` | Apply delivery fees, free delivery and the available payment methods from `.env` |
| `npx medusa user -e you@example.com -p 'Password123'` | Add another admin user |
| `y reset-password` | List the admin logins, then set a new password for one of them |
| `npx medusa db:migrate --execute-safe-links --execute-safe-search` | Apply database changes |

---

<a id="settings"></a>

## ⚙️ 6. Settings (.env)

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
| Delivery | `INSIDE_DHAKA_FEE`, `OUTSIDE_DHAKA_FEE`, `FREE_DELIVERY_OVER` | Taka; `0` = no free delivery. The free-delivery amount is set in admin Settings > Store > Delivery; `FREE_DELIVERY_OVER` is only the starting value until the owner saves one there |
| Business | `STORE_NAME`, `STORE_PHONE`, `STORE_EMAIL`, `STORE_BIN`, `STORE_TRADE_LICENSE` | printed on invoices, labels and e-mails |
| SSLCommerz | `SSLCOMMERZ_STORE_ID`, `SSLCOMMERZ_STORE_PASSWORD`, `SSLCOMMERZ_LIVE` | `false` = sandbox |
| bKash | `BKASH_APP_KEY`, `BKASH_APP_SECRET`, `BKASH_USERNAME`, `BKASH_PASSWORD`, `BKASH_LIVE` | tokenized checkout |
| SMS | `SMS_API_KEY`, `SMS_SENDER_ID` | BulkSMSBD |
| Steadfast | `STEADFAST_API_KEY`, `STEADFAST_SECRET_KEY`, `STEADFAST_WEBHOOK_TOKEN` | |
| Pathao | `PATHAO_CLIENT_ID`, `PATHAO_CLIENT_SECRET`, `PATHAO_USERNAME`, `PATHAO_PASSWORD`, `PATHAO_STORE_ID`, `PATHAO_SANDBOX` | |
| Couriers offered | `KC_COURIERS` | empty = CarryBee only; `carrybee,steadfast,pathao` offers all three |
| CarryBee | `CARRYBEE_CLIENT_ID`, `CARRYBEE_CLIENT_SECRET`, `CARRYBEE_CLIENT_CONTEXT`, `CARRYBEE_STORE_ID`, `CARRYBEE_SANDBOX`, `CARRYBEE_WEBHOOK_SECRET`, `CARRYBEE_WEBHOOK_REPLY` | or admin Courier settings |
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

<a id="integrations"></a>

## 🔌 7. Connecting payments, SMS, couriers and e-mail

Each of these works as soon as its keys are in `.env`. Test with sandbox keys first.

### 💳 SSLCommerz (cards, Nagad, Rocket, net banking)
1. Create a sandbox account at <https://developer.sslcommerz.com/registration/>. You get a store ID and password.
2. Put them in `SSLCOMMERZ_STORE_ID` / `SSLCOMMERZ_STORE_PASSWORD`, keep `SSLCOMMERZ_LIVE=false`, then run `sync-settings`.
3. In the SSLCommerz merchant panel, set the **IPN URL** to `https://API_DOMAIN/hooks/payment/sslcommerz_sslcommerz`.
4. For live payments: apply for a live store with SSLCommerz, swap in the live keys, and set `SSLCOMMERZ_LIVE=true`.

```mermaid
sequenceDiagram
    autonumber
    actor C as 🧑 Customer
    participant SF as 🛍 Shop (Next.js)
    participant BE as ⚙️ Backend (Medusa)
    participant G as 💳 SSLCommerz / bKash
    C->>SF: Pay ৳3,080 with bKash / card
    SF->>BE: create payment session
    BE->>G: start payment (amount, order ref)
    G-->>C: secure payment page
    C->>G: pays
    G->>BE: redirect back (+ IPN for SSLCommerz)
    BE->>G: verify payment server-to-server
    G-->>BE: VALID ✓
    BE->>BE: place order, SMS + e-mail
    BE-->>SF: redirect to thank-you page
    SF-->>C: 🎉 Order 1024 confirmed
```

How it works: the backend never trusts what the browser sends back. It re-checks every payment with SSLCommerz before it places the order, and the IPN completes the order even if the customer closes the tab.

### 📱 bKash (tokenized checkout)
1. Get merchant API credentials from bKash (app key, app secret, username, password). Sandbox credentials come from bKash's developer portal or your bKash account manager.
2. Put them in the `BKASH_*` settings, keep `BKASH_LIVE=false` for sandbox, then run `sync-settings`.
3. The callback URL is set automatically: `https://API_DOMAIN/payments/bkash/return`.

### 📨 SMS (BulkSMSBD)
1. Open an account at <https://bulksmsbd.net>, buy credit, and get an **API key**. Ask for a **sender ID** ("KeenCares") or use their default.
2. Set `SMS_API_KEY` and `SMS_SENDER_ID`.

Texts are in Bangla and kept short, since a Bangla SMS segment is 70 characters. You can edit them in `backend/src/lib/sms-texts.ts` → `SMS`.

### 🚚 Steadfast (hidden: add it to `KC_COURIERS` to offer it)
1. Steadfast merchant panel → **API**: copy the API key and secret into `STEADFAST_API_KEY` / `STEADFAST_SECRET_KEY`.
2. For instant status updates, set a long random `STEADFAST_WEBHOOK_TOKEN`. In the Steadfast panel, add the webhook `https://API_DOMAIN/hooks/steadfast` with that token as the Bearer token.

### 🛵 Pathao (hidden: add it to `KC_COURIERS` to offer it)
1. Pathao merchant panel → developer API: copy the client ID and secret, plus your merchant login e-mail and password, into the `PATHAO_*` settings.
2. Set `PATHAO_STORE_ID` to the ID of your pickup store. Use `PATHAO_SANDBOX=true` while testing.

With Pathao keys set, the risk score also includes Pathao's delivery success rate for each customer's phone number.

### 🐝 CarryBee
1. CarryBee merchant panel → **Developer → API Credentials**: copy the Client ID, Client Secret and Client Context into admin **Courier settings** (CarryBee card). The sandbox has its own set; choose "Sandbox (testing)" on the card while using it.
2. Press **Save and test**: the card lists your pickup stores. Put the Store ID in and save again.
3. Delivery updates: on the card choose a webhook password. In CarryBee's **Developer → Webhook Integration** paste the address `https://API_DOMAIN/hooks/carrybee` and the same password, copy the value that page says your answer must contain into the card, save, then **Add Webhook** with all events.
4. A parcel cancelled in CarryBee shows as returned in the shop. A part delivery, a failed attempt or a paid return changes nothing: handle it by hand.

### ✉️ E-mail (any SMTP)
Options, all free to start:
- your domain's mailbox, e.g. from your domain host
- **Google Workspace / Gmail** with an *app password* (`smtp.gmail.com`, port 587)
- **Zoho Mail**
- **Brevo** (300 e-mails/day free)

Set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` and `EMAIL_FROM` (e.g. `KeenCares <orders@keencares.com>`).

To stop mail going to spam, add the **SPF** and **DKIM** records your mail provider gives you to your domain's DNS.

---

<a id="contabo"></a>

## ☁️ 8. Go live on a Contabo VPS

```mermaid
flowchart LR
    A["🛒 Order Contabo<br/>Cloud VPS · Ubuntu 24.04"] --> B["🌍 DNS A records<br/>@ · www · api → VPS IP"]
    B --> C["📥 git clone<br/>+ setup-vps.sh"]
    C --> D["⚙️ .env<br/>domains + keys"]
    D --> E["🚀 deploy.sh<br/>build · HTTPS · import products"]
    E --> F(["✅ Live<br/>shop + admin"])
    classDef s fill:#BDEB3B,stroke:#10201A,color:#10201A;
    class F s
```

### 🧾 What to order
- **Product:** Contabo **Cloud VPS**. The entry plan (4 vCPU / 8 GB RAM / NVMe class) is plenty for this shop.
- **Region:** the closest to Bangladesh that Contabo offers, e.g. **Singapore** (or India if listed).
- **Image:** **Ubuntu 24.04**.
- **Login:** add your **SSH key** during checkout (safer than a password). Contabo e-mails you the **IP address**.

### 🌍 Step 1 — Point your domain at the server
In your domain's DNS panel, create:

| Type | Name | Value |
|---|---|---|
| A | `@` (keencares.com) | your VPS IP |
| A | `www` | your VPS IP |
| A | `api` | your VPS IP |

**Tip:** to keep the Shopify site live while you test, do not touch `@` and `www` yet. This shop uses `new`, `admin`, `api` and `docs` first (Step 5) and switches `@` and `www` on launch day (Step 6).

### 📥 Step 2 — Put the code on the server
```bash
ssh root@YOUR_VPS_IP
git clone <your-repo-url> /opt/keencares        # or upload the folder with SFTP (e.g. FileZilla)
cd /opt/keencares
bash deploy/setup-vps.sh
```
`setup-vps.sh` updates Ubuntu, installs Docker, adds swap, and turns on the firewall (only SSH, 80 and 443 are open).

### ⚙️ Step 3 — Settings
```bash
bash deploy/deploy.sh      # first run creates .env with random secrets, then stops
nano .env                  # set SHOP_DOMAIN, API_DOMAIN and whichever keys you already have
```

### 🚀 Step 4 — Launch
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

### 🌐 Step 5 — Put the shop on its domain names (shared VPS, HTTPS)

The live shop runs on one Contabo VPS (`13.140.141.131`) that **also hosts other apps**, so it sits behind the server's shared **Traefik** (automatic HTTPS) instead of its own Caddy. `docker-compose.traefik.yml` adds that routing on top of `docker-compose.yml` (same containers and data). The steps and the way back are in `deploy/DOMAIN.md`.

**Live links (old Contabo server, kept for history; current addresses are in [Access links](#links))**

| What | Link | Login |
|---|---|---|
| Shop (test address; later `keencares.com`) | [new.keencares.com](https://new.keencares.com) | customers register on the Account page with an email and a password |
| Admin | [api.keencares.com/app/login](https://api.keencares.com/app/login) (shortcut: [admin.keencares.com](https://admin.keencares.com)) | email `admin@keencares.com`; the password is in the owner's password manager |
| API documentation (Swagger) | [api.keencares.com](https://api.keencares.com) | none |
| This manual | [docs.keencares.com](https://docs.keencares.com) | user `keencares`; the password is `DOCS_PASSWORD` in the server's `.env` |

Passwords are never written in this repository. To get the admin password back, see "Good to know" below.

| Name | What | Address on the IP (fallback) |
|---|---|---|
| `new.keencares.com` (later `keencares.com`) | the shop | `http://13.140.141.131:3040` |
| `admin.keencares.com` | shortcut: opens the admin login | |
| `api.keencares.com` | the API, the admin at `/app/login`, API documentation (Swagger) at `/docs` | `http://13.140.141.131:4040` |
| `docs.keencares.com` | this manual (one login: `DOCS_USER` / `DOCS_PASSWORD`) | `http://13.140.141.131:5040` |

**DNS (Hostinger):** one A record each for `new`, `admin`, `api` and `docs`, all pointing to `13.140.141.131`. While the old Shopify store is live, leave `@`, `www` and the MX (email) records alone.

**Server settings** (`/opt/apps/keencares/.env`; `deploy/DOMAIN.md` has a ready command that backs it up first):

```bash
COMPOSE_FILE=docker-compose.yml:docker-compose.traefik.yml
PROXY_SERVICE=                       # empty: Caddy is not started, Traefik owns ports 80 and 443
SHOP_DOMAIN=new.keencares.com        # keencares.com on launch day
API_DOMAIN=api.keencares.com
ADMIN_DOMAIN=admin.keencares.com
DOCS_DOMAIN=docs.keencares.com
```

Then run the **Deploy** workflow (GitHub, Actions, Deploy, Run workflow). The shop is rebuilt for the new addresses, and Traefik gets the Let's Encrypt certificates by itself (the resolver `customdomains`, HTTP challenge).

### 🏁 Step 6 — Launch day: move keencares.com from Shopify

Before the switch, tick these on `new.keencares.com`:

- [ ] Place a test COD order and a small real bKash/card payment, then refund it from the gateway panel.
- [ ] Check that the order SMS and e-mail arrive.
- [ ] Book a test parcel with CarryBee, then cancel it in their panel.
- [ ] Print an invoice, a packing slip and a label.
- [ ] Fill in the business details (`STORE_*`) and WhatsApp / support numbers.
- [ ] Set the SSLCommerz IPN and Steadfast webhook URLs (section 7).
- [ ] Turn on daily backups (section 10) and take a Contabo **snapshot**.
- [ ] Register a customer, place a cash-on-delivery order, and sign in to the admin.

**The switch** (only when everything above is ticked):
1. In `.env` set `SHOP_DOMAIN=keencares.com` and `SHOP_WWW_DOMAIN=www.keencares.com`, then run Deploy.
2. In Hostinger point `@` to `13.140.141.131`, and `www` to `keencares.com` (a CNAME) or to the IP. Keep the Shopify store until a real order has worked.
3. In bKash, SSLCommerz and Steadfast set the return and webhook addresses to `https://api.keencares.com/...`.

### 📝 Good to know

- The server shares 8 GB of memory with the other apps. If it has no swap, run the swap command from `deploy/DOMAIN.md` once; without it the server can run out of memory and kill processes.
- To get the admin password back: `docker compose exec -T -e ADMIN_EMAIL='admin@keencares.com' -e NEW_PASSWORD='a-long-one' backend npx medusa exec ./src/scripts/reset-password.js` on the server.
- Customers sign in with an **email and password**. The mobile-number and SMS-code sign-in is switched off until an SMS provider is set up (`PHONE_LOGIN=1`).

---

<a id="operations"></a>

## 📦 9. Running the shop day to day

### 🔄 Order workflow

```mermaid
stateDiagram-v2
    direction LR
    [*] --> Placed: customer orders
    Placed --> Confirmed: taps SMS link / staff calls
    Placed --> Cancelled: no answer / fake
    Confirmed --> WithCourier: 🖨 packing slip → 🚚 book CarryBee
    WithCourier --> Delivered: courier status (every 30 min / webhook)
    WithCourier --> Cancelled: returned
    Delivered --> [*]
    Cancelled --> [*]
    note right of Placed
        bKash / card orders
        start as Confirmed
    end note
```

1. **A customer orders.**
   - *COD:* they get an SMS with a one-tap **confirm** link.
   - *bKash/card:* the order arrives already paid and confirmed.
2. **Admin › Order desk › To confirm.**
   - Open an order and check the **risk score**.
   - Call the customer (tap the number), then press **✓ Customer confirmed** or **Cancel order**.
   - If the customer tapped the SMS link, the order has already moved on.
3. **To ship.**
   - Print the **packing slip**, then pack (the slip lists batch and expiry).
   - Press **Book CarryBee**. The tracking number is saved, texted and e-mailed to the customer, and the order moves to *With courier*.
   - Print the **delivery label** and stick it on the parcel.
   - To do many at once, tick orders in the Order desk and use **Print labels** / **Packing slips**.
4. **With courier.** The status is checked every 30 minutes (Steadfast can also push updates instantly). When a parcel is delivered, the order is completed, the COD cash is recorded, and the customer gets a thank-you SMS/e-mail asking for a review.

### 🧴 Products
- **Add or edit products** in *Products*. Each product page has a **Product page details** box: origin, importer, net quantity, MRP, batch, expiry, benefits, how to use, ingredients, warnings, videos and the prescription lock.
- **Sale prices:** use *Price Lists* (type Sale). The shop shows the crossed-out price and "Save X%".
- **Discount codes:** use *Promotions*.
- **Bundles:** *Bundles › New bundle* → search and add products, then set % off or a fixed bundle price.
- **Stock:** *Inventory*. Customers can ask to be told when a product is back, and they're texted automatically.

### 📝 Content
- **Blog:** *Blog › New post* (Markdown, English or Bangla, cover image, tags, SEO title and description, scheduled date).
- **Reviews:** *Reviews › Pending* → Approve / Hide / Reply. Reviews from verified buyers appear straight away.
- **Banners:** *Banners › Add banner* → image (1600×400, optional 800×600 for phones), link, where on the home page, start and end time. Changes show within a minute.
- **Popups:** *Popups › Add popup* → headline, text, discount code, trigger and schedule. The code is only displayed, so create it in *Promotions* first.
- **E-mails:** *E-mails* shows what customers receive.

---

<a id="backups"></a>

## 💾 10. Updates, backups and restore

### 🔁 Deploy new code
```bash
cd /opt/keencares
git pull
bash deploy/deploy.sh
```
Database changes are applied automatically when the backend starts.

### 🔀 How a change goes live (GitHub)
1. A change is made on a branch and a **pull request** is opened.
2. GitHub checks it (backend, storefront, deploy files): about 2 minutes.
3. **Merging to `main` deploys straight to the server** (10 to 20 minutes). It rolls back by itself if the shop does not start, after saving a database copy.
4. The slow `money-flows` test runs only when started by hand (Actions, CI, Run workflow).
5. A change that touches no running code (text, docs) can skip all of this by putting `[skip ci]` in the commit message; nothing is checked or deployed then.

### 🗓 Daily backups
```bash
crontab -e
# add this line (runs every night at 3 AM, keeps 7 days):
0 3 * * * bash /opt/keencares/deploy/backup.sh
```
Each backup is saved in `/opt/keencares/backups/`:
- `db-DATE.sql.gz`: the whole database
- `uploads-DATE.tgz`: uploaded images

Copy them off the server regularly, e.g. `scp root@IP:/opt/keencares/backups/* ./`. Also use Contabo's **snapshot** feature before big changes.

### ♻️ Restore
```bash
cd /opt/keencares
docker compose stop backend storefront
gunzip -c backups/db-2026-10-01.sql.gz | docker compose exec -T postgres psql -U medusa -d medusa
docker run --rm -v keencares_uploads:/u -v "$PWD/backups:/b" alpine sh -c "cd /u && tar xzf /b/uploads-2026-10-01.tgz"
docker compose up -d
```
Restore into an **empty** database, i.e. on a fresh server or after `docker compose down -v`.

### 👀 Watching the server
- **Logs:** `docker compose logs -f backend` (or `storefront`, `caddy`)
- **Status:** `docker compose ps`
- **Disk / memory:** `df -h`, `free -m`
- **Free uptime alert:** add `https://SHOP_DOMAIN` and `https://API_DOMAIN/health` to UptimeRobot.

---

<a id="customising"></a>

## 🎨 11. Customising

| Change | Where |
|---|---|
| Free-delivery amount | Admin Settings > Store > **Delivery** (nothing to run or redeploy) |
| Delivery fees | `.env` (`INSIDE_DHAKA_FEE`, `OUTSIDE_DHAKA_FEE`), then run `sync-settings` |
| Colours and fonts (shop) | `storefront/tailwind.config.js` (`blk` and `kc` colours), `storefront/src/styles/globals.css` |
| Category colours | `storefront/src/lib/util/category-theme.ts` |
| Home page sections | `storefront/src/app/[countryCode]/(main)/page.tsx` |
| SMS texts (Bangla) | `backend/src/lib/sms-texts.ts` → `SMS` |
| E-mail design and texts | `backend/src/lib/emails.ts` |
| Invoice, slip and label layout | `backend/src/lib/print.ts` |
| Admin colours / login page | `backend/src/admin/theme/keencares.css` |
| COD risk scoring | `backend/src/lib/risk.ts` |
| Districts list | `storefront/src/lib/util/bd-districts.ts` |
| App icon / name (PWA) | `storefront/public/icon-*.png`, `storefront/src/app/manifest.ts` |
| Logo | `storefront/public/keencares-logo.svg` (+ `keencares-logo-email.png` for e-mails) |

---

<a id="troubleshooting"></a>

## 🛠 12. Troubleshooting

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
| A new address shows "Your connection is not private" | The server is not routing that name yet, or the first certificate is still being issued. Check the `.env` lines in section 8 and that the Deploy workflow ran after changing them; the certificate arrives a minute or two later |
| `Cannot GET /` on the API address | Normal: use `/app/login` for the admin and `/docs` for the API documentation (on the domain the bare `api.` address shows the documentation) |
| The server kills processes / apps vanish | It ran out of memory: add swap (section 8), and check `free -h` and `docker stats` |
| Admin looks unstyled after an update | Hard refresh (Ctrl/Cmd + Shift + R) |
| Admin says the password is wrong | `medusa user` can only *create* a login, so it cannot change an existing password. On the server run `docker compose exec backend npx medusa exec ./src/scripts/reset-password.js` (note `.js` — the container holds the compiled scripts): it lists the logins, then set one with `ADMIN_EMAIL=… NEW_PASSWORD=…` |

---

<a id="developers"></a>

## 👩‍💻 13. For developers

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
| `/hooks/steadfast`, `/hooks/carrybee`, `/hooks/payment/sslcommerz_sslcommerz` | Webhooks |

- **Mobile API reference:** the shop's API for the iOS and Android apps, customers and staff, is generated from `docs/mobile-api/build.py` into `docs/mobile-api/` (a readable page and `openapi.json` for Postman or Insomnia). The API itself serves it as Swagger at `/docs` (`https://api.keencares.com/docs`), and the manual has it at `/api/index.html`. When a `/store` or `/admin/kc` route used by an app changes, update the list in `build.py` and run `python3 docs/mobile-api/build.py docs/mobile-api backend/src/api/docs/spec.ts`.
- **Rules the code follows:**
  - Never trust payment results from the browser; always re-verify with the gateway.
  - Never name order-metadata keys `raw_*`, because Medusa treats them as numbers.
  - SMS and e-mail never throw, so a failed message can't break an order.
- **Shop:** Next.js 16 (App Router, `proxy.ts` instead of `middleware.ts`, Turbopack).
  - Data access is in `storefront/src/lib/data/*` (server actions).
  - Check your work with `npx tsc --noEmit`, `npx eslint src` and `npx next build`.
- **Tests:**
  - `yarn test:unit` in `backend/` for the unit tests.
  - `bash e2e/run.sh` runs the Playwright suite against mock gateways: COD checkout, phone sign-up and sign-in, order tracking, the admin order desk, SEO, accessibility, visual snapshots and the 390px phone layout. See `e2e/README.md`.
  - `node tools/mock-gateways/server.js` fakes SSLCommerz, bKash, Steadfast, Pathao and SMS on port 4010, so nothing real is charged or texted.
- **CI:** GitHub Actions runs the typecheck, lint and unit tests on every pull request and push (`.github/workflows/ci.yml`, about 2 minutes); the slow money-flow test runs only by hand. `deploy-dokploy.yml` rebuilds the Dokploy stack on a push to `main` (production) or `staging` (staging); it does not wait for CI on `main`.
- **More context:** `CLAUDE.md` holds the rules most changes need and the version rules; `docs/dev/notes/` holds the detail for each area.

---

<a id="roadmap"></a>

## 🧭 14. Still to build

- **Bangla / English switch** for the whole site.
- **Tracking:** Meta Pixel + Conversions API, and Google Analytics 4.
- **Abandoned-bag SMS** and refill reminders (consent is already collected at checkout).
- **In the native app:** bKash / SSLCommerz payments, reviews, bundles, promo codes, loyalty points and dark mode.

---

<a id="versions"></a>

## 🏷 15. Versions

| Part | Version | Note |
|---|---|---|
| Next.js | 16.3 | `proxy.ts` replaces `middleware.ts` |
| React | 19.3 | |
| Medusa | 2.25.0 | backend, admin and JS SDK; storefront UI 4.2.9 |
| Tailwind CSS | 3.4 | Medusa UI's preset doesn't support Tailwind 4 yet |
| TypeScript | 5.9 | |
| ESLint | 9.39 | `eslint-config-next` 16 doesn't support ESLint 10 yet |
| Node.js | 22.22.0+ (22 in Docker) | |
| PostgreSQL / Redis | 16 / 7 | |

---

<p align="center">
  <img src="storefront/public/icon-192.png" width="56" alt=""><br>
  <sub>Made for <b>KeenCares</b> · সুস্থতার সঙ্গী · Dhaka, Bangladesh</sub>
</p>
