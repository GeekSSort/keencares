#!/usr/bin/env bash
# Tests deploy/r2-backup.sh against a fake R2 (a small local S3 stand-in that checks the signature header and the payload hash) and a
# stand-in for docker. No network, no real bucket. Run:  bash deploy/tests/r2-backup.sh
set -uo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"; SCRIPT="$HERE/../r2-backup.sh"
T=$(mktemp -d); fails=0
ok() { echo "  ok    $*"; }; bad() { echo "  FAIL  $*"; fails=$((fails + 1)); }

# ---- the fake bucket: PUT / HEAD / GET (object or list-type=2) / DELETE, stored under $T/bucket; Telegram messages go to $T/telegram
mkdir -p "$T/bucket" "$T/bin" "$T/pics/products" "$T/work"
cat > "$T/fake_r2.py" <<'PY'
import hashlib, http.server, os, sys, urllib.parse
ROOT, TG, KEY_ID = sys.argv[2], sys.argv[3], sys.argv[4]
class H(http.server.BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def _path(self):
        u = urllib.parse.urlparse(self.path); parts = u.path.lstrip("/").split("/", 1)
        return parts[0], urllib.parse.unquote(parts[1] if len(parts) > 1 else ""), urllib.parse.parse_qs(u.query)
    def _auth(self):
        a = self.headers.get("Authorization", "")
        if not a.startswith("AWS4-HMAC-SHA256 Credential=" + KEY_ID + "/") or "/auto/s3/aws4_request" not in a:
            self.send_response(403); self.end_headers(); self.wfile.write(b"<Error>SignatureDoesNotMatch</Error>"); return False
        return True
    def do_POST(self):  # Telegram
        n = int(self.headers.get("Content-Length", 0)); open(TG, "ab").write(self.rfile.read(n) + b"\n")
        self.send_response(200); self.end_headers(); self.wfile.write(b"{}")
    def do_PUT(self):
        if not self._auth(): return
        b, k, _ = self._path(); n = int(self.headers.get("Content-Length", 0)); data = self.rfile.read(n)
        if self.headers.get("x-amz-content-sha256") != hashlib.sha256(data).hexdigest():
            self.send_response(400); self.end_headers(); self.wfile.write(b"<Error>XAmzContentSHA256Mismatch</Error>"); return
        p = os.path.join(ROOT, k); os.makedirs(os.path.dirname(p), exist_ok=True); open(p, "wb").write(data)
        self.send_response(200); self.send_header("ETag", '"%s"' % hashlib.md5(data).hexdigest()); self.end_headers()
    def do_HEAD(self):
        if not self._auth(): return
        b, k, _ = self._path(); p = os.path.join(ROOT, k)
        if not os.path.isfile(p): self.send_response(404); self.end_headers(); return
        d = open(p, "rb").read(); self.send_response(200)
        self.send_header("Content-Length", str(len(d))); self.send_header("ETag", '"%s"' % hashlib.md5(d).hexdigest()); self.end_headers()
    def do_GET(self):
        if not self._auth(): return
        b, k, q = self._path()
        if k == "" and q.get("list-type") == ["2"]:
            pre = q.get("prefix", [""])[0]; items = []
            for dp, _, fs in os.walk(ROOT):
                for f in fs:
                    key = os.path.relpath(os.path.join(dp, f), ROOT)
                    if key.startswith(pre): items.append("<Contents><Key>%s</Key><Size>%d</Size></Contents>" % (key, os.path.getsize(os.path.join(dp, f))))
            body = ("<ListBucketResult>%s<IsTruncated>false</IsTruncated></ListBucketResult>" % "".join(sorted(items))).encode()
        else:
            p = os.path.join(ROOT, k)
            if not os.path.isfile(p): self.send_response(404); self.end_headers(); return
            body = open(p, "rb").read()
        self.send_response(200); self.send_header("Content-Length", str(len(body))); self.end_headers(); self.wfile.write(body)
    def do_DELETE(self):
        if not self._auth(): return
        b, k, _ = self._path(); p = os.path.join(ROOT, k)
        if os.path.isfile(p): os.remove(p)
        self.send_response(204); self.end_headers()
s = http.server.HTTPServer(("127.0.0.1", int(sys.argv[1])), H); s.serve_forever()
PY
PORT=$((20000 + RANDOM % 20000))
python3 -I "$T/fake_r2.py" "$PORT" "$T/bucket" "$T/telegram" "TESTKEYID" & SRV=$!
trap 'kill $SRV 2>/dev/null; rm -rf "$T"' EXIT
for _ in $(seq 1 50); do curl -s -o /dev/null "http://127.0.0.1:$PORT/" && break; sleep 0.1; done

# ---- docker stand-in: pg_isready, pg_dump (DUMP=good|short|fail), printenv for the Telegram settings
cat > "$T/bin/docker" <<'DK'
#!/usr/bin/env bash
case "$*" in
  *pg_isready*) exit 0 ;;
  *pg_dump*) case "${DUMP:-good}" in
      good) printf 'CREATE TABLE product (id text);\nINSERT INTO product VALUES (%s);\n--\n-- PostgreSQL database dump complete\n--\n' "'p1'" ;;
      short) printf 'CREATE TABLE product (id text);\n' ;;
      fail) echo "pg_dump: error: connection refused" >&2; exit 1 ;;
    esac ;;
  *"printenv TELEGRAM_BOT_TOKEN"*) echo "123:abc" ;;
  *"printenv TELEGRAM_CHAT_ID"*) echo "42" ;;
  *) exit 1 ;;
esac
DK
chmod +x "$T/bin/docker"
echo "photo one" > "$T/pics/products/a.jpg"
printf 'R2_ACCOUNT_ID=acc\nR2_ACCESS_KEY_ID=TESTKEYID\nR2_SECRET_ACCESS_KEY="s3cr$et`x"\nR2_BUCKET=keencares-backups\n' > "$T/r2.env"
export PATH="$T/bin:$PATH" KC_R2_CONF="$T/r2.env" KC_R2_ENDPOINT="http://127.0.0.1:$PORT" KC_R2_WORK="$T/work" \
       KC_R2_PICTURES_DIR="$T/pics" KC_TG_API="http://127.0.0.1:$PORT" KC_R2_MONTHLY=0 KC_R2_TIMEOUT=20 KC_R2_RETRY_WAIT=0
n=0
run() { n=$((n + 1)); KC_R2_STAMP="${KC_R2_STAMP:-20261220-03$(printf %02d $n)}" "$SCRIPT" "$@" > "$T/out" 2>&1; }
count() { find "$T/bucket/$1" -type f 2>/dev/null | wc -l | tr -d ' '; }

echo "1. first night: the database and the pictures go to daily/, checked against the bucket"
run; rc=$?
{ [ $rc = 0 ] && [ "$(count daily/db)" = 1 ] && [ "$(count daily/pictures)" = 1 ] && [ "$(count monthly)" = 0 ] && [ -f "$T/work/last-ok" ]; } \
  && ok "1 dump, 1 picture archive, no monthly copy, last-ok written" || bad "first run (rc $rc): $(cat "$T/out")"
gzip -dc "$T/bucket/daily/db/"*.sql.gz | grep -q "INSERT INTO product" && ok "the dump in the bucket is the database" || bad "dump content"
tar -tzf "$T/bucket/daily/pictures/"*.tgz | grep -q "products/a.jpg" && ok "the picture archive holds the photo" || bad "archive content"
[ -z "$(ls "$T/work"/*.gz "$T/work"/*.tgz 2>/dev/null)" ] && ok "no local copies left behind" || bad "leftovers: $(ls "$T/work")"
[ ! -s "$T/telegram" ] && ok "no message to the owner" || bad "telegram on success: $(cat "$T/telegram")"

echo "2. pictures unchanged: not sent again"
run
{ [ "$(count daily/db)" = 2 ] && [ "$(count daily/pictures)" = 1 ] && grep -q "pictures unchanged" "$T/out"; } \
  && ok "second dump sent, pictures skipped" || bad "unchanged: $(cat "$T/out")"

echo "3. a new photo: pictures sent again; on the 1st, a monthly copy too"
sleep 1; echo "photo two" > "$T/pics/products/b.jpg"
KC_R2_MONTHLY=1 run
{ [ "$(count daily/pictures)" = 2 ] && [ "$(count monthly/db)" = 1 ] && [ "$(count monthly/pictures)" = 1 ]; } \
  && ok "new archive and both monthly copies" || bad "monthly/new photo: $(cat "$T/out")"

echo "4. a dump cut short is never sent, and the owner is told"
before=$(count daily/db); : > "$T/telegram"
DUMP=short run; rc=$?
{ [ $rc = 1 ] && [ "$(count daily/db)" = "$before" ] && grep -q "FAILED" "$T/telegram" && grep -q "incomplete" "$T/out"; } \
  && ok "exit 1, nothing uploaded, Telegram sent" || bad "short dump (rc $rc): $(cat "$T/out")"
DUMP=fail run; rc=$?
{ [ $rc = 1 ] && grep -q "pg_dump failed" "$T/out"; } && ok "a failing pg_dump is reported" || bad "pg_dump fail (rc $rc)"

echo "5. a wrong key: the upload is refused and reported"
: > "$T/telegram"
sed 's/TESTKEYID/WRONGKEY/' "$T/r2.env" > "$T/bad.env"
KC_R2_CONF="$T/bad.env" run; rc=$?
{ [ $rc = 1 ] && grep -q "upload of daily/db" "$T/out" && grep -q "FAILED" "$T/telegram"; } && ok "exit 1 and Telegram" || bad "wrong key (rc $rc): $(cat "$T/out")"

echo "6. no key at all"
printf 'R2_ACCOUNT_ID=\n' > "$T/empty.env"
KC_R2_CONF="$T/empty.env" run; rc=$?
{ [ $rc = 1 ] && grep -q "no R2 key yet" "$T/out"; } && ok "refuses and says what to fill in" || bad "no key (rc $rc)"

echo "7. check, list and fetch"
run check && grep -q "write, read back and delete all work" "$T/out" && [ "$(count check)" = 0 ] && ok "check leaves nothing behind" || bad "check: $(cat "$T/out")"
run list daily/db/ && [ "$(grep -c 'daily/db/keencares-' "$T/out")" = 3 ] && ! grep -q pictures "$T/out" && ok "list by prefix" || bad "list: $(cat "$T/out")"
key=$(cd "$T/bucket" && ls daily/db/* | head -1)
run fetch "$key" "$T/back.sql.gz" && cmp -s "$T/back.sql.gz" "$T/bucket/$key" && ok "fetch gives the same file" || bad "fetch: $(cat "$T/out")"

echo "8. setkey: saves a pasted pair and tests it; refuses a malformed one without touching the file"
cp "$T/r2.env" "$T/set.env"; printf 'R2_ACCOUNT_ID=acc\nR2_ACCESS_KEY_ID=\nR2_SECRET_ACCESS_KEY=\nR2_BUCKET=keencares-backups\n' > "$T/set.env"
printf 'abc\n%s\n' "$(printf 'f%.0s' $(seq 64))" | KC_R2_CONF="$T/set.env" "$SCRIPT" setkey > "$T/out" 2>&1
{ grep -q "does not look right" "$T/out" && grep -q '^R2_ACCESS_KEY_ID=$' "$T/set.env"; } && ok "a bad key is refused, file unchanged" || bad "bad key: $(cat "$T/out")"
printf ' 0123456789abcdef0123456789abcdef \n%s\n' "$(printf 'e%.0s' $(seq 64))" | KC_R2_CONF="$T/set.env" "$SCRIPT" setkey > "$T/out" 2>&1
{ grep -q '^R2_ACCESS_KEY_ID=0123456789abcdef0123456789abcdef$' "$T/set.env" && grep -c '^R2_' "$T/set.env" | grep -q 4 && [ "$(stat -c %a "$T/set.env" 2>/dev/null || stat -f %Lp "$T/set.env")" = 600 ] && grep -q "Testing it now" "$T/out"; } \
  && ok "saved trimmed, one line each, mode 600, then tested" || bad "setkey: $(cat "$T/out"; cat "$T/set.env")"

echo "9. the secret is never on a command line"
grep -nE 'curl[^|]*(--user|-u )' "$SCRIPT" | grep -v '^#' >/dev/null && bad "a curl call takes the key as an argument" || ok "the key goes to curl on stdin only"

[ "$fails" = 0 ] && echo "r2-backup: all ok" || { echo "r2-backup: $fails failed"; exit 1; }
