#!/usr/bin/env bash
# A throwaway shop for CI: Postgres + Redis (docker-compose.dev.yml), the store set up, the 22-product sample, an admin login for
# the tests and the storefront's publishable key. Used by .github/workflows/e2e.yml and `bash ci-local.sh money`.
# It writes into the dev database, so on a laptop with real dev data use `bash e2e/run.sh` instead.
# A script of its own on purpose: it must stop at the first failing command (`set -e` does not work inside ci-local.sh's job()).
set -euo pipefail
cd "$(dirname "$0")/../.."
y() { node .yarn/releases/yarn-4.12.0.cjs "$@"; }
pg() { docker compose -f docker-compose.dev.yml exec -T postgres "$@"; }

docker compose -f docker-compose.dev.yml up -d
# -h 127.0.0.1: while a new database is being initialised Postgres already answers on its socket, but not yet over TCP
for _ in $(seq 1 30); do pg pg_isready -h 127.0.0.1 -U postgres >/dev/null 2>&1 && break; sleep 2; done
pg pg_isready -h 127.0.0.1 -U postgres

cd backend
[ -f .env ] || sed 's/^# REDIS_URL=/REDIS_URL=/' .env.template > .env
y install --immutable
npx medusa db:migrate --execute-safe-links --execute-safe-search
log=$(y setup-store 2>&1) || { echo "$log"; exit 1; }
echo "$log"
pk=$(echo "$log" | grep -oE 'pk_[a-f0-9]+' | tail -1) || { echo "setup-store printed no publishable key"; exit 1; }
y import-sample
y sync-settings
bash ../e2e/scripts/create-admin.sh
# without an admin login Playwright drops the admin project and the run still looks green
grep -q '^E2E_ADMIN_PASSWORD=.' ../e2e/.env

cd ../storefront
[ -f .env.local ] || cp .env.template .env.local
sed "s|^NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY=.*|NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY=$pk|" .env.local > .env.local.new
mv .env.local.new .env.local
grep -q '^NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY=pk_' .env.local
y install --immutable
