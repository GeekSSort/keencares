#!/usr/bin/env bash
# Uptime alert: pings the site from OUTSIDE and messages the owner on Telegram when it goes down or recovers.
#
# IMPORTANT: run this on an always-on machine that is NOT the VPS (the owner's PC, a phone with Termux,
# a tiny free box) — a monitor living on the VPS cannot warn you when the VPS itself is down.
#
# It only messages on a CHANGE (up->down, down->up), so no spam. Reuses the shop's own Telegram bot.
#
# Cron, every 5 minutes (crontab -e):
#   */5 * * * * TELEGRAM_BOT_TOKEN=xxx TELEGRAM_CHAT_ID=yyy HEALTH_URL=https://keencares.com/health bash /path/to/healthcheck.sh
set -uo pipefail

URL="${HEALTH_URL:?set HEALTH_URL, e.g. https://keencares.com/health  (or http://<ip>:4040/health)}"
TG_TOKEN="${TELEGRAM_BOT_TOKEN:?set TELEGRAM_BOT_TOKEN (same bot as the shop)}"
TG_CHAT="${TELEGRAM_CHAT_ID:?set TELEGRAM_CHAT_ID (the owner chat id)}"
STATE="${STATE_FILE:-$HOME/.kc-health.state}"

tg() { curl -s -m 10 "https://api.telegram.org/bot$TG_TOKEN/sendMessage" \
  --data-urlencode "chat_id=$TG_CHAT" --data-urlencode "text=$1" >/dev/null || true; }

prev="$(cat "$STATE" 2>/dev/null || echo up)"
if curl -fsS -m 15 "$URL" >/dev/null 2>&1; then now=up; else now=down; fi

if [ "$now" != "$prev" ]; then
  if [ "$now" = down ]; then
    tg "🔴 KeenCares ডাউন — $URL সাড়া দিচ্ছে না। ($(date '+%F %H:%M'))"
  else
    tg "🟢 KeenCares আবার চালু। ($(date '+%F %H:%M'))"
  fi
  printf '%s' "$now" > "$STATE"
fi
