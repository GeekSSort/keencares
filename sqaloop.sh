#!/usr/bin/env bash
# SQA loop: run after every new feature, before anything goes to main. Stages go from cheap to expensive and the run
# stops at the first failure, so you fix that one thing and resume from the stage that failed.
#
#   1 build       types, lint and a production build of backend, storefront and app
#   2 smoke       the @smoke e2e tests: is the shop alive at all (fail fast, ~1 min)
#   3 unit        backend unit tests and the storefront *.check.mts rule checks
#   4 functional  API, checkout, orders, account, sign-in, storefront and admin flows
#   5 quality     accessibility, SEO, visual snapshots and the phone layout
#   6 e2e         the whole Playwright suite: the final gate
#
# Usage:  bash sqaloop.sh                  all stages
#         bash sqaloop.sh --from smoke     resume at a stage (number or name) after a fix
#         bash sqaloop.sh --only unit      one stage
#         bash sqaloop.sh --fix-stock      raise the local dev stock for the run and put it back afterwards
#         bash sqaloop.sh --restore-stock  put the stock back (if a run was interrupted)
#         SQA_NO_NEXT_BUILD=1 bash sqaloop.sh   skip "next build" (it is the slow part of stage 1)
#
# Needs Docker running (database, Redis). The e2e stages start the local stack with mock gateways (SMS and couriers
# never reach real numbers, see e2e/run.sh). Exit 0 only when every stage passed: that is the "safe for main" signal.
set -uo pipefail
cd "$(dirname "$0")"
ROOT="$PWD"
Y="node .yarn/releases/yarn-4.12.0.cjs"
STAGES=(build smoke unit functional quality e2e)
FROM=1; ONLY=""; FIX_STOCK=0; RESTORE_ONLY=0
LOG="$ROOT/e2e/.stack/sqaloop"; mkdir -p "$LOG"

while [ $# -gt 0 ]; do
  case "$1" in
    --from) FROM="$2"; shift ;;
    --only) ONLY="$2"; shift ;;
    --fix-stock) FIX_STOCK=1 ;;
    --restore-stock) RESTORE_ONLY=1 ;;
    -h|--help) sed -n 2,22p "$0"; exit 0 ;;
    *) echo "unknown option $1 (see --help)"; exit 2 ;;
  esac; shift
done

idx() { # stage name or number -> number
  case "$1" in [1-6]) echo "$1"; return ;; esac
  for i in "${!STAGES[@]}"; do [ "${STAGES[$i]}" = "$1" ] && { echo $((i + 1)); return; }; done
  echo "no such stage: $1" >&2; exit 2
}
FROM=$(idx "$FROM"); [ -n "$ONLY" ] && ONLY=$(idx "$ONLY")

# ---------- local dev stock (the checkout tests need a product with more than 2 in stock) ----------
dbname() { grep -E '^DATABASE_URL' backend/.env | sed -E 's#.*/([^/?]+)(\?.*)?$#\1#'; }
psql_dev() { docker compose -f docker-compose.dev.yml exec -T postgres psql -U postgres -d "$(dbname)" -tAq "$@"; }
# Medusa reads the BigNumber column raw_stocked_quantity, so stocked_quantity alone changes nothing (see CLAUDE.md, "raw_")
raise_stock() {
  psql_dev -c "create table if not exists kc_e2e_stock_backup as select id, stocked_quantity from inventory_level;" >/dev/null
  psql_dev -c "update inventory_level set stocked_quantity=20, raw_stocked_quantity='{\"value\": \"20\", \"precision\": 20}'::jsonb where deleted_at is null and stocked_quantity<=2;" >/dev/null
}
restore_stock() {
  psql_dev -c "update inventory_level l set stocked_quantity=b.stocked_quantity, raw_stocked_quantity=jsonb_build_object('value', b.stocked_quantity::text, 'precision', 20) from kc_e2e_stock_backup b where l.id=b.id;" >/dev/null \
    && psql_dev -c "drop table kc_e2e_stock_backup;" >/dev/null && echo "dev stock put back"
}
[ "$RESTORE_ONLY" = 1 ] && { restore_stock; exit $?; }

# ---------- the local stack for the e2e stages ----------
STACK_UP=0
stack_up() {
  [ "$STACK_UP" = 1 ] && return 0
  [ "$FIX_STOCK" = 1 ] && { raise_stock; trap 'stack_down; restore_stock' EXIT; }
  [ "$FIX_STOCK" = 0 ] && trap 'stack_down' EXIT
  echo "starting the local stack (log: e2e/.stack/dev.log)..."
  bash e2e/run.sh up >"$LOG/up.log" 2>&1 || { echo "stack did not start, see $LOG/up.log"; return 1; }
  STACK_UP=1
  # the order and SMS tests only run when the suite is told the stack uses the mock gateways, which run.sh up guarantees
  export E2E_MOCKS=1
  buyable_product || return 1
}
stack_down() { [ "$STACK_UP" = 1 ] && bash e2e/run.sh down >/dev/null 2>&1; STACK_UP=0; }
buyable_product() { # the same rule as e2e/utils/store-api.ts
  local pk; pk=$(grep -E '^NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY' storefront/.env.local | cut -d= -f2-)
  curl -s -m 30 "http://localhost:9000/store/products?limit=40&fields=handle,*variants,%2Bvariants.inventory_quantity" -H "x-publishable-api-key: $pk" |
    node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const p=(JSON.parse(s).products||[]).filter(p=>p.variants?.length===1&&(!p.variants[0].manage_inventory||p.variants[0].allow_backorder||(p.variants[0].inventory_quantity??0)>2)&&!p.metadata?.kc_restricted);process.exit(p.length?0:1)})' \
    || { echo "no in-stock single-variant product in the local shop: the checkout tests cannot run. Re-run with --fix-stock."; return 1; }
}
pw() { stack_up && ( cd e2e && npx playwright test "$@" ); }

# ---------- the stages ----------
s_build() {
  ( cd backend
    # src/admin is vite-built ESM: TS1479/TS1470 there are expected (see CLAUDE.md)
    if npx tsc --noEmit | grep "error TS" | grep -vE "TS1479|TS1470"; then exit 1; fi
    $Y lint ) || return 1
  ( cd storefront && npx tsc --noEmit && npx eslint src --quiet ) || return 1
  [ -z "${SQA_NO_NEXT_BUILD:-}" ] && { ( cd storefront && npx next build >"$LOG/next-build.log" 2>&1 ) || { tail -25 "$LOG/next-build.log"; return 1; }; }
  ( cd app && npx tsc --noEmit ) || return 1
  for f in deploy/*.sh dev.sh dev-setup.sh sqaloop.sh; do bash -n "$f" || return 1; done
}
s_smoke() { pw --grep @smoke; }
s_unit() {
  ( cd backend && $Y test:unit ) || return 1
  ( cd storefront && for f in $(find src -name '*.check.mts'); do node --experimental-strip-types "$f" >/dev/null 2>&1 || { echo "rule check failed: $f"; exit 1; }; done )
}
s_functional() { pw tests/api tests/auth tests/account tests/checkout tests/orders tests/storefront tests/admin; }
s_quality() { pw tests/a11y tests/seo tests/visual tests/mobile; }
s_e2e() { pw; }

# ---------- run ----------
RESULTS=(); T0=$SECONDS
for n in 1 2 3 4 5 6; do
  [ -n "$ONLY" ] && [ "$n" != "$ONLY" ] && continue
  [ "$n" -lt "$FROM" ] && continue
  name="${STAGES[$((n - 1))]}"; echo; echo "=== stage $n: $name ==="; t=$SECONDS
  if "s_$name"; then RESULTS+=("PASS  $n $name ($((SECONDS - t))s)")
  else
    RESULTS+=("FAIL  $n $name ($((SECONDS - t))s)")
    echo; printf '%s\n' "${RESULTS[@]}"
    hint=""; [ "$FIX_STOCK" = 1 ] && hint=" --fix-stock"
    echo; echo "STOPPED at stage $n ($name). Fix it, then: bash sqaloop.sh --from $name$hint"
    echo "Tell apart: a real bug (fix the code), a stale test or snapshot (fix the test), a data/setup problem (fix the setup)."
    exit 1
  fi
done
echo; printf '%s\n' "${RESULTS[@]}"
if [ -n "$ONLY" ] || [ "$FROM" -gt 1 ]; then
  echo; echo "Selected stages passed in $((SECONDS - T0))s. This was a partial run: run all stages (bash sqaloop.sh) before main."
else
  echo; echo "ALL STAGES PASSED in $((SECONDS - T0))s: safe to go on to staging, then main."
fi
