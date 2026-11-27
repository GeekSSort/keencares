#!/usr/bin/env bash
# Is the live shop answering? One line per check; exit 0 when all pass, 1 when any fails. Run every 10 minutes from GitHub
# (.github/workflows/uptime.yml), so it sees the shop the way a visitor does, from outside the server. Needs only curl.
#   SHOP_URL  default https://keencares.com        API_URL  default https://api.keencares.com
# A check gets 3 tries a few seconds apart, so one dropped packet or a restart blip does not raise an alarm.
# While a PRODUCTION DEPLOY is running (KC_DEPLOY_RUNNING above 0: the workflow asks GitHub) the shop is expected to be "updating" for about
# two minutes: the maintenance page (HTTP 503 with the header X-KC-Maintenance) or a dropped connection is then reported as `wait`, not FAIL.
# Anything else (a 404, a 500, a plain 503), or the maintenance page with no deploy running, is still a failure.
set -uo pipefail
SHOP="${SHOP_URL:-https://keencares.com}"; SHOP="${SHOP%/}"
API="${API_URL:-https://api.keencares.com}"; API="${API%/}"
PAUSE="${KC_RETRY_SLEEP:-8}"
DEPLOY="${KC_DEPLOY_RUNNING:-0}"; case "$DEPLOY" in ''|*[!0-9]*) DEPLOY=0 ;; esac
failed=0

check() { # <label> <url>
  local label="$1" url="$2" code="000" time="0" i hdr marker=0
  for i in 1 2 3; do
    hdr=$(mktemp)
    read -r code time < <(curl -sS -L --max-redirs 3 -m 20 -D "$hdr" -o /dev/null -w '%{http_code} %{time_total}' -A "keencares-uptime/1 (github actions)" "$url" 2>/dev/null || echo "000 0")
    marker=0; grep -qi '^x-kc-maintenance:' "$hdr" && marker=1
    rm -f "$hdr"
    [ "$code" = 200 ] && { printf 'ok    %-12s %s (200, %ss)\n' "$label" "$url" "$time"; return 0; }
    [ "$i" -lt 3 ] && sleep "$PAUSE"
  done
  if [ "$DEPLOY" -gt 0 ] && { [ "$code" = 000 ] || { [ "$code" = 503 ] && [ "$marker" = 1 ]; }; }; then
    printf 'wait  %-12s %s (a deploy is running: %s)\n' "$label" "$url" "$([ "$code" = 000 ] && echo "no answer yet" || echo "the maintenance page")"; return 0
  fi
  if [ "$code" = 503 ] && [ "$marker" = 1 ]; then
    printf 'FAIL  %-12s %s (HTTP 503, the maintenance page, but no deploy is running)\n' "$label" "$url"; failed=1; return 0
  fi
  printf 'FAIL  %-12s %s (HTTP %s)\n' "$label" "$url" "$code"; failed=1
}

# The shop list must really list products: a page that answers 200 with an empty list is what an outage used to look like
# (the storefront turned a failed product list into "no products"). The page is fetched again here and its product links counted.
check_products() { # <label> <url>
  local label="$1" url="$2" body n
  body=$(curl -sS -L --max-redirs 3 -m 20 -A "keencares-uptime/1 (github actions)" "$url" 2>/dev/null || true)
  n=$(printf '%s' "$body" | grep -o 'href="[^"]*/products/' | head -1 | grep -c . || true)
  if [ "${n:-0}" -ge 1 ]; then printf 'ok    %-12s %s (lists products)\n' "$label" "$url"; return 0; fi
  # while a deploy runs (or if the page itself failed) the check above already said so; only report an EMPTY list when the page answered
  if [ -z "$body" ] || printf '%s' "$body" | grep -qi 'We are updating the shop'; then
    if [ "$DEPLOY" -gt 0 ]; then printf 'wait  %-12s %s (a deploy is running)\n' "$label" "$url"; return 0; fi
    printf 'FAIL  %-12s %s (no answer)\n' "$label" "$url"; failed=1; return 0
  fi
  printf 'FAIL  %-12s %s (the page answers but lists no products)\n' "$label" "$url"; failed=1
}

check "Shop"        "$SHOP/"
check "Shop list"   "$SHOP/store"
check_products "Has products" "$SHOP/store"
check "API health"  "$API/health"
# /health/deep asks the database and Redis (the plain /health only says the process is up, so with Postgres or Redis dead everything stayed green)
check "API deep"    "$API/health/deep"
check "Admin login" "$API/app/login"
exit "$failed"
