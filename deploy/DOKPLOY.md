# Dokploy-তে হোস্ট করার প্ল্যান (ভবিষ্যতের জন্য)

> **অবস্থা: এখন করা হয়নি — পরে করব।** এই নোটটা শুধু যেন পরে পুরো প্ল্যান মনে থাকে।
> লক্ষ্য: একটা **ফ্রেশ (আলাদা) VPS**-এ **Dokploy** দিয়ে KeenCares হোস্ট করা।

## Quick setup in English (production and staging on one Dokploy)

`docker-compose.dokploy.yml` is the file Dokploy builds. In Dokploy: Create Project, Create Service > Compose, provider GitHub `GeekSSort/keencares`, compose path `./docker-compose.dokploy.yml`, then the env vars below, the domains' A records, Deploy.

| Env var | Production | Staging |
|---|---|---|
| `STACK` | (unset, `kc`) | `kcs`: keeps Traefik router names apart on one server |
| `SHOP_DOMAIN` / `API_DOMAIN` | `keencares.com` / `api.keencares.com` | `staging.keencares.com` / `api-staging.keencares.com` |
| `ADMIN_DOMAIN` (optional) | `admin.keencares.com` | unset |
| `ROBOTS_TAG` | unset | `noindex, nofollow` |
| `POSTGRES_PASSWORD`, `JWT_SECRET`, `COOKIE_SECRET`, `REVALIDATE_SECRET` | new random values | different new random values |
| `MEDUSA_PUBLISHABLE_KEY` | from the restored database (admin > Settings > Publishable API keys) | from its own database |
| Payment / SMS / courier / Telegram keys | real | empty or sandbox: nothing real is sent |
| Manual (optional) | `COMPOSE_PROFILES=docs`, `DOCS_DOMAIN`, `DOCS_PASSWORD` | leave out |

## Automatic deploys (merge and it updates)

Two paths, so GitHub Actions minutes (the Free plan has about 2,000 a month for the whole organization) are not spent waiting for builds:

- **Staging: by webhook, zero Actions minutes.** GitHub calls Dokploy's own deploy webhook on every push to `staging`; Dokploy rebuilds that stack from its branch. CI already ran on the pull request and does not run again. Setup below ("Staging by webhook").
- **Production: after CI, trigger and return.** A push to `main` runs CI; when it passes, `.github/workflows/deploy-dokploy.yml` asks Dokploy (through the server script, `deploy/dokploy-deploy.sh`, in its `nowait` mode) to rebuild production and **returns at once** instead of waiting for the build. Production is never on a webhook, so broken code cannot go live by a push alone. The same workflow's **Run workflow** button rebuilds either stack by hand.
- Dokploy's own **Deploy** button on a stack always works, even when GitHub Actions is out of minutes.

- The workflow's one secret is `DOKPLOY_SSH_KEY`. Its public half is in the server's `~/.ssh/authorized_keys` as `restrict,command="/usr/local/bin/keencares-dokploy-deploy" ssh-ed25519 AAAA... keencares-github-actions`: that key can run the script and nothing else. After changing the script, install it again by hand (`install -m 755 deploy/dokploy-deploy.sh /usr/local/bin/keencares-dokploy-deploy`).
- Each Dokploy stack must have **Autodeploy on** and its branch set (production `main`, staging `staging`): Dokploy refuses the trigger otherwise. The script finds the stacks by Dokploy's app names (`production`, `staging` at the top of the script); if a stack is recreated, change the name there.
- **Names on the shared network:** every stack's backend and storefront join `dokploy-network` (Traefik needs that), and on it the service name `backend` belongs to *every* stack, so production and staging used to answer to each other's name. The storefront now reaches its own backend as `backend-<STACK>` (`backend-kc`, `backend-kcs`), a name only that stack has. Give a new stack its own `STACK` and keep service names out of `MEDUSA_BACKEND_URL`.
- The trigger is Dokploy's own deploy webhook, called on the server (`localhost:3000`), so its token never leaves the machine.
- The old VPS (`13.140.141.131`) no longer deploys: its workflow `deploy.yml` was deleted, and the `VPS_SSH_KEY` secret is unused (delete it in Settings > Secrets). `deploy.sh`, `ci-receive.sh` and the `docker-compose.ip.yml` / `.traefik.yml` files stay in the repo for that server only.

Staging builds from a `staging` branch. Its own database means a stack never touches the other's data. Run `sync-settings` once from the Dokploy terminal after the first deploy (the seed scripts only on an empty database).

## Staging by webhook (one-time setup, in GitHub)

1. In Dokploy open the **stack-staging** stack, tab **Deployments**: copy the **Webhook URL** (it ends in a secret token; treat it like a password and never commit it).
2. In GitHub open the repository, **Settings, Webhooks, Add webhook**. Payload URL: that URL. Content type: `application/json`. Leave the secret empty (the URL is the secret). Events: **Just the push event**. Active. Add webhook.
3. GitHub sends a ping at once (a green tick under **Recent Deliveries**); Dokploy ignores it. To test for real, open the latest push delivery and press **Redeliver**: Dokploy starts a build of `staging` (watch the stack's Deployments tab).
4. Dokploy builds only when the pushed branch is the stack's branch (`staging`) and **Autodeploy** is on (it is). A push to another branch is ignored, so one webhook is enough.
- **Do not add a webhook for the production stack.** Production deploys only through the gated workflow above.
- A missed delivery stays missed (no automatic retry): open the delivery in GitHub and press Redeliver, or press Deploy in Dokploy.
- The webhook goes to `http://<server>:3000` (the Dokploy panel, plain HTTP). Later hardening: put the panel behind HTTPS, or limit port 3000 to GitHub's webhook addresses.
- After changing `dokploy-deploy.sh`, install it again on the server (see above); until then the workflow still works: it stops waiting after 2 minutes.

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
5. **compose adapt করা** (`docker-compose.dokploy.yml` — বানানো আছে): `caddy` বাদ, 80/443 host binding বাদ, Postgres/Redis ভেতরে, দুই ডোমেইন Traefik label/Dokploy domain দিয়ে রুট করা।
6. **env vars** Dokploy UI-তে (`.env`-এর জিনিসগুলো)। **DB backup** Dokploy শিডিউলারে S3/R2-তে (অফ-সাইট)।
7. প্রথম deploy-এ migration backend start-এ চলে (CMD-তে আছে)। তারপর একবার **seed/import** (`setup-store`, `import-shopify`) Dokploy terminal থেকে।
8. **অফ-বক্স uptime pinger** (`deploy/healthcheck.sh`) চালু রাখা — Dokploy dashboard পুরো VPS ডাউন হলে জানাতে পারে না।

## storefront build (সমাধান হয়ে গেছে)

আগে storefront-এর `next build`-এ backend চালু থাকা লাগত। এখন build live backend ছাড়াই চলে (`generateStaticParams` ও sitemap ডাউন API সহ্য করে), তাই Dokploy-র এক ধাপের `docker compose up --build` কাজ করে — `network: host`, `extra_hosts` বা phased bring-up লাগে না।

## খেয়াল রাখার বিষয়

- **ফ্রেশ/আলাদা VPS** বলেই পুরোনো shared box-এর Traefik-এর সাথে 80/443 নিয়ে লড়াই হবে না — Dokploy পুরো বক্সের মালিক।
- ব্যাকআপ সবসময় **সার্ভারের বাইরে** (S3/R2)।
- uptime pinger VPS-এর বাইরে একটা মেশিনে।

## পরের ধাপ (যখন শুরু করব)

1. দুটো ডোমেইন ঠিক করা (shop + api)।
2. (A) না (B) — build decouple করব, নাকি phased রাখব — ঠিক করা।
3. এরপর `docker-compose.dokploy.yml` বানানো (Caddy বাদ, Traefik routing সহ)। এখনকার ফাইলগুলো ঠিক রেখে, যাতে বর্তমান IP সেটআপও চলতে থাকে।
