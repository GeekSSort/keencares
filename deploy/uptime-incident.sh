#!/usr/bin/env bash
# Turns an uptime result into an issue the owner is notified about. Called by .github/workflows/uptime.yml with the check's exit code
# and its output file:  uptime-incident.sh <exit code> <result file>
#   down, no open incident  -> opens ONE issue (label `incident`, assigned to the owner): GitHub e-mails and pushes it
#   down, incident is open  -> only rewrites the issue's text (an edit notifies nobody): a long outage is not a flood of mail
#   up, incident is open    -> comments "back up" and closes it
#   up, no incident         -> nothing
# With TG_TOKEN and TG_CHAT set (repository secrets) it also writes to the owner's Telegram bot on opening and on recovery.
# Uses the GitHub CLI with GH_TOKEN. KC_REPO and KC_OWNER are for the tests.
set -uo pipefail
CODE="${1:?exit code}"; FILE="${2:?result file}"
OWNER="${KC_OWNER:-siraajul}"
RUN_URL="${GITHUB_SERVER_URL:-https://github.com}/${GITHUB_REPOSITORY:-GeekSSort/keencares}/actions/runs/${GITHUB_RUN_ID:-0}"
TITLE="The live shop is not answering"
result=$(cat "$FILE" 2>/dev/null || echo "(no output)")

tell() { # a short Telegram message, never fails the run
  [ -n "${TG_TOKEN:-}" ] && [ -n "${TG_CHAT:-}" ] || return 0
  curl -s -m 15 -o /dev/null "https://api.telegram.org/bot${TG_TOKEN}/sendMessage" --data-urlencode "chat_id=${TG_CHAT}" --data-urlencode "text=$1" || true
}

gh label create incident --color B60205 --description "The live shop is down" --force >/dev/null 2>&1 || true
open=$(gh issue list --label incident --state open --json number -q '.[0].number' 2>/dev/null || true)

if [ "$CODE" != 0 ]; then
  body=$(printf 'Checked from GitHub at %s. A check failed three times in a row:\n\n```\n%s\n```\n\nRun: %s\n\nThis issue is updated while the problem lasts (without new e-mails) and closes by itself when the shop answers again.' "$(date -u +%FT%TZ)" "$result" "$RUN_URL")
  if [ -z "$open" ]; then
    gh issue create --title "$TITLE" --label incident --assignee "$OWNER" --body "$body" >/dev/null && echo "opened an incident issue"
    tell "🔴 The live shop is not answering"$'\n'"$(printf '%s' "$result" | grep '^FAIL')"
  else
    gh issue edit "$open" --body "$body" >/dev/null && echo "incident #$open is still open; text updated"
  fi
else
  if [ -n "$open" ]; then
    gh issue comment "$open" --body "The shop is answering again (checked $(date -u +%FT%TZ)). Closing this." >/dev/null
    gh issue close "$open" >/dev/null && echo "closed incident #$open"
    tell "🟢 The live shop is answering again"
  else
    echo "all up, no incident open"
  fi
fi
exit 0
