#!/usr/bin/env bash
# Tests deploy/uptime-check.sh against a tiny local web server that can be made to fail on purpose. Needs python3 and curl, no Docker.
# Run:  bash deploy/tests/uptime.sh
set -uo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
T=$(mktemp -d); PORT=$((20000 + RANDOM % 20000)); fails=0
ok() { echo "  ok    $*"; }; bad() { echo "  FAIL  $*"; fails=$((fails + 1)); }

cat > "$T/server.py" <<PY
import http.server, json, os, sys
STATE = "$T/state.json"
class H(http.server.BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def do_GET(self):
        st = json.load(open(STATE)); n = st.setdefault("hits", {}).get(self.path, 0) + 1; st["hits"][self.path] = n
        code = st.get("codes", {}).get(self.path, 200)
        flaky = st.get("flaky", {}).get(self.path)           # fail the first N requests, then answer
        if flaky is not None and n <= flaky: code = 503
        json.dump(st, open(STATE, "w")); self.send_response(code); self.end_headers(); self.wfile.write(b"x")
http.server.HTTPServer(("127.0.0.1", $PORT), H).serve_forever()
PY
set_state() { echo "$1" > "$T/state.json"; }
python3 "$T/server.py" & SRV=$!
trap 'kill $SRV 2>/dev/null; rm -rf "$T"' EXIT
set_state '{}'; for _ in $(seq 1 30); do curl -s -o /dev/null "http://127.0.0.1:$PORT/" && break; sleep 0.2; done
export SHOP_URL="http://127.0.0.1:$PORT" API_URL="http://127.0.0.1:$PORT" KC_RETRY_SLEEP=0
run() { out=$(bash "$HERE/../uptime-check.sh" 2>&1); rc=$?; }

echo "1. everything answers"
set_state '{}'; run; { [ $rc = 0 ] && [ "$(echo "$out" | grep -c '^ok')" = 4 ]; } && ok "exit 0, four ok lines" || bad "all up: rc=$rc $out"

echo "2. one page is broken for good"
set_state '{"codes": {"/store": 500}}'; run
{ [ $rc = 1 ] && echo "$out" | grep -q "FAIL  Shop list.*HTTP 500" && [ "$(echo "$out" | grep -c '^ok')" = 3 ]; } && ok "exit 1, names the failing check, the other three are ok" || bad "one down: rc=$rc $out"

echo "3. a blip: the API fails twice, then answers (3 tries)"
set_state '{"flaky": {"/health": 2}}'; run
{ [ $rc = 0 ] && echo "$out" | grep -q "ok    API health"; } && ok "a restart blip does not raise an alarm" || bad "blip: rc=$rc $out"

echo "4. a longer outage: the API fails 5 times (more than 3 tries)"
set_state '{"flaky": {"/health": 5}}'; run
{ [ $rc = 1 ] && echo "$out" | grep -q "FAIL  API health"; } && ok "still reported after 3 tries" || bad "outage: rc=$rc $out"

echo "5. nothing is listening at all"
SHOP_URL="http://127.0.0.1:1" API_URL="http://127.0.0.1:1" run
{ [ $rc = 1 ] && [ "$(echo "$out" | grep -c '^FAIL')" = 4 ]; } && ok "four FAIL lines, exit 1" || bad "dead: rc=$rc $out"

echo
if [ "$fails" = 0 ]; then echo "uptime check: all checks passed"; else echo "uptime check: $fails FAILED"; exit 1; fi
