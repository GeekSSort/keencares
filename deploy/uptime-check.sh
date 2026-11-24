#!/usr/bin/env bash
# Is the live shop answering? One line per check; exit 0 when all pass, 1 when any fails. Run every 10 minutes from GitHub
# (.github/workflows/uptime.yml), so it sees the shop the way a visitor does, from outside the server. Needs only curl.
#   SHOP_URL  default https://keencares.com        API_URL  default https://api.keencares.com
# A check gets 3 tries a few seconds apart, so one dropped packet or a restart blip does not raise an alarm.
set -uo pipefail
SHOP="${SHOP_URL:-https://keencares.com}"; SHOP="${SHOP%/}"
API="${API_URL:-https://api.keencares.com}"; API="${API%/}"
PAUSE="${KC_RETRY_SLEEP:-8}"
failed=0

check() { # <label> <url>
  local label="$1" url="$2" code="000" time="0" i
  for i in 1 2 3; do
    read -r code time < <(curl -sS -L --max-redirs 3 -m 20 -o /dev/null -w '%{http_code} %{time_total}' -A "keencares-uptime/1 (github actions)" "$url" 2>/dev/null || echo "000 0")
    [ "$code" = 200 ] && { printf 'ok    %-12s %s (200, %ss)\n' "$label" "$url" "$time"; return 0; }
    [ "$i" -lt 3 ] && sleep "$PAUSE"
  done
  printf 'FAIL  %-12s %s (HTTP %s)\n' "$label" "$url" "$code"; failed=1
}

check "Shop"        "$SHOP/"
check "Shop list"   "$SHOP/store"
check "API health"  "$API/health"
check "Admin login" "$API/app/login"
exit "$failed"
