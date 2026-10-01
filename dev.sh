#!/usr/bin/env bash
# Starts backend (http://localhost:9000, admin at /app) and storefront (http://localhost:8000).
# Also installs new packages and applies database updates, so it's safe after every code update.
# Stop both with Ctrl+C.
cd "$(dirname "$0")"
y() { node .yarn/releases/yarn-4.12.0.cjs "$@"; }
docker compose -f docker-compose.dev.yml up -d >/dev/null
echo "Checking packages and database..."
(cd backend && y install >/dev/null && npx medusa db:migrate --execute-safe-links --execute-safe-search >/dev/null) || { echo "Backend update failed"; exit 1; }
(cd storefront && y install >/dev/null) || { echo "Storefront install failed"; exit 1; }
trap 'kill 0' EXIT INT TERM
(cd backend && y dev) &
echo "Waiting for the backend..."
until curl -fs http://localhost:9000/health >/dev/null 2>&1; do sleep 2; done
(cd storefront && y dev) &
echo
echo "Shop:  http://localhost:8000     Admin: http://localhost:9000/app   Blog: Admin > Blog"
wait
