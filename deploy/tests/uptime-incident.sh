#!/usr/bin/env bash
# Tests deploy/uptime-incident.sh with stand-ins for the GitHub CLI and curl (no network). Run:  bash deploy/tests/uptime-incident.sh
set -uo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT; mkdir -p "$T/bin"; fails=0
ok() { echo "  ok    $*"; }; bad() { echo "  FAIL  $*"; fails=$((fails + 1)); }
# gh: records its calls; `issue list` answers with OPEN_ISSUE (a number or nothing)
cat > "$T/bin/gh" <<'GH'
#!/usr/bin/env bash
echo "gh $*" >> "$CALLS"
if [ "$1 $2" = "issue list" ]; then [ -n "${OPEN_ISSUE:-}" ] && echo "$OPEN_ISSUE"; fi
exit 0
GH
cat > "$T/bin/curl" <<'CU'
#!/usr/bin/env bash
echo "curl $*" >> "$CALLS"; exit 0
CU
chmod +x "$T/bin/"*
export PATH="$T/bin:$PATH" CALLS="$T/calls"
printf 'ok    Shop  https://keencares.com/ (200, 0.3s)\nFAIL  API health  https://api.keencares.com/health (HTTP 502)\n' > "$T/down.txt"
printf 'ok    Shop  https://keencares.com/ (200, 0.3s)\n' > "$T/up.txt"
run() { : > "$CALLS"; "$HERE/../uptime-incident.sh" "$1" "$2" > "$T/out" 2>&1; }
calls() { grep -c "$1" "$CALLS" | tr -d ' '; }

echo "1. down, no incident open -> one issue, assigned, labelled"
OPEN_ISSUE="" run 1 "$T/down.txt"
{ [ "$(calls 'issue create')" = 1 ] && grep -q "issue create.*--label incident" "$CALLS" && grep -q "assignee siraajul" "$CALLS" && grep -q "API health" "$CALLS"; } && ok "created once, with the failing line in it" || bad "open: $(cat "$CALLS")"

echo "2. down again while the incident is open -> only an edit (no new mail)"
OPEN_ISSUE=7 run 1 "$T/down.txt"
{ [ "$(calls 'issue create')" = 0 ] && [ "$(calls 'issue comment')" = 0 ] && [ "$(calls 'issue edit 7')" = 1 ]; } && ok "edited #7 only: no new issue, no comment" || bad "still down: $(cat "$CALLS")"

echo "3. back up while an incident is open -> comment and close"
OPEN_ISSUE=7 run 0 "$T/up.txt"
{ [ "$(calls 'issue comment 7')" = 1 ] && [ "$(calls 'issue close 7')" = 1 ]; } && ok "commented and closed #7" || bad "recover: $(cat "$CALLS")"

echo "4. up, nothing open -> nothing happens"
OPEN_ISSUE="" run 0 "$T/up.txt"
{ [ "$(calls 'issue create')" = 0 ] && [ "$(calls 'issue close')" = 0 ] && [ "$(calls 'issue comment')" = 0 ]; } && ok "no issue calls" || bad "quiet: $(cat "$CALLS")"

echo "5. Telegram: only when both secrets are set, on opening and on recovery"
OPEN_ISSUE="" run 1 "$T/down.txt"; [ "$(calls 'api.telegram.org')" = 0 ] && ok "no secrets, no Telegram call" || bad "tg without secrets"
OPEN_ISSUE="" TG_TOKEN=t TG_CHAT=c run 1 "$T/down.txt"; [ "$(calls 'api.telegram.org')" = 1 ] && ok "opening sends one message" || bad "tg open: $(cat "$CALLS")"
OPEN_ISSUE=7 TG_TOKEN=t TG_CHAT=c run 1 "$T/down.txt"; [ "$(calls 'api.telegram.org')" = 0 ] && ok "a long outage sends no more messages" || bad "tg flood: $(cat "$CALLS")"
OPEN_ISSUE=7 TG_TOKEN=t TG_CHAT=c run 0 "$T/up.txt"; [ "$(calls 'api.telegram.org')" = 1 ] && ok "recovery sends one message" || bad "tg recover: $(cat "$CALLS")"

echo
if [ "$fails" = 0 ]; then echo "uptime incident: all checks passed"; else echo "uptime incident: $fails FAILED"; exit 1; fi
