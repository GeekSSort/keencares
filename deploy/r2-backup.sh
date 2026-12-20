#!/usr/bin/env bash
# Off-site backup of the live shop to Cloudflare R2 (bucket keencares-backups), run every night by cron on the Dokploy server.
#
# Why: the deploy's database dumps (/var/backups/keencares) sit on the same disk as the shop, so a lost server loses the backups too, and
# the uploaded pictures (product photos, banners, blog covers: the `uploads` volume) had no backup at all.
#
#   keencares-r2-backup            back up now: the database every night, the pictures when they changed (or a week has passed)
#   keencares-r2-backup check      can the server reach the bucket with the saved key? (writes, reads and deletes one small test file)
#   keencares-r2-backup status     when the last good backup was
#   keencares-r2-backup list [p]   what is in the bucket (optionally only keys starting with p, e.g. daily/db/)
#   keencares-r2-backup fetch <key> <file>   download one backup (then restore a database with deploy/restore-dokploy.sh)
#   keencares-r2-backup setkey     asks for the Access Key ID and the Secret Access Key (the secret is not shown), saves them, tests them
#   keencares-r2-backup install    copy this script to /usr/local/bin, add the nightly cron line, make the key file if missing
#
# Where things go in the bucket: daily/db/, daily/pictures/ (deleted by the bucket's own rule after 30 days) and, on the 1st of a
# Dhaka month, a second copy under monthly/ (deleted after 365 days). Deleting is the bucket's job (its lifecycle rules), not this script's.
#
# The key lives in /etc/keencares/r2.env (root only, mode 600), never in the repository (it is public) and never on a command line
# (it is handed to curl on stdin, so `ps` does not show it). Lines: R2_ACCOUNT_ID=, R2_ACCESS_KEY_ID=, R2_SECRET_ACCESS_KEY=, R2_BUCKET=.
# Make the key in Cloudflare > R2 > Manage API tokens: "Object Read & Write", applied to the keencares-backups bucket only.
#
# A failure tells the owner on Telegram, with the bot settings read from the running backend container (nothing to set twice), and exits 1.
# The KC_* settings are for the tests (deploy/tests/r2-backup.sh), like in dokploy-deploy.sh.
set -uo pipefail

CONF="${KC_R2_CONF:-/etc/keencares/r2.env}"
APP="${KC_APP:-keencares-stack-stdb5v}"
PG="$APP-postgres-1"; BACKEND="$APP-backend-1"
PG_USER="${KC_PG_USER:-medusa}"; PG_DB="${KC_PG_DB:-medusa}"
WORK="${KC_R2_WORK:-/var/backups/keencares/r2}"
PICTURES_EVERY_DAYS="${KC_R2_PICTURES_DAYS:-7}"   # pictures are sent again after this many days even when nothing changed
NOW_DHAKA() { TZ=Asia/Dhaka date "$@"; }

say() { echo "$(date '+%F %T') $*"; }

# read KEY=VALUE lines without running the file (it is root's, but a value with $ or ` must stay a value)
R2_ACCOUNT_ID=""; R2_ACCESS_KEY_ID=""; R2_SECRET_ACCESS_KEY=""; R2_BUCKET="keencares-backups"
read_conf() {
  [ -r "$CONF" ] || return 0
  while IFS= read -r line || [ -n "$line" ]; do
    line="${line%$'\r'}"
    case "$line" in ''|'#'*) continue ;; esac
    k="${line%%=*}"; v="${line#*=}"
    v="${v#\"}"; v="${v%\"}"; v="${v#\'}"; v="${v%\'}"
    case "$k" in
      R2_ACCOUNT_ID) R2_ACCOUNT_ID="$v" ;; R2_ACCESS_KEY_ID) R2_ACCESS_KEY_ID="$v" ;;
      R2_SECRET_ACCESS_KEY) R2_SECRET_ACCESS_KEY="$v" ;; R2_BUCKET) [ -n "$v" ] && R2_BUCKET="$v" ;;
    esac
  done < "$CONF"
}
read_conf
ENDPOINT="${KC_R2_ENDPOINT:-https://$R2_ACCOUNT_ID.r2.cloudflarestorage.com}"

need_key() {
  if [ -z "$R2_ACCOUNT_ID" ] || [ -z "$R2_ACCESS_KEY_ID" ] || [ -z "$R2_SECRET_ACCESS_KEY" ]; then
    say "no R2 key yet: fill in $CONF (R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY)"; return 1
  fi
}

# s3 METHOD KEY [curl args...]: one signed request to the bucket. The key pair goes to curl as a config file on stdin.
# Always IPv4 (-4): the key only works from the server's IPv4 address (the token's IP filter), and the server also has IPv6, which curl
# picks for some requests, so those were refused with AccessDenied while others worked (seen on 20 Dec 2026).
# No curl --retry: with --fail-with-body it makes curl exit 0 after a refused request (seen with curl 8.14), so a 403 looked like success.
s3() {
  local method="$1" key="$2"; shift 2
  printf 'user = "%s:%s"\n' "$R2_ACCESS_KEY_ID" "$R2_SECRET_ACCESS_KEY" |
    curl -K - -4 -sS --fail-with-body -m "${KC_R2_TIMEOUT:-1800}" \
      --aws-sigv4 "aws:amz:auto:s3" -X "$method" "$ENDPOINT/$R2_BUCKET/$key" "$@"
}

sha256_of() { if command -v sha256sum >/dev/null; then sha256sum "$1" | cut -d' ' -f1; else shasum -a 256 "$1" | cut -d' ' -f1; fi; }
md5_of() { if command -v md5sum >/dev/null; then md5sum "$1" | cut -d' ' -f1; else md5 -q "$1"; fi; }
size_of() { wc -c < "$1" | tr -d ' '; }

# put FILE KEY: upload, then ask the bucket for it back and compare the size (and the MD5, which R2 gives as the ETag of a plain upload)
put() {
  local file="$1" key="$2" head len etag
  local sum try=1; sum=$(sha256_of "$file")
  until s3 PUT "$key" -T "$file" -H "x-amz-content-sha256: $sum" -o /dev/null; do
    [ "$try" -ge 3 ] && { say "upload of $key failed ($try tries)"; return 1; }
    try=$((try + 1)); sleep "${KC_R2_RETRY_WAIT:-20}"
  done
  head=$(s3 HEAD "$key" -I 2>/dev/null) || { say "$key is not in the bucket after the upload"; return 1; }
  len=$(printf '%s\n' "$head" | tr -d '\r' | awk -F': ' 'tolower($1)=="content-length"{print $2}' | tail -1)
  etag=$(printf '%s\n' "$head" | tr -d '\r"' | awk -F': ' 'tolower($1)=="etag"{print $2}' | tail -1)
  [ "$len" = "$(size_of "$file")" ] || { say "$key: the bucket holds $len bytes, the file has $(size_of "$file")"; return 1; }
  if [ -n "$etag" ] && [ "${#etag}" = 32 ] && [ "$etag" != "$(md5_of "$file")" ]; then say "$key: the bucket's copy differs from the file"; return 1; fi
  say "sent $key ($(human "$len"))"
}

urlenc() { local s="$1" out="" c i; for ((i = 0; i < ${#s}; i++)); do c="${s:i:1}"; case "$c" in [A-Za-z0-9._~-]) out+="$c" ;; *) out+=$(printf '%%%02X' "'$c") ;; esac; done; printf '%s' "$out"; }

human() { awk -v b="$1" 'BEGIN{ split("B KB MB GB",u," "); i=1; while (b>=1024 && i<4){b/=1024;i++} printf (i==1?"%d %s":"%.1f %s"), b, u[i] }'; }

tell_owner() {
  local text="$1" token chats chat
  token=$(docker exec "$BACKEND" printenv TELEGRAM_BOT_TOKEN 2>/dev/null) || token=""
  chats=$(docker exec "$BACKEND" printenv TELEGRAM_CHAT_ID 2>/dev/null) || chats=""
  if [ -z "$token" ] || [ -z "$chats" ]; then say "(no Telegram settings in $BACKEND, so the owner was not told)"; return 0; fi
  for chat in ${chats//,/ }; do
    curl -s -m 15 -o /dev/null "${KC_TG_API:-https://api.telegram.org}/bot$token/sendMessage" --data-urlencode "chat_id=$chat" --data-urlencode "text=$text" || true
  done
}

backup_db() {
  local file="$WORK/keencares-$STAMP.sql.gz"
  docker exec "$PG" pg_isready -U "$PG_USER" >/dev/null 2>&1 || { say "the database container $PG is not running"; return 1; }
  docker exec "$PG" pg_dump -U "$PG_USER" -d "$PG_DB" --no-owner 2>"$WORK/pg_dump.err" | gzip > "$file.part"
  local rc=("${PIPESTATUS[@]}")
  if [ "${rc[0]}" != 0 ] || [ "${rc[1]}" != 0 ]; then say "pg_dump failed: $(head -c 300 "$WORK/pg_dump.err")"; rm -f "$file.part"; return 1; fi
  # a dump cut short (disk full, the database restarting) has no closing line: never send that as a backup
  if ! gzip -t "$file.part" 2>/dev/null || ! gzip -dc "$file.part" | tail -c 300 | grep -q 'PostgreSQL database dump complete'; then
    say "the database dump is incomplete"; rm -f "$file.part"; return 1
  fi
  mv "$file.part" "$file"
  put "$file" "daily/db/keencares-$STAMP.sql.gz" || { rm -f "$file"; return 1; }
  if [ "$MONTHLY" = 1 ]; then put "$file" "monthly/db/keencares-$STAMP.sql.gz" || { rm -f "$file"; return 1; }; fi
  rm -f "$file"
}

pictures_dir() {
  [ -n "${KC_R2_PICTURES_DIR:-}" ] && { echo "$KC_R2_PICTURES_DIR"; return; }
  docker inspect -f '{{range .Mounts}}{{if eq .Destination "/server/static"}}{{.Source}}{{end}}{{end}}' "$BACKEND" 2>/dev/null
}

backup_pictures() {
  local src state="$WORK/pictures.sent" count file
  src=$(pictures_dir)
  [ -n "$src" ] && [ -d "$src" ] || { say "cannot find the pictures folder (the volume mounted at /server/static in $BACKEND)"; return 1; }
  count=$(find "$src" -type f | wc -l | tr -d ' ')
  # send them when this is the 1st, when nothing was sent yet or it was a week ago, when a file was added or changed, or one was deleted
  if [ "$MONTHLY" != 1 ] && [ -f "$state" ] && [ "$(cat "$state")" = "$count" ] \
     && [ -z "$(find "$state" -mtime +"$((PICTURES_EVERY_DAYS - 1))" 2>/dev/null)" ] \
     && [ -z "$(find "$src" -type f -newer "$state" | head -1)" ]; then
    say "pictures unchanged since the last copy ($count files): not sent again"; return 0
  fi
  file="$WORK/pictures-$STAMP.tgz"
  tar -czf "$file.part" -C "$src" . 2>"$WORK/tar.err" || { say "packing the pictures failed: $(head -c 300 "$WORK/tar.err")"; rm -f "$file.part"; return 1; }
  mv "$file.part" "$file"
  put "$file" "daily/pictures/pictures-$STAMP.tgz" || { rm -f "$file"; return 1; }
  if [ "$MONTHLY" = 1 ]; then put "$file" "monthly/pictures/pictures-$STAMP.tgz" || { rm -f "$file"; return 1; }; fi
  rm -f "$file"
  echo "$count" > "$state"
}

run_backup() {
  need_key || { tell_owner "KeenCares off-site backup did not run: the R2 key is not set on the server ($CONF)."; exit 1; }
  mkdir -p "$WORK" && chmod 700 "$WORK" || { say "cannot write to $WORK"; exit 1; }
  if command -v flock >/dev/null; then exec 9>"$WORK/.lock"; flock -n 9 || { say "another backup is running"; exit 0; }; fi
  STAMP="${KC_R2_STAMP:-$(NOW_DHAKA +%Y%m%d-%H%M)}"
  MONTHLY="${KC_R2_MONTHLY:-$([ "$(NOW_DHAKA +%d)" = 01 ] && echo 1 || echo 0)}"
  local failed=()
  say "==> backing up $APP to R2 bucket $R2_BUCKET$([ "$MONTHLY" = 1 ] && echo ' (with the monthly copy)')"
  backup_db || failed+=("database")
  backup_pictures || failed+=("pictures")
  if [ "${#failed[@]}" -gt 0 ]; then
    say "==> FAILED: ${failed[*]}"
    tell_owner "KeenCares off-site backup FAILED tonight (${failed[*]}). The shop is not affected. On the server: tail /var/log/keencares-r2-backup.log"
    exit 1
  fi
  date '+%F %T %z' > "$WORK/last-ok"
  say "==> done"
}

case "${1:-run}" in
  run) run_backup ;;
  check)
    need_key || exit 1
    t=$(mktemp); echo "keencares backup check $(date)" > "$t"
    if put "$t" "check/$(hostname)" && s3 DELETE "check/$(hostname)" -o /dev/null; then rm -f "$t"; say "R2 bucket $R2_BUCKET: write, read back and delete all work"
    else rm -f "$t"; say "R2 check failed: look at the account id, the key (Object Read & Write) and that it covers the bucket $R2_BUCKET"; exit 1; fi ;;
  setkey)
    [ -f "$CONF" ] || { echo "run '$0 install' first"; exit 1; }
    echo "Paste each value from the Cloudflare page (R2 > API token > \"Use the following credentials for S3 clients\") and press Enter."
    read -rp "Access Key ID: " k; k="${k//[[:space:]]/}"
    read -rsp "Secret Access Key (nothing shows while you paste): " sk; echo; sk="${sk//[[:space:]]/}"
    [[ "$k" =~ ^[0-9a-f]{32}$ ]] || { echo "That Access Key ID does not look right (it is 32 letters and digits). Nothing was saved."; exit 1; }
    [[ "$sk" =~ ^[0-9a-f]{64}$ ]] || { echo "That Secret Access Key does not look right (it is 64 letters and digits). Nothing was saved."; exit 1; }
    tmp="$CONF.new"; (umask 077; grep -vE '^(R2_ACCESS_KEY_ID|R2_SECRET_ACCESS_KEY)=' "$CONF" > "$tmp"; printf 'R2_ACCESS_KEY_ID=%s\nR2_SECRET_ACCESS_KEY=%s\n' "$k" "$sk" >> "$tmp")
    mv "$tmp" "$CONF"; chmod 600 "$CONF"; unset k sk
    echo "Saved. Testing it now..."
    exec "$0" check ;;
  status)
    if [ -f "$WORK/last-ok" ]; then say "last good backup: $(cat "$WORK/last-ok")"; else say "no good backup recorded yet in $WORK"; fi ;;
  list)
    need_key || exit 1
    token=""
    while :; do
      q="list-type=2&prefix=$(urlenc "${2:-}")"; [ -n "$token" ] && q="continuation-token=$(urlenc "$token")&$q"
      xml=$(s3 GET "?$q") || exit 1
      printf '%s' "$xml" | grep -o '<Contents>.*</Contents>' | sed 's#</Contents>#\n#g' | sed -n 's#.*<Key>\([^<]*\)</Key>.*<Size>\([0-9]*\)</Size>.*#\1 \2#p' |
        while read -r k s; do printf '%-60s %s\n' "$k" "$(human "$s")"; done
      token=$(printf '%s' "$xml" | sed -n 's#.*<NextContinuationToken>\([^<]*\)</NextContinuationToken>.*#\1#p')
      [ -n "$token" ] || break
    done ;;
  fetch)
    need_key || exit 1
    [ -n "${2:-}" ] && [ -n "${3:-}" ] || { echo "usage: $0 fetch <key> <file>"; exit 2; }
    s3 GET "$2" -o "$3" && say "saved $2 to $3" ;;
  install)
    src="$(cd "$(dirname "$0")" && pwd)/$(basename "$0")"
    install -m 700 "$src" /usr/local/bin/keencares-r2-backup
    mkdir -p "$(dirname "$CONF")" && chmod 700 "$(dirname "$CONF")"
    if [ ! -f "$CONF" ]; then
      (umask 077; printf 'R2_ACCOUNT_ID=\nR2_ACCESS_KEY_ID=\nR2_SECRET_ACCESS_KEY=\nR2_BUCKET=keencares-backups\n' > "$CONF")
      say "made $CONF: fill in the three empty lines"
    fi
    chmod 600 "$CONF"
    # 03:30 in Dhaka (UTC+6, no summer time) in the server's own clock
    off=$(date +%z); sign=${off:0:1}; oh=$((10#${off:1:2})); om=$((10#${off:3:2})); [ "$sign" = - ] && { oh=$((-oh)); om=$((-om)); }
    mins=$(( ( (3 * 60 + 30) - 6 * 60 + oh * 60 + om + 24 * 60 ) % (24 * 60) ))
    printf '# off-site backup to Cloudflare R2, 03:30 Dhaka (deploy/r2-backup.sh)\n%d %d * * * root /usr/local/bin/keencares-r2-backup >> /var/log/keencares-r2-backup.log 2>&1\n' \
      $((mins % 60)) $((mins / 60)) > /etc/cron.d/keencares-r2-backup
    chmod 644 /etc/cron.d/keencares-r2-backup
    say "installed: /usr/local/bin/keencares-r2-backup, cron at $((mins / 60)):$(printf %02d $((mins % 60))) server time (03:30 Dhaka)" ;;
  *) echo "usage: $0 [run|check|setkey|status|list [prefix]|fetch <key> <file>|install]"; exit 2 ;;
esac
