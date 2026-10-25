#!/usr/bin/env bash
# One-time local setup on your Mac/Linux machine.
#   Needs: Node.js 20+ and Docker Desktop (for Postgres + Redis).
#   Run from the project folder:   bash dev-setup.sh
#   Start over with an empty database:  bash dev-setup.sh --reset
set -euo pipefail
cd "$(dirname "$0")"
ROOT=$(pwd)
y() { node .yarn/releases/yarn-4.12.0.cjs "$@"; }   # bundled Yarn 4, no global install needed

echo "==> Checking tools"
command -v node >/dev/null || { echo "Install Node.js 22.22.0 or newer: https://nodejs.org"; exit 1; }
node -e 'const [major, minor] = process.versions.node.split(".").map(Number); if (major < 22 || (major === 22 && minor < 22)) process.exit(1)' || { echo "Need Node.js 22.22.0 or newer"; exit 1; }
command -v docker >/dev/null || { echo "Install Docker Desktop: https://www.docker.com/products/docker-desktop/ (then open it and run this again)"; exit 1; }
docker info >/dev/null 2>&1 || { echo "Docker is installed but not running. Open Docker Desktop and run this again."; exit 1; }

if [ "${1:-}" = "--reset" ]; then
  echo "==> Deleting the local database (--reset)"
  docker compose -f docker-compose.dev.yml down -v
fi

echo "==> Starting Postgres + Redis (docker-compose.dev.yml)"
docker compose -f docker-compose.dev.yml up -d
for i in $(seq 1 30); do
  docker compose -f docker-compose.dev.yml exec -T postgres pg_isready -U postgres >/dev/null 2>&1 && break
  sleep 2
done

echo "==> Backend: installing packages (first time takes a few minutes)"
cd "$ROOT/backend"
[ -f .env ] || { cp .env.template .env; node -e "const f='.env',fs=require('fs');fs.writeFileSync(f,fs.readFileSync(f,'utf8').replace('# REDIS_URL=','REDIS_URL='))"; }
y install

echo "==> Backend: creating database tables"
npx medusa db:migrate --execute-safe-links --execute-safe-search

echo "==> Backend: setting up the KeenCares store"
SETUP_LOG=$(y setup-store 2>&1 | tee /dev/stderr)
PK=$(printf '%s' "$SETUP_LOG" | grep -o 'pk_[a-f0-9]*' | tail -1)

echo "==> Backend: importing products from keencares.com"
if ! y import-shopify; then
  echo "Live import failed (no internet?). Importing the bundled 22-product sample instead."
  y import-sample
fi

echo "==> Backend: applying delivery / free-delivery / payment settings"
y sync-settings || true

echo "==> Backend: admin login"
read -r -p "Admin email [admin@keencares.com]: " AEMAIL || true
AEMAIL=${AEMAIL:-admin@keencares.com}
read -r -s -p "Admin password [keencares123]: " APASS || true; echo
APASS=${APASS:-keencares123}
npx medusa user -e "$AEMAIL" -p "$APASS" || echo "(admin user may already exist)"

echo "==> Storefront: installing packages"
cd "$ROOT/storefront"
rm -rf .next   # clear build cache from older Next.js versions
if [ ! -f .env.local ]; then
  cp .env.template .env.local
fi
node -e "const fs=require('fs'),f='.env.local';fs.writeFileSync(f,fs.readFileSync(f,'utf8').replace(/^NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY=.*$/m,'NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY=$PK'))"
y install

echo
echo "All set. Start the shop with:   bash dev.sh"
echo "  Shop:   http://localhost:8000"
echo "  Admin:  http://localhost:9000/app   ($AEMAIL)"
