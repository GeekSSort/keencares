#!/usr/bin/env bash
# Creates a dedicated admin user for the E2E admin tests in the LOCAL database and stores its
# login in e2e/.env (git-ignored). Safe to re-run: an existing login in .env is kept.
set -euo pipefail
cd "$(dirname "$0")/.."
ENVFILE=.env
touch "$ENVFILE"
if grep -q '^E2E_ADMIN_PASSWORD=.\+' "$ENVFILE"; then
  echo "e2e/.env already has an admin login - nothing to do."
  exit 0
fi
EMAIL="e2e-admin@keencares.test"
PASS="$(node -e 'console.log(require("crypto").randomBytes(18).toString("base64url"))')"
(cd ../backend && npx medusa user -e "$EMAIL" -p "$PASS" >/dev/null)
grep -v '^E2E_ADMIN_' "$ENVFILE" > "$ENVFILE.tmp" || true
{ cat "$ENVFILE.tmp"; echo "E2E_ADMIN_EMAIL=$EMAIL"; echo "E2E_ADMIN_PASSWORD=$PASS"; } > "$ENVFILE"
rm -f "$ENVFILE.tmp"
echo "Created admin $EMAIL - login saved to e2e/.env"
