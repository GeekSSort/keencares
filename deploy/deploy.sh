#!/usr/bin/env bash
# Build & (re)start the whole shop. Safe to run again after every `git pull`.
#   First run:  ADMIN_EMAIL=you@example.com ADMIN_PASSWORD='StrongPass123' bash deploy/deploy.sh
#   Updates:    bash deploy/deploy.sh
set -euo pipefail
cd "$(dirname "$0")/.."

if [ ! -f .env ]; then
  cp .env.example .env
  for k in POSTGRES_PASSWORD JWT_SECRET COOKIE_SECRET REVALIDATE_SECRET; do
    sed -i "s|^$k=.*|$k=$(openssl rand -hex 32)|" .env
  done
  echo "Created .env with random secrets. Set SHOP_DOMAIN and API_DOMAIN in .env, then run this again."
  exit 1
fi
set -a; source .env; set +a

# PROXY_SERVICE= (empty) in .env skips Caddy, for a server that runs the shop on an IP and port (docker-compose.ip.yml)
PROXY_SERVICE=${PROXY_SERVICE-caddy}
echo "==> Building and starting database, redis, backend${PROXY_SERVICE:+, $PROXY_SERVICE}"
docker compose up -d --build postgres redis backend $PROXY_SERVICE

echo "==> Waiting for the Medusa backend to be healthy"
for i in $(seq 1 90); do
  curl -fs http://127.0.0.1:9000/health >/dev/null 2>&1 && break
  sleep 2
  [ "$i" = 90 ] && { echo "Backend did not start. Check: docker compose logs backend"; exit 1; }
done

psql_q() { docker compose exec -T postgres psql -U medusa -d medusa -tAc "$1"; }

if [ "$(psql_q 'select count(*) from region')" = "0" ]; then
  echo "==> Empty database: setting up KeenCares store (BDT, Bangladesh, delivery, COD, categories)"
  docker compose exec -T backend npx medusa exec ./src/scripts/setup-store.js
  echo "==> Importing products from ${SHOPIFY_URL:-https://keencares.com}"
  docker compose exec -T -e SHOPIFY_URL="${SHOPIFY_URL:-https://keencares.com}" backend npx medusa exec ./src/scripts/import-shopify.js
fi

echo "==> Applying payment methods and free-delivery settings from .env"
docker compose exec -T backend npx medusa exec ./src/scripts/sync-settings.js || true

# One-time data that is part of the shop (the articles, the product page sections). Each step records that it ran, so it runs once per
# database and never overwrites what the owner has changed; a failure here must not stop the shop from deploying.
echo "==> One-time data: blog articles and product page sections"
docker compose exec -T backend npx medusa exec ./src/scripts/seed-blog.js || true
docker compose exec -T backend npx medusa exec ./src/scripts/seed-winter.js || true
docker compose exec -T backend npx medusa exec ./src/scripts/seed-posters.js || true
docker compose exec -T backend npx medusa exec ./src/scripts/seed-banner-slots.js || true
docker compose exec -T backend npx medusa exec ./src/scripts/seed-hero-pictures.js || true
docker compose exec -T -e APPLY=1 -e ONCE=descriptions-2026-11 backend npx medusa exec ./src/scripts/tidy-descriptions.js || true

if [ -n "${ADMIN_EMAIL:-}" ] && [ -n "${ADMIN_PASSWORD:-}" ]; then
  # `medusa user` can only ADD a login. Run against an e-mail that already exists it fails and
  # changes nothing, so never print "created" unless it really was. A staff account problem must
  # not stop the shop from deploying either, so nothing here exits non-zero.
  echo "==> Admin user $ADMIN_EMAIL"
  if user_out=$(docker compose exec -T backend npx medusa user -e "$ADMIN_EMAIL" -p "$ADMIN_PASSWORD" 2>&1); then
    echo "    created — sign in to the admin with that password"
  else
    echo "    NOT created, and any existing password was NOT changed"
    echo "    (medusa user can only add a login; it cannot change one that is already there)"
    echo "    To set a new password instead, run on the server:"
    echo "      docker compose exec -e ADMIN_EMAIL=$ADMIN_EMAIL -e NEW_PASSWORD='<at least 8 characters>' \\"
    echo "        backend npx medusa exec ./src/scripts/reset-password.js"
    printf '%s\n' "$user_out" | tail -3 | sed 's/^/    /'
  fi
fi

if [ -z "${MEDUSA_PUBLISHABLE_KEY:-}" ]; then
  PK=$(psql_q "select token from api_key where type='publishable' and revoked_at is null order by created_at limit 1")
  sed -i "s|^MEDUSA_PUBLISHABLE_KEY=.*|MEDUSA_PUBLISHABLE_KEY=$PK|" .env
  export MEDUSA_PUBLISHABLE_KEY=$PK
  echo "==> Saved publishable key to .env"
fi

echo "==> Building and starting the Next.js storefront"
docker compose build storefront
docker compose up -d storefront

echo "==> Waiting for the storefront to answer"
for i in $(seq 1 45); do
  docker compose exec -T storefront node -e "fetch('http://127.0.0.1:8000/',{redirect:'manual'}).then(r=>process.exit(r.status<500?0:1)).catch(()=>process.exit(1))" </dev/null >/dev/null 2>&1 && break
  sleep 2
  [ "$i" = 45 ] && { echo "Storefront did not start. Check: docker compose logs storefront"; exit 1; }
done
# the docs site is optional: it exists only once someone has chosen a password for it
if [ -n "${DOCS_PASSWORD:-}" ]; then
  echo "==> Building and starting the docs site"
  docker compose up -d --build docs || echo "The docs site did not start (the shop is unaffected). Check: docker compose logs docs"
fi
# only this project's leftover images: the server may be shared with other apps
docker image prune -f --filter "label=com.docker.compose.project=${COMPOSE_PROJECT_NAME:-$(basename "$PWD" | tr '[:upper:]' '[:lower:]')}" >/dev/null

echo
echo "Shop:   ${SHOP_URL:-https://$SHOP_DOMAIN}"
echo "Admin:  ${API_URL:-https://$API_DOMAIN}/app"
[ -n "${DOCS_PASSWORD:-}" ] && echo "Docs:   ${DOCS_URL:-https://${DOCS_DOMAIN:-set DOCS_DOMAIN}}  (login: ${DOCS_USER:-keencares})" || true
