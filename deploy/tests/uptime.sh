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
        marker = self.path in st.get("maintenance", [])      # the maintenance page: 503 with the marker header
        if marker: code = 503
        json.dump(st, open(STATE, "w")); self.send_response(code)
        if marker: self.send_header("X-KC-Maintenance", "1")
        self.end_headers()
        # /store lists products unless the state says it is empty
        if marker: self.wfile.write(b"We are updating the shop")
        elif self.path == "/store" and "empty_store" not in st and code == 200: self.wfile.write(b'<a href="/products/a">A</a>')
        else: self.wfile.write(b"x")
http.server.HTTPServer(("127.0.0.1", $PORT), H).serve_forever()
PY
set_state() { echo "$1" > "$T/state.json"; }
python3 "$T/server.py" & SRV=$!
trap 'kill $SRV 2>/dev/null; rm -rf "$T"' EXIT
set_state '{}'; for _ in $(seq 1 30); do curl -s -o /dev/null "http://127.0.0.1:$PORT/" && break; sleep 0.2; done
export SHOP_URL="http://127.0.0.1:$PORT" API_URL="http://127.0.0.1:$PORT" KC_RETRY_SLEEP=0
run() { out=$(bash "$HERE/../uptime-check.sh" 2>&1); rc=$?; }

echo "1. everything answers"
set_state '{}'; run; { [ $rc = 0 ] && [ "$(echo "$out" | grep -c '^ok')" = 6 ]; } && ok "exit 0, six ok lines" || bad "all up: rc=$rc $out"

echo "2. one page is broken for good"
set_state '{"codes": {"/store": 500}}'; run
{ [ $rc = 1 ] && echo "$out" | grep -q "FAIL  Shop list.*HTTP 500" && [ "$(echo "$out" | grep -c '^ok')" = 4 ]; } && ok "exit 1, names the failing check, the other four are ok" || bad "one down: rc=$rc $out"

echo "3. a blip: the API fails twice, then answers (3 tries)"
set_state '{"flaky": {"/health": 2}}'; run
{ [ $rc = 0 ] && echo "$out" | grep -q "ok    API health"; } && ok "a restart blip does not raise an alarm" || bad "blip: rc=$rc $out"

echo "4. a longer outage: the API fails 5 times (more than 3 tries)"
set_state '{"flaky": {"/health": 5}}'; run
{ [ $rc = 1 ] && echo "$out" | grep -q "FAIL  API health"; } && ok "still reported after 3 tries" || bad "outage: rc=$rc $out"

echo "5. nothing is listening at all"
SHOP_URL="http://127.0.0.1:1" API_URL="http://127.0.0.1:1" run
{ [ $rc = 1 ] && [ "$(echo "$out" | grep -c '^FAIL')" = 6 ]; } && ok "six FAIL lines, exit 1" || bad "dead: rc=$rc $out"

echo "6. the maintenance page while a production deploy is running (every page shows it)"
set_state '{"maintenance": ["/", "/store", "/health", "/health/deep", "/app/login"]}'; KC_DEPLOY_RUNNING=1 run
{ [ $rc = 0 ] && [ "$(echo "$out" | grep -c '^wait')" = 6 ] && ! echo "$out" | grep -q '^FAIL'; } && ok "six wait lines, exit 0: a deploy is no incident" || bad "deploy window: rc=$rc $out"

echo "7. the same maintenance page with NO deploy running"
set_state '{"maintenance": ["/", "/store", "/health", "/health/deep", "/app/login"]}'; KC_DEPLOY_RUNNING=0 run
{ [ $rc = 1 ] && [ "$(echo "$out" | grep -c '^FAIL.*maintenance page, but no deploy')" -ge 4 ]; } && ok "FAIL lines, exit 1: stuck maintenance is an outage" || bad "stuck: rc=$rc $out"

echo "8. a plain 503 (no marker) during a deploy is still a failure"
set_state '{"codes": {"/store": 503}}'; KC_DEPLOY_RUNNING=1 run
{ [ $rc = 1 ] && echo "$out" | grep -q "FAIL  Shop list.*HTTP 503"; } && ok "only the maintenance page is excused" || bad "plain 503: rc=$rc $out"

echo "9. a 500 during a deploy is still a failure"
set_state '{"codes": {"/health": 500}}'; KC_DEPLOY_RUNNING=1 run
{ [ $rc = 1 ] && echo "$out" | grep -q "FAIL  API health.*HTTP 500"; } && ok "a real error is not hidden by a deploy" || bad "500: rc=$rc $out"

echo "10. nothing listening, during a deploy (the moment the containers switch)"
SHOP_URL="http://127.0.0.1:1" API_URL="http://127.0.0.1:1" KC_DEPLOY_RUNNING=2 run
{ [ $rc = 0 ] && [ "$(echo "$out" | grep -c '^wait')" = 6 ]; } && ok "no answer is excused while a deploy runs" || bad "switch: rc=$rc $out"

echo "11. a junk value for the deploy count counts as no deploy"
SHOP_URL="http://127.0.0.1:1" API_URL="http://127.0.0.1:1" KC_DEPLOY_RUNNING="abc" run
{ [ $rc = 1 ] && [ "$(echo "$out" | grep -c '^FAIL')" = 6 ]; } && ok "strict by default" || bad "junk: rc=$rc $out"

echo "12. the shop list answers 200 but lists no products (what an outage used to look like)"
set_state '{"empty_store": true}'; run
{ [ $rc = 1 ] && echo "$out" | grep -q "FAIL  Has products.*lists no products" && echo "$out" | grep -q "ok    Shop list"; } && ok "the 200 page is not enough: an empty list fails" || bad "empty list: rc=$rc $out"

echo "13. the deep health check fails when the database or Redis is down (503)"
set_state '{"codes": {"/health/deep": 503}}'; run
{ [ $rc = 1 ] && echo "$out" | grep -q "FAIL  API deep.*HTTP 503" && echo "$out" | grep -q "ok    API health"; } && ok "plain /health stays green but the deep check names the problem" || bad "deep: rc=$rc $out"

echo
if [ "$fails" = 0 ]; then echo "uptime check: all checks passed"; else echo "uptime check: $fails FAILED"; exit 1; fi
