# Putting KeenCares on real domain names

KeenCares runs on a shared Contabo VPS behind a shared **Traefik**. `docker-compose.traefik.yml` adds Traefik routing and HTTPS to the normal `docker-compose.yml`; the containers and data stay exactly the same. The old `IP:port` addresses keep working beside the domains.

| Name | What |
|---|---|
| `SHOP_DOMAIN` (`new.keencares.com`, later `keencares.com`) | the shop |
| `API_DOMAIN` (`api.keencares.com`) | the API, the admin at `/app`, Swagger at `/docs` (the bare address shows Swagger) |
| `ADMIN_DOMAIN` (`admin.keencares.com`) | a shortcut: opens the admin login on `API_DOMAIN` |
| `DOCS_DOMAIN` (`docs.keencares.com`) | the manual (needs `DOCS_PASSWORD`) |

## 1. DNS (Hostinger)
One A record each for `new`, `admin`, `api` and `docs`, all pointing to the server IP. Do **not** touch `@`, `www` or the MX records while Shopify is still the live store.

## 2. Switch the server to the domains
Run on your Mac (it makes a backup of `.env` first and prints what it set):

```bash
ssh root@13.140.141.131 'cd /opt/apps/keencares && cp .env ".env.bak-$(date +%F-%H%M)" && set_kv() { grep -q "^$1=" .env && sed -i "s|^$1=.*|$1=$2|" .env || echo "$1=$2" >> .env; }; set_kv COMPOSE_FILE docker-compose.yml:docker-compose.traefik.yml; set_kv PROXY_SERVICE ""; set_kv SHOP_DOMAIN new.keencares.com; set_kv API_DOMAIN api.keencares.com; set_kv ADMIN_DOMAIN admin.keencares.com; set_kv DOCS_DOMAIN docs.keencares.com; grep -E "^(COMPOSE_FILE|PROXY_SERVICE|SHOP_DOMAIN|API_DOMAIN|ADMIN_DOMAIN|DOCS_DOMAIN)=" .env'
```

Then run the **Deploy** workflow (GitHub, Actions, Deploy, Run workflow). It rebuilds the shop with the new addresses (10 to 20 minutes). Traefik asks Let's Encrypt for the certificates by itself; give it a minute after the containers are up.

## 3. Check
`https://new.keencares.com`, `https://api.keencares.com` (Swagger), `https://api.keencares.com/app/login`, `https://admin.keencares.com` (lands on the login), `https://docs.keencares.com`.

## 4. The day the shop moves to keencares.com
1. In `.env`: `SHOP_DOMAIN=keencares.com` and `SHOP_WWW_DOMAIN=www.keencares.com`; run the Deploy workflow (the shop is rebuilt for the new address).
2. In Hostinger: change the `@` A record to the server IP and the `www` record to point to `keencares.com` (a CNAME) or to the server IP. Shopify stays untouched until a real order has worked.
3. In bKash, SSLCommerz and Steadfast, set the return and webhook addresses to `https://api.keencares.com/...`.

## Go back
Put the old `COMPOSE_FILE` line back (`docker-compose.yml:docker-compose.ip.yml`), run Deploy: the IP addresses work as before. The `.env.bak-...` file next to `.env` is the copy from step 2.
