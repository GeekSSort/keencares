#!/usr/bin/env bash
# Run this after changing the Medusa version (see docs/UPGRADING.md). It checks the places an upgrade can
# break without anyone noticing: the pinned versions, the types, the money formulas, and - against a running
# local shop - the till's money flows and the admin menu. Nothing here touches the live server.
#
#   bash upgrade-check.sh
set -uo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
fail=0
step() { printf '\n== %s\n' "$1"; }
bad() { echo "FAILED: $1"; fail=1; }

step "1/5 Medusa packages are pinned to one exact version"
node -e '
const p = require(process.argv[1]); const all = { ...p.dependencies, ...p.devDependencies }
const m = Object.entries(all).filter(([k]) => k.startsWith("@medusajs/") && !["@medusajs/ui", "@medusajs/icons", "@medusajs/ui-preset"].includes(k))
const versions = [...new Set(m.map(([, v]) => v))]
console.log(m.map(([k, v]) => `  ${k} ${v}`).join("\n"))
if (versions.length !== 1 || /[\^~*x]/.test(versions[0])) { console.log("They must all be the same exact version (no ^ or ~)."); process.exit(1) }
' "$ROOT/backend/package.json" || bad "versions"

step "2/5 Backend types (TS1479 / TS1470 in src/admin are expected and ignored)"
errors="$(cd "$ROOT/backend" && npx tsc --noEmit 2>&1 | grep "error TS" | grep -vE "TS1479|TS1470")"
[ -z "$errors" ] && echo "  clean" || { echo "$errors" | head -30; bad "backend types"; }

step "3/5 Money formulas (unit tests)"
(cd "$ROOT/backend" && node .yarn/releases/yarn-4.12.0.cjs test:unit 2>&1 | grep -E "Tests:|✕|●" ) || true
(cd "$ROOT/backend" && node .yarn/releases/yarn-4.12.0.cjs test:unit >/dev/null 2>&1) || bad "unit tests"

step "4/5 Storefront types"
(cd "$ROOT/storefront" && npx tsc --noEmit) && echo "  clean" || bad "storefront types"

step "5/5 The till's money flows and the admin menu, against the local shop"
if curl -fs -m 3 http://localhost:9000/health >/dev/null 2>&1; then
  (cd "$ROOT/e2e" && npx playwright test --project=admin --grep @upgrade --retries=0 --reporter=list) || bad "upgrade tests"
else
  echo "  The local backend is not running on :9000. Start it (bash dev.sh, after the migrations) and run this again."
  fail=1
fi

echo
[ "$fail" = 0 ] && echo "All upgrade checks passed. Now open the admin once and look at the menu and the till." || echo "Some checks failed. Do not deploy this upgrade until they pass."
exit "$fail"
