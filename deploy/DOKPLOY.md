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
| `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` | a fixed random value, set once, never changed | a different fixed random value |

### The server action key (so a page opened before a deploy keeps working)

Every button that talks to the shop's server (Add to bag, the checkout steps) has an id that Next works out from this key. Without it, each build makes a new random key, so after every deploy a page that was already open, or Cloudflare's copy of a page from a few minutes before, shows "Something went wrong" on its first tap. With one fixed key per stack the ids stay the same from deploy to deploy.

Do this once for **each** stack (production and staging), each with its **own** value:

1. Make a key on your own computer (or in the Dokploy server's terminal): `openssl rand -base64 32`. It prints one line of 44 characters ending in `=`. Copy it.
2. Dokploy > the project > the stack (`production`, then `staging`) > **Environment**. Add a line `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY=<the line you copied>` and press **Save**.
3. Deploy that stack once (a push, the Run workflow button, or Dokploy's Deploy button). The build log no longer says `WARNING: NEXT_SERVER_ACTIONS_ENCRYPTION_KEY is not set`. Pages opened before **this** first deploy still have the old random ids; from the next deploy on, they carry over.

Rules: it is a secret (anyone with it could read the values Next encrypts into a page), so it lives only in Dokploy's environment, never in the repository, a chat or an issue (the repository is public). Never change it on a whim: a new value works like having none for one deploy. If it leaks, make a new one the same way and deploy. A value that is not base64 of 16, 24 or 32 bytes stops the build with a message saying so (`next.config.js`). Laptops and CI build without it.

## Visitor statistics (Umami)

Who is on the shop now, which pages they look at, and how many reach the bag, the checkout and an order. It runs on the same server, sets no cookies, and is off until you switch it on. For each stack that should have it:

1. **DNS** (Cloudflare): add an `A` record for `stats` (for example `stats.keencares.com`) with the server's address, like the other records.
2. **Dokploy > the stack > Environment**, add and Save:
   - `COMPOSE_PROFILES=stats` (where `docs` is already there: `docs,stats`)
   - `STATS_DOMAIN=stats.keencares.com`
   - `UMAMI_SECRET=<a random value, from: openssl rand -base64 32>`
3. Deploy the stack, open `https://stats.keencares.com`, sign in as `admin` / `umami` and **change that password at once** (Profile > Change password): anyone who finds the address can try it.
4. In Umami: **Websites > Add website**, name it, give the shop's address. Open it and copy the **Website ID**.
5. Add `UMAMI_WEBSITE_ID=<the ID>` to the same Environment, Save, deploy again.

Where to look: **Realtime** (who is on the shop now), the website's overview (visitors and pages), and **Reports > Funnel** for how far people get. Make two funnels once: `view-product`, `checkout`, `order`; and `add-to-bag`, `checkout`, `order`. One four-step funnel would miss people: "Buy now" on a phone and the ad pages go to the checkout without the bag, and "+ Add" on a product card fills the bag without a product page.

Order ids and everything in an address except where the visitor came from (`utm_*`, `fbclid`, `gclid`) are removed before Umami sees it. Its database is its own and is not part of the shop's backups.

## Search with Elasticsearch (optional)

It lets the shop's search find a product when a word is misspelt. It takes about 1.2 GB of the server's memory, so look at **Dokploy > the stack > Monitoring** (and `free -h` on the server) first. In **Dokploy > the stack > Environment** add and Save, then deploy:

- `COMPOSE_PROFILES=search` (with the others: `docs,stats,search`)
- `ELASTICSEARCH_URL=http://search-es:9200`

The index builds itself within a few minutes of the start (`[search] index rebuilt` in the backend log) and again after a product changes. To switch it off, remove both lines and deploy: the shop goes back to searching the database. Elasticsearch has no address on the internet and no login, so never give it a port or a domain.

## Off-site backup to Cloudflare R2 (every night)

`deploy/r2-backup.sh`, installed on the server as `/usr/local/bin/keencares-r2-backup`, runs at 03:30 Dhaka from `/etc/cron.d/keencares-r2-backup`. It sends the production database (every night) and the uploaded pictures (the `uploads` volume, when they changed or a week has passed) to the private R2 bucket **keencares-backups**. On the 1st of a Dhaka month it also sends a copy under `monthly/`. The bucket deletes old copies itself (its lifecycle rules: `daily/` after 30 days, `monthly/` after 365). A failure messages the owner on Telegram (the bot settings are read from the backend container); the log is `/var/log/keencares-r2-backup.log`.

Set up once, as root on the server:
1. Cloudflare > R2 > **Manage API tokens** > Create: permission **Object Read & Write**, applied to **keencares-backups** only. Copy the Access Key ID and Secret Access Key.
2. `bash deploy/r2-backup.sh install` (from a checkout of the repository), then fill in `/etc/keencares/r2.env` (root only): `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`. Never put the key in the repository or in chat.
3. `keencares-r2-backup check`, then `keencares-r2-backup` once by hand, then `keencares-r2-backup list`.

Restore: `keencares-r2-backup fetch daily/db/keencares-<time>.sql.gz /root/r.sql.gz`, then `bash deploy/restore-dokploy.sh production /root/r.sql.gz --yes` (it saves the current database first). Pictures: fetch the `.tgz` and unpack it into the volume (`docker volume inspect` gives its folder). Tested by `deploy/tests/r2-backup.sh` against a fake bucket.

## Cloudflare Tunnel (every keencares address, 20 Dec 2026)

Visitors reach the server through a Cloudflare Tunnel (`cloudflared`, a systemd service on the server, `Restart=always`), not through the server's address. The tunnel is named `keencares`; its config is `/etc/cloudflared/config.yml` (copy in `deploy/cloudflared/config.yml`) and its key `/etc/cloudflared/<id>.json` (root only, never in the repository). Every keencares address is a DNS record of type "Tunnel" in Cloudflare: the shop, `www`, `api`, `admin`, `stats`, `docs`, the five staging addresses and `deploy`.

- **Dokploy is `https://deploy.keencares.com`**, behind Cloudflare Access (application "Dokploy (private)", policy "Owner emails": a one-time code by e-mail) and then Dokploy's own sign-in. No SSH tunnel is needed any more.
- The tunnel sends each shop address to Traefik on `https://localhost:443` with the visitor's host name, so Traefik, its routes and its Let's Encrypt certificates are unchanged; `/.well-known/acme-challenge/` goes to `:80` so renewals keep working. The shopper's IP still arrives in `CF-Connecting-IP` (checked).
- **Add an address:** a rule in the config, `cloudflared tunnel ingress validate`, `systemctl restart cloudflared`, then `cloudflared tunnel route dns --overwrite-dns keencares <host>` (the bare domain must be changed by hand in Cloudflare DNS: CNAME to `<id>.cfargotunnel.com`, Proxied).
- **Undo for one address:** delete the Traefik rule file below, then in Cloudflare DNS set the address back to an A record `169.58.227.117`, Proxied.
- **Only the tunnel gets in.** `/etc/dokploy/traefik/dynamic/keencares-tunnel-only.yml` (copy in `deploy/cloudflared/traefik-tunnel-only.yml`) answers 403 to any request for a keencares address that reached the server's own IPv4 address instead of the tunnel: the tunnel and the deploy checks come from inside the machine (`127.0.0.1`, seen by Traefik as `172.18.0.1`), outside visitors keep their real IP. It matches only `*.keencares.com`, so **sortpi.com (the other project on this server) is not affected**; ports 80 and 443 stay open for it. Traefik reloads the file by itself: **undo = delete the file** (then an address set back to a plain A record works again). Before an address is moved off the tunnel, delete the file first. Direct IPv6 (which Traefik sees as the internal `172.18.0.1`, so the rule cannot catch it) is closed in `ufw` instead: the `(v6)` rules for 80 and 443 were deleted on 22 Dec 2026, and only 22 is open over IPv6. **Do not run a plain `ufw allow 80` or `443`: it opens IPv6 again.** A site on this server that needs its own IPv6 address needs them back: `ufw allow proto tcp from ::/0 to any port 80,443`.

## Automatic deploys (promote and it updates)

The branch flow is `dev` → `staging` → `main` (see CLAUDE.md, "Git"). Nothing deploys from `dev`.

- **Staging:** a push to `staging` (a promotion from `dev`) runs `.github/workflows/deploy-dokploy.yml`.
- **Production:** a push to `main` (a promotion from `staging`) runs the same workflow and deploys production at once. CI also runs on that push but does not hold the deploy; look at it if it turns red.
- **After a good deploy the one-time data scripts and the image-cache warm-up run in the background** (`post_deploy` in `deploy/dokploy-deploy.sh`): the run ends when the shop has been checked, and their lines keep appearing in `/var/log/keencares-deploy.log` (the last one is `background steps finished`). On production the warm-up alone took about 11 minutes. `KC_POST_BACKGROUND=0` runs them in line.
- **The Run workflow button** (Actions, "Deploy (Dokploy)") deploys either stack by hand, or **rolls it back** (`action: rollback`).
- Dokploy's own **Deploy** button on a stack always works, even if GitHub is down.

What the workflow does on the server (`deploy/dokploy-deploy.sh`, fetched at the commit being deployed by `deploy/deploy-entry.sh`):
1. **Production only: back up the database** (`/var/backups/keencares/production-<time>-<sha>.sql.gz`, a backup is kept when it is one of the newest 7 or younger than 14 days: `KC_KEEP_BACKUPS`, `KC_KEEP_DAYS`). No backup, no deploy. These dumps sit on the server's own disk, so they are not a disaster backup: the off-site copy is the nightly R2 backup ("Off-site backup to Cloudflare R2" above).
2. The first time, remember the healthy running images as the **last good** ones.
3. Ask Dokploy to rebuild from the branch (the stack's own Autodeploy trigger), and wait for its verdict (up to 30 minutes, queued behind other builds if needed).
4. **Check the shop:** API health, admin login, the shop, a product page and a category page.
5. **Checks pass:** the new images become the last good ones; the run is green. **Checks fail:** it switches back to the last good images **by itself** (no rebuild, a few seconds), checks again, and the run is **red** ("ROLLED BACK" in the log). A build that fails leaves the running stack untouched.

The repository is public, so waiting for the build costs no Actions minutes. If it ever goes private again, the Free plan has only about 2,000 minutes a month for the whole organization: use `... <sha> nowait` in the workflow (it only asks Dokploy and returns) and check Dokploy's Deployments tab instead.

**Rolling back by hand** (only works once the entry script below is installed; an older script would start a deploy instead): Actions, Deploy (Dokploy), Run workflow, stack `production`, action `rollback`. Or on the server: `SSH_ORIGINAL_COMMAND="production rollback" /usr/local/bin/keencares-dokploy-deploy`. `... status` lists the last good images, the newest backups and the end of the deploy log (`/var/log/keencares-deploy.log`). A migration the new version ran stays in the database, so keep migrations additive (add, never rename or drop in the same release); if one is not, restore the backup with **`bash deploy/restore-dokploy.sh <production|staging> <backup.sql.gz> --yes`**, run by hand on the server as root (it is not one of the commands the deploy key may use). It saves the current database first (`pre-restore-<stack>-<time>.sql.gz`), stops the backend, drops and recreates the database, loads the dump (stopping at the first error) and starts the backend again; tested on the toy stack. The earlier instruction here (`gunzip | psql` into the existing database) did not work: the dump has no DROP statements, so every table "already exists" and nothing is restored.

**Installing the entry script (once, as root, on the Dokploy server).** It is the only file kept by hand; it runs the repository's script for the commit being deployed, so there is nothing to reinstall after a change:

```
curl -fsSL https://raw.githubusercontent.com/GeekSSort/keencares/<a commit that has deploy/deploy-entry.sh>/deploy/deploy-entry.sh -o /tmp/e.sh \
  && bash -n /tmp/e.sh && install -m 755 /tmp/e.sh /usr/local/bin/keencares-dokploy-deploy
```

The deploy key in `~/.ssh/authorized_keys` already points at that path: `restrict,command="/usr/local/bin/keencares-dokploy-deploy" ssh-ed25519 AAAA... keencares-github-actions`.

**Safety rules built in.** The entry script runs `rollback`, `status` and `backup` only from a script that carries the `kc-deploy-interface: 2` marker (it tries `main`, then `staging`, then `dev`), because an older script would read those words as a commit label and start a deploy. The deploy script itself accepts only a command word or a hex commit as its second word, so a typo such as `rolback` is refused instead of deploying. Tests: `bash deploy/tests/entry.sh` (no Docker, a second).

**Tests.** `bash deploy/tests/toy-stack.sh` runs the backup, last-good tagging, the checks and the rollback on a toy Docker stack with a deliberately broken release (about 30 s, needs Docker; CI runs it when something under `deploy/` changes). A rollback cannot be tried on the real server, so keep that test green.

- The workflow's one secret is `DOKPLOY_SSH_KEY`. Its public half is in the server's `~/.ssh/authorized_keys` as `restrict,command="/usr/local/bin/keencares-dokploy-deploy" ssh-ed25519 AAAA... keencares-github-actions`: that key can run the script and nothing else.  The script itself is never reinstalled: the entry script fetches it from the repository for each deploy.
- Each Dokploy stack must have **Autodeploy on** and its branch set (production `main`, staging `staging`): Dokploy refuses the trigger otherwise. The script finds the stacks by Dokploy's app names (`production`, `staging` at the top of the script); if a stack is recreated, change the name there.
- **Names on the shared network:** every stack's backend and storefront join `dokploy-network` (Traefik needs that), and on it the service name `backend` belongs to *every* stack, so production and staging used to answer to each other's name. The storefront now reaches its own backend as `backend-<STACK>` (`backend-kc`, `backend-kcs`), a name only that stack has. Give a new stack its own `STACK` and keep service names out of `MEDUSA_BACKEND_URL`.
- The trigger is Dokploy's own deploy webhook, called on the server (`localhost:3000`), so its token never leaves the machine.
- The old VPS (`13.140.141.131`) no longer deploys: its workflow `deploy.yml` was deleted, and the `VPS_SSH_KEY` secret is unused (delete it in Settings > Secrets). `deploy.sh`, `ci-receive.sh` and the `docker-compose.ip.yml` / `.traefik.yml` files stay in the repo for that server only.

Staging builds from a `staging` branch. Its own database means a stack never touches the other's data. Run `sync-settings` once from the Dokploy terminal after the first deploy (the seed scripts only on an empty database).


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
   - **দ্বিতীয় Redis (`cache-redis`)**: ক্যাটালগ পড়ার cache-এর জন্য আলাদা container (`allkeys-lru`, 256 MB, ডিস্ক নেই), backend-এ `CACHE_REDIS_URL=redis://cache-redis:6379`। মূল `redis` (event bus, workflow, job queue) `noeviction` থাকে বলে cache সেখানে রাখা যায় না। এটা বন্ধ বা ফাঁকা থাকলে দোকান উত্তর নিজেই বানায় (একটু ধীর, কখনও ভুল না)। প্রথম deploy-এ নতুন container নিজে চালু হয়; কিছু করার নেই।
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
