# Dokploy-তে হোস্ট করার প্ল্যান (ভবিষ্যতের জন্য)

> **অবস্থা: এখন করা হয়নি — পরে করব।** এই নোটটা শুধু যেন পরে পুরো প্ল্যান মনে থাকে।
> লক্ষ্য: একটা **ফ্রেশ (আলাদা) VPS**-এ **Dokploy** দিয়ে KeenCares হোস্ট করা।

## Dokploy কী, আর কেন

Dokploy একটা self-hosted PaaS — নিজের সার্ভারে বসানো "mini Vercel/Heroku"। যা দেয়:
- **Traefik** (reverse proxy + Let's Encrypt HTTPS) — নিজে থেকেই সার্টিফিকেট নেয়।
- **Git push করলেই auto-deploy** — এবং build হয় **VPS-এর ভেতরে**, GitHub Actions লাগে না (তাই GitHub billing আটকে থাকলেও deploy আটকায় না)।
- **Database backup** (S3/R2-তে, শিডিউলড) + restore UI।
- একটা **dashboard** — logs, container stats, env vars।

ফলে আমাদের হাতে-লেখা অনেক জিনিস বাদ যায় — মানে কোড **কমে**, বাড়ে না।

## এখনকার সেটআপ → Dokploy-তে কী হবে

| এখন | Dokploy-তে |
|---|---|
| **Caddy + Caddyfile** (reverse proxy / HTTPS) | **বাদ** — Dokploy-র Traefik এটা করে। ডোমেইন UI/Traefik label-এ বসে। |
| **`deploy.sh` / `ci-receive.sh` / GitHub Actions `deploy.yml`** | **বাদ (প্রায়)** — Dokploy git push-এ নিজে deploy করে, VPS-এ build হয়। |
| **`backup.sh` / `restore.sh`** | Dokploy-র DB backup (S3/R2) + restore UI ব্যবহার করা যায়। তবে **অফ-সাইট ব্যাকআপ**-এর নিয়ম রাখতেই হবে। |
| **`.env` ফাইল VPS-এ** | Dokploy UI-তে env vars। |
| **অ্যাপের Dockerfile দুটো** | **একই থাকে** — Dokploy এগুলোই build করে, বদলানো লাগে না। |
| **Postgres + Redis** | রাখা হয় (compose-এর ভেতরে, অথবা Dokploy-managed database হিসেবে)। |

## ফ্রেশ VPS-এ সেটআপের ধাপ

1. **ঠিক সাইজের VPS নেওয়া** — Medusa + Next-এর build RAM খায়। **প্ল্যান: 12 GB RAM** — যথেষ্ট আরামদায়ক, `next build`-এ OOM-এর চিন্তা নেই, Postgres/Redis টিউন করার আর ভবিষ্যতে worker আলাদা করার হেডরুমও থাকে। (রানটাইম হালকা — backend heap এখন 768 MB-এ সীমিত; ১২ GB-তে চাইলে `NODE_OPTIONS` বাড়ানো যায়, তবে দরকার নেই।)
2. **Dokploy ইনস্টল** ফ্রেশ VPS-এ (`curl … | sh`)। নিজের Traefik + Let's Encrypt নিয়ে আসে।
3. **DNS পয়েন্ট করা** — shop + api ডোমেইনের A record → নতুন VPS-এর IP। Traefik নিজেই সার্টিফিকেট নেবে।
4. **Dokploy-তে একটা "Docker Compose" app** বানানো, `GeekSSort/keencares` রিপো কানেক্ট করা। push-এ auto-deploy।
5. **compose adapt করা** (`docker-compose.dokploy.yml` — পরে বানাতে হবে): `caddy` বাদ, 80/443 host binding বাদ, Postgres/Redis ভেতরে, দুই ডোমেইন Traefik label/Dokploy domain দিয়ে রুট করা।
6. **env vars** Dokploy UI-তে (`.env`-এর জিনিসগুলো)। **DB backup** Dokploy শিডিউলারে S3/R2-তে (অফ-সাইট)।
7. প্রথম deploy-এ migration backend start-এ চলে (CMD-তে আছে)। তারপর একবার **seed/import** (`setup-store`, `import-shopify`) Dokploy terminal থেকে।
8. **অফ-বক্স uptime pinger** (`deploy/healthcheck.sh`) চালু রাখা — Dokploy dashboard পুরো VPS ডাউন হলে জানাতে পারে না।

## যে একটা জিনিস এমনিই কাজ করবে না ⚠️

আমাদের **storefront-এর build-এ backend চালু থাকা লাগে** (build-এর সময় regions/products fetch করে — `network: host` + `extra_hosts` দিয়ে)। Dokploy-র সাধারণ `docker compose up --build` সব আগে build করে, তারপর চালু করে — তাই backend ওঠার আগেই storefront build ফেল করবে।

দুই রাস্তা:
- **(A) build decouple করা (আসল সমাধান):** catalog পেজগুলো ISR/dynamic করা, যাতে `next build`-এ live backend না লাগে। তখন যেকোনো PaaS-এ সহজে চলে, horizontal scaling-এও সাহায্য করে। **এটাই পরামর্শ।**
- **(B) phased bring-up (সাময়িক):** এখনকার `deploy.sh`-এর মতো — আগে backend build+start, তারপর storefront — Dokploy custom deploy command দিয়ে। চলে, কিন্তু ভঙ্গুর প্যাটার্নটা রয়ে যায়।

## খেয়াল রাখার বিষয়

- **ফ্রেশ/আলাদা VPS** বলেই পুরোনো shared box-এর Traefik-এর সাথে 80/443 নিয়ে লড়াই হবে না — Dokploy পুরো বক্সের মালিক।
- ব্যাকআপ সবসময় **সার্ভারের বাইরে** (S3/R2)।
- uptime pinger VPS-এর বাইরে একটা মেশিনে।

## পরের ধাপ (যখন শুরু করব)

1. দুটো ডোমেইন ঠিক করা (shop + api)।
2. (A) না (B) — build decouple করব, নাকি phased রাখব — ঠিক করা।
3. এরপর `docker-compose.dokploy.yml` বানানো (Caddy বাদ, Traefik routing সহ)। এখনকার ফাইলগুলো ঠিক রেখে, যাতে বর্তমান IP সেটআপও চলতে থাকে।
