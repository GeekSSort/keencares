#!/usr/bin/env bash
# E2E runner. Starts the mock gateways + the dev stack wired to them (SMS and couriers go to the mock
# server, never to real numbers), runs Playwright, then stops whatever it started.
#
#   bash e2e/run.sh                      # whole suite
#   bash e2e/run.sh tests/checkout       # any Playwright arguments
#   bash e2e/run.sh up                   # start the stack and leave it running
#   bash e2e/run.sh down                 # stop a stack started by "up"
#
# If the backend is ALREADY running, it is used as it is and nothing is started. In that case the
# order/OTP tests only run when you export E2E_MOCKS=1 yourself, i.e. you vouch that this backend
# was started with the mock env below. Without it they are skipped.
set -uo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(dirname "$HERE")"
STATE="$HERE/.stack"
mkdir -p "$STATE"
up() { curl -fs -m 3 "$1" >/dev/null 2>&1; }

MOCK_ENV=(
  # the shop signs in by email and password; the phone-number and SMS-code tests need the mobile-number sign-in switched on
  NEXT_PUBLIC_PHONE_LOGIN=1
  # backend/.env may point at the LAN IP (to test on a phone); the admin then logs in against that host while the
  # tests browse localhost, so the session cookie never reaches localhost and every admin test sees the login page
  MEDUSA_BACKEND_URL=http://localhost:9000
  # the mock speaks the BulkSMSBD format, so pin the gateway here even if backend/.env uses Alpha for real dev
  SMS_PROVIDER=bulksmsbd SMS_API_KEY=smskey SMS_SENDER_ID=8809600000000 SMS_BASE_URL=http://localhost:4010/sms
  STEADFAST_API_KEY=sf_test STEADFAST_SECRET_KEY=sf_secret STEADFAST_BASE_URL=http://localhost:4010/steadfast
  PATHAO_CLIENT_ID=pt_id PATHAO_CLIENT_SECRET=pt_secret PATHAO_USERNAME=test@keencares.com PATHAO_PASSWORD=test
  PATHAO_STORE_ID=1234 PATHAO_BASE_URL=http://localhost:4010/pathao
  # the shop offers CarryBee only; the tests keep booking the hidden two as well, whose parcels still have to work
  KC_COURIERS=steadfast,pathao,carrybee
  CARRYBEE_CLIENT_ID=cb_id CARRYBEE_CLIENT_SECRET=cb_secret CARRYBEE_CLIENT_CONTEXT=cb_context CARRYBEE_STORE_ID=cb_store CARRYBEE_SANDBOX=false
  CARRYBEE_WEBHOOK_SECRET=cb_hook CARRYBEE_WEBHOOK_REPLY=cb_reply CARRYBEE_BASE_URL=http://localhost:4010/carrybee
  SSLCOMMERZ_STORE_ID=teststore SSLCOMMERZ_STORE_PASSWORD=testpass SSLCOMMERZ_BASE_URL=http://localhost:4010/ssl
  BKASH_APP_KEY=k BKASH_APP_SECRET=s BKASH_USERNAME=u BKASH_PASSWORD=p BKASH_BASE_URL=http://localhost:4010/bkash
  # empty on purpose: test orders must never reach the owner's real Telegram
  TELEGRAM_BOT_TOKEN= TELEGRAM_CHAT_ID=
)

start_stack() {
  if ! up http://localhost:4010/_log; then
    # own process group too: "node" may be a version-manager shim whose child would outlive a plain kill
    nohup perl -e 'setpgrp(0,0); open(F,">",shift) && print(F $$) && close(F); exec @ARGV' "$STATE/mocks.pid" node "$ROOT/tools/mock-gateways/server.js" >"$STATE/mocks.log" 2>&1 </dev/null &
  fi
  # setsid-less: dev.sh kills its whole process group on exit, so give it its own group
  # perl records its own pid: after setpgrp that pid is the id of the whole group, which "down" kills
  ( cd "$ROOT" && env "${MOCK_ENV[@]}" nohup perl -e 'setpgrp(0,0); open(F,">",shift) && print(F $$) && close(F); exec @ARGV' "$STATE/dev.pid" bash dev.sh >"$STATE/dev.log" 2>&1 </dev/null & )
  echo "Starting backend + storefront with the mock env (log: e2e/.stack/dev.log)..."
  for _ in $(seq 1 120); do
    if up http://localhost:9000/health && curl -s -o /dev/null -m 5 http://localhost:8000/bd; then
      # put bKash and SSLCommerz (pointed at the mocks) on the checkout; stop_stack takes them off again
      settings "${MOCK_ENV[@]}"
      return 0
    fi
    sleep 3
  done
  echo "The stack did not come up in 6 minutes. See e2e/.stack/dev.log"; return 1
}

# payment methods on the region follow the keys sync-settings runs with: the mock keys while testing, the
# developer's own .env afterwards (usually cash on delivery only)
settings() { ( cd "$ROOT/backend" && env "$@" npx medusa exec ./src/scripts/sync-settings.ts >"$STATE/settings.log" 2>&1 ) || echo "sync-settings failed, see e2e/.stack/settings.log"; }

stop_stack() {
  [ -f "$STATE/dev.pid" ] && settings TELEGRAM_BOT_TOKEN= TELEGRAM_CHAT_ID=
  [ -f "$STATE/dev.pid" ] && kill -TERM -- "-$(cat "$STATE/dev.pid")" 2>/dev/null
  [ -f "$STATE/mocks.pid" ] && kill -TERM -- "-$(cat "$STATE/mocks.pid")" 2>/dev/null
  rm -f "$STATE/dev.pid" "$STATE/mocks.pid"
  for _ in $(seq 1 10); do up http://localhost:9000/health || return 0; sleep 1; done
  echo "The backend is still answering on :9000 - it was not started by this script, or did not stop."; return 1
}

case "${1:-}" in
  up)   up http://localhost:9000/health && { echo "Backend already running - not starting another."; exit 0; }
        start_stack && echo "Stack is up with mocks. Run tests with: E2E_MOCKS=1 npx playwright test   (stop: bash e2e/run.sh down)"; exit $? ;;
  down) stop_stack && echo "Stopped."; exit $? ;;
esac

STARTED=0
if up http://localhost:9000/health; then
  if [ "${E2E_MOCKS:-0}" = "1" ] || [ -f "$STATE/dev.pid" ]; then
    export E2E_MOCKS=1
  else
    echo "Backend already running and E2E_MOCKS is not set: order/OTP tests will be SKIPPED (they would send real SMS)."
  fi
else
  start_stack || exit 1
  STARTED=1
  export E2E_MOCKS=1
fi

cd "$HERE" && npx playwright test "$@"
CODE=$?
[ "$STARTED" = "1" ] && stop_stack
exit $CODE
