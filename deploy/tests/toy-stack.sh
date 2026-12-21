#!/usr/bin/env bash
# Tests the deploy script's backup, last-good tagging and rollback on a TOY Docker Compose stack (an nginx "backend" whose /health
# answers only in good versions, and a Postgres), because a rollback cannot be tried on the real server. Needs Docker; takes about a minute.
# Run:  bash deploy/tests/toy-stack.sh
set -uo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
W=$(mktemp -d); PORT=18088
export APP=kctoy TARGET=production SHA=abcdef1234567890
export KC_COMPOSE_DIR="$W/stack" KC_BACKUP_DIR="$W/backups" KC_LOG="$W/deploy.log" KC_SERVICES=backend KC_KEEP_BACKUPS=3
# like the real checks, this one waits for a container that has only just started (up to 10 s), then gives up
export KC_CHECK_CMD="for i in \$(seq 1 10); do curl -fs -m 2 localhost:$PORT/health && exit 0; sleep 1; done; exit 1"
fails=0
ok()   { echo "  ok    $*"; }
bad()  { echo "  FAIL  $*"; fails=$((fails + 1)); }
expect() { local what="$1"; shift; if "$@"; then ok "$what"; else bad "$what"; fi; }
expect_fail() { local what="$1"; shift; if "$@" >/dev/null 2>&1; then bad "$what"; else ok "$what"; fi; }

cleanup() { ( cd "$W/stack" 2>/dev/null && docker compose -p kctoy -f docker-compose.dokploy.yml down -v >/dev/null 2>&1 ); docker rmi -f kctoy-backend:good kctoy-backend:latest >/dev/null 2>&1; rm -rf "$W"; }
trap cleanup EXIT

mkdir -p "$W/stack/backend"
cat > "$W/stack/backend/Dockerfile" <<'DF'
FROM nginx:alpine
ARG VERSION
# only the good versions have a /health page: v2 is the broken release
RUN if [ "$VERSION" != v2 ]; then echo "ok $VERSION" > /usr/share/nginx/html/health; fi && echo "$VERSION" > /usr/share/nginx/html/version
DF
cat > "$W/stack/docker-compose.dokploy.yml" <<YML
services:
  backend:
    build: { context: ./backend, args: { VERSION: "\${VERSION:-v1}" } }
    ports: ["$PORT:80"]
  postgres:
    image: postgres:16-alpine
    environment: { POSTGRES_USER: medusa, POSTGRES_PASSWORD: x, POSTGRES_DB: medusa }
YML
up() { ( cd "$W/stack" && VERSION="$1" docker compose -p kctoy -f docker-compose.dokploy.yml up -d --build >/dev/null 2>&1 ); }
waitfor() { for _ in $(seq 1 40); do eval "$1" >/dev/null 2>&1 && return 0; sleep 1; done; return 1; }
version() { curl -s -m 5 "localhost:$PORT/version" | tr -d '\n'; }

# the script under test: sourcing it only defines the functions
# shellcheck disable=SC1091
source "$HERE/../dokploy-deploy.sh"

echo "1. a healthy v1 is running; remember it as the last good one"
up v1; expect "v1 answers" waitfor 'run_checks'
expect "tag_good succeeds" tag_good
expect "the :good image exists" sh -c 'docker image inspect kctoy-backend:good >/dev/null 2>&1'

echo "2. database backup (kept 3 deep)"
# the postgres image first runs a temporary server (unix socket only) to initialise, stops it, then starts the real one: ask over TCP, which
# only the real one answers, and make sure a query works
waitfor 'docker exec kctoy-postgres-1 pg_isready -h 127.0.0.1 -U medusa && docker exec kctoy-postgres-1 psql -h 127.0.0.1 -U medusa -d medusa -c "select 1"'
docker exec kctoy-postgres-1 psql -U medusa -d medusa -c "create table t(v text); insert into t values ('hello-backup');" >/dev/null
# a real dump is bigger than the 1000-byte sanity limit: pad the table
docker exec kctoy-postgres-1 psql -U medusa -d medusa -c "create table pad as select md5(g::text) as m from generate_series(1,400) g;" >/dev/null
expect "backup_db succeeds" backup_db
newest=$(ls -1t "$KC_BACKUP_DIR"/production-*.sql.gz | head -1)
expect "the dump contains the row" bash -c "gzip -dc '$newest' | grep -q hello-backup"
for _ in 1 2 3 4 5; do sleep 1; backup_db >/dev/null; done
# kept by age, not only by count: six backups made within seconds are all young, so all six stay even though only the newest 3 are "protected"
expect "young backups are kept even beyond the newest 3 (age, not count)" test "$(ls -1 "$KC_BACKUP_DIR"/production-*.sql.gz | wc -l | tr -d ' ')" = 6
# the three oldest become 20 days old (GNU date on Linux, BSD date on a Mac)
old_stamp=$(date -d '20 days ago' +%Y%m%d%H%M 2>/dev/null || date -v-20d +%Y%m%d%H%M)
for f in $(ls -1tr "$KC_BACKUP_DIR"/production-*.sql.gz | head -3); do touch -t "$old_stamp" "$f"; done
sleep 1; backup_db >/dev/null
expect "old backups beyond the newest 3 are removed, the rest stay" test "$(ls -1 "$KC_BACKUP_DIR"/production-*.sql.gz | wc -l | tr -d ' ')" = 4
expect_fail "a missing database is refused" bash -c "APP=nope; source '$HERE/../dokploy-deploy.sh'; backup_db"

echo "2b. restoring a backup (the documented gunzip | psql into the existing database does not work; restore-dokploy.sh does)"
newest=$(ls -1t "$KC_BACKUP_DIR"/production-*.sql.gz | head -1)
RESTORE="$HERE/../restore-dokploy.sh"
export KC_APP=kctoy KC_RESTORE_HEALTH_CMD="curl -fs -m 3 localhost:$PORT/health"
expect_fail "without --yes it refuses" bash "$RESTORE" production "$newest"
expect_fail "a missing file is refused" bash "$RESTORE" production "$KC_BACKUP_DIR/nope.sql.gz" --yes
echo "not a gzip" > "$W/bad.sql.gz"
expect_fail "a file that is not a gzip is refused before anything is touched" bash "$RESTORE" production "$W/bad.sql.gz" --yes
expect_fail "an unknown stack is refused" bash "$RESTORE" prod "$newest" --yes
# the plain way fails: the tables already exist
expect_fail "the old documented way (psql into the existing database) leaves errors" bash -c "gzip -dc '$newest' | docker exec -i kctoy-postgres-1 psql -U medusa -d medusa -v ON_ERROR_STOP=1 -q"
# change the data, then restore: the row from the backup is back and the change is gone
docker exec kctoy-postgres-1 psql -U medusa -d medusa -c "delete from t; insert into t values ('changed-after-backup');" >/dev/null
expect "restore succeeds and the backend answers again" bash "$RESTORE" production "$newest" --yes
expect "the backed-up row is back" test "$(docker exec kctoy-postgres-1 psql -U medusa -d medusa -tA -c "select v from t")" = "hello-backup"
expect "a copy of the data before the restore was kept" test "$(ls -1 "$KC_BACKUP_DIR"/pre-restore-production-*.sql.gz | wc -l | tr -d ' ')" -ge 1
expect "and it holds what the database had just before" bash -c "gzip -dc \"\$(ls -1t '$KC_BACKUP_DIR'/pre-restore-production-*.sql.gz | head -1)\" | grep -q changed-after-backup"
unset KC_APP KC_RESTORE_HEALTH_CMD

echo "3. a broken v2 is deployed: the checks must fail"
up v2; sleep 2
expect_fail "the checks fail on v2" run_checks
expect "v2 is what is running" test "$(version)" = v2

echo "4. rollback to the last good images"
PURGE_ON_RB="$W/purge-on-rollback"; : > "$PURGE_ON_RB"
expect "rollback succeeds" env KC_PURGE_CMD="echo purged >> $PURGE_ON_RB" bash -c "source '$HERE/../dokploy-deploy.sh'; rollback"
expect "a rollback purges Cloudflare (it may hold pages of the build that was taken away)" test "$(wc -l < "$PURGE_ON_RB" | tr -d ' ')" = 1
expect "the checks pass again" run_checks
expect "v1 is running again" test "$(version)" = v1

echo "5. a good v3 is deployed: it becomes the new last good, and a rollback keeps it"
up v3; expect "v3 answers" waitfor 'run_checks'
tag_good >/dev/null
rollback >/dev/null; expect "rollback after a good deploy stays on v3" test "$(version)" = v3

echo "6. nothing remembered: a rollback refuses and leaves the stack alone"
docker rmi -f kctoy-backend:good >/dev/null 2>&1
expect_fail "rollback refuses without a last-good image" rollback
expect "the stack still runs v3" test "$(version)" = v3

echo "6a. on a good deploy the Cloudflare purge comes before the seeds and the warm-up (they can take 15 minutes)"
expect "purge_cdn is called before post_deploy in the success path" python3 - "$HERE/../dokploy-deploy.sh" <<'PY'
import sys, re
t = open(sys.argv[1]).read()
block = t[t.index("if run_checks; then"):]
block = block[:block.index("exit 0")]
p, r = block.find("purge_cdn"), block.find("post_deploy")
sys.exit(0 if 0 <= p < r else 1)
PY

echo "6b. the one-time seeds: every one runs in the backend container, and a failing one never fails the deploy"
SEED_LOG="$W/seeds"; : > "$SEED_LOG"
docker() { if [ "$1" = exec ]; then echo "$*" >> "$SEED_LOG"; case "$*" in *seed-winter*) echo "boom"; return 1 ;; esac; echo "added"; return 0; else command docker "$@"; fi; }
KC_SEED_TIMEOUT="" run_seeds >"$W/seeds.out" 2>&1; seed_rc=$?
expect "run_seeds returns 0 even when one seed failed" test "$seed_rc" = 0
expect "three seeds were run" test "$(wc -l < "$SEED_LOG" | tr -d ' ')" = 3
expect "each goes to the app's backend container" test "$(grep -c '^exec kctoy-backend-1 npx medusa exec ./src/scripts/seed-' "$SEED_LOG")" = 3
expect "the hero picture seed is among them" grep -q 'seed-hero-pictures.js' "$SEED_LOG"
expect "the placeholder banner seeds are NOT run" test "$(grep -c 'seed-posters\|seed-banner-slots' "$SEED_LOG")" = 0
expect "the failed one is reported" grep -q 'seed-winter: did not finish' "$W/seeds.out"
unset -f docker

echo "6c. warming the image cache: it runs, and it never fails the deploy"
WARM_LOG="$W/warm"; : > "$WARM_LOG"
KC_WARM_CMD="echo warmed >> $WARM_LOG" warm_cache >/dev/null 2>&1; warm_rc=$?
expect "warm_cache runs its command and returns 0" test "$warm_rc" = 0 -a "$(wc -l < "$WARM_LOG" | tr -d ' ')" = 1
KC_COMPOSE_DIR="$W/empty-stack" warm_cache >"$W/warm.out" 2>&1; warm_rc=$?
expect "with no SHOP_DOMAIN it does nothing and returns 0" test "$warm_rc" = 0
expect "and says so" grep -q "nothing to warm" "$W/warm.out"
mkdir -p "$W/warm-stack"; echo "SHOP_DOMAIN=shop.test" > "$W/warm-stack/.env"
CURL_LOG="$W/warm-curl"; : > "$CURL_LOG"
curl() { echo "$*" >> "$CURL_LOG"; }
KC_COMPOSE_DIR="$W/warm-stack" warm_cache >"$W/warm2.out" 2>&1; warm_rc=$?
unset -f curl
expect "with a shop it asks for the sitemap (so the first search engine request is not the slow one)" grep -q 'https://shop.test/sitemap.xml' "$CURL_LOG"
expect "and still returns 0" test "$warm_rc" = 0

echo "6d. purging Cloudflare's cache: it runs only with the zone and token, and it never fails the deploy"
PURGE_LOG="$W/purge"; : > "$PURGE_LOG"
KC_PURGE_CMD="echo purged >> $PURGE_LOG" purge_cdn >/dev/null 2>&1; purge_rc=$?
expect "purge_cdn runs its command and returns 0" test "$purge_rc" = 0 -a "$(wc -l < "$PURGE_LOG" | tr -d ' ')" = 1
KC_COMPOSE_DIR="$W/empty-stack" purge_cdn >"$W/purge.out" 2>&1; purge_rc=$?
expect "with no zone and token it does nothing and returns 0" test "$purge_rc" = 0
expect "and says so" grep -q "not purged" "$W/purge.out"
mkdir -p "$W/cf-stack"; printf 'CF_ZONE_ID=zone123\nCF_API_TOKEN=secret-token-xyz\n' > "$W/cf-stack/.env"
curl() { echo '{"success":false,"errors":[{"message":"Invalid request headers"}]}'; }   # the Cloudflare API, answering "no"
KC_COMPOSE_DIR="$W/cf-stack" purge_cdn >"$W/purge2.out" 2>&1; purge_rc=$?
expect "with zone and token but an API that says no, it still returns 0" test "$purge_rc" = 0
expect "and reports that it did not succeed" grep -q "did not report success" "$W/purge2.out"
expect "and the token is never printed" test "$(grep -c secret-token-xyz "$W/purge2.out")" = 0
curl() { echo '{"result":{"id":"x"},"success":true,"errors":[],"messages":[]}'; }
KC_COMPOSE_DIR="$W/cf-stack" purge_cdn >"$W/purge3.out" 2>&1; purge_rc=$?
expect "with the API saying yes it reports the purge" grep -q "purged" "$W/purge3.out"
# hand-typed lines: leading space, export, spaces around the equals sign, quotes and a Windows line end all still count
mkdir -p "$W/cf-loose"; printf '  export CF_ZONE_ID = "zone123"\r\nCF_API_TOKEN="secret-token-xyz"\r\n' > "$W/cf-loose/.env"
KC_COMPOSE_DIR="$W/cf-loose" purge_cdn >"$W/purge4.out" 2>&1; purge_rc=$?
expect "a loosely written zone and token are still found" grep -q "purged" "$W/purge4.out"
# one missing: it names what it did see (names only), never a value
mkdir -p "$W/cf-misspelt"; printf 'CF_ZONE_ID=zone123\nCLOUDFLARE_API_TOKEN=secret-token-xyz\nCF_API_TOKEN_OLD=secret-token-xyz\n' > "$W/cf-misspelt/.env"
KC_COMPOSE_DIR="$W/cf-misspelt" purge_cdn >"$W/purge5.out" 2>&1; purge_rc=$?
expect "with the token misspelt it still returns 0 and does not purge" test "$purge_rc" = 0 -a "$(grep -c "purging Cloudflare" "$W/purge5.out")" = 0
expect "and lists the CF and CLOUDFLARE names it saw" grep -q "CF_API_TOKEN_OLD CF_ZONE_ID CLOUDFLARE_API_TOKEN" "$W/purge5.out"
expect "and never prints a value" test "$(grep -c -e secret-token-xyz -e zone123 "$W/purge5.out")" = 0
unset -f curl

echo "6e. the seeds and the warm-up go on in the background, so the deploy ends when the shop is checked"
run_seeds() { sleep 2; echo "    seed-x: ok"; echo seeds >> "$W/post"; if { true >&9; } 2>/dev/null; then echo open > "$W/fd9"; else echo closed > "$W/fd9"; fi; }
warm_cache() { echo warm >> "$W/post"; }
: > "$W/post"; : > "$KC_LOG"
exec 9>"$W/fake.lock"   # the deploy's lock file, as main() holds it
t0=$(date +%s); post_deploy >"$W/post.out" 2>&1; post_rc=$?; t1=$(date +%s)
expect "post_deploy returns 0 at once, not after the 2 s the seeds take" test "$post_rc" = 0 -a "$((t1 - t0))" -le 1
expect "it says the steps go on in the background" grep -q "in the background" "$W/post.out"
expect "nothing has finished yet" test ! -s "$W/post"
expect "later both ran, the seeds first" waitfor "test \"\$(tr '\\n' ' ' < $W/post)\" = 'seeds warm '"
expect "and their lines (and the end) went in the deploy log, not to the caller" waitfor "grep -q 'seed-x: ok' $KC_LOG && grep -q 'background steps finished' $KC_LOG"
expect "the deploy lock (fd 9) is not inherited by the background steps, so the next deploy is not held up" test "$(cat "$W/fd9")" = closed
exec 9>&-
expect "the caller's output has none of them" test "$(grep -c 'seed-x' "$W/post.out")" = 0
: > "$W/post"
KC_POST_BACKGROUND=0 post_deploy >/dev/null 2>&1
expect "KC_POST_BACKGROUND=0 runs both in line" test "$(tr '\n' ' ' < "$W/post")" = "seeds warm "
source "$HERE/../dokploy-deploy.sh"   # the real run_seeds and warm_cache again

echo "7. the whole deploy, with stand-ins for only the Dokploy parts (its database and its webhook)"
export KC_LOCK_DIR="$W" KC_APP=kctoy
echo d1 > "$W/dep"; echo done > "$W/status"; : > "$W/triggers"
flock() { return 0; }
dokploy_sql() { # canned answers for the queries the script sends to Dokploy's own database
  case "$1" in
    *refreshToken*) echo "cid1|tok1|main" ;;
    *"select count(*)"*) echo 0 ;;
    *ilike*) : ;;
    *"select status"*) cat "$W/status" ;;
    *logPath*) echo "" ;;
    *errorMessage*) echo "stub error" ;;
    *"order by"*) cat "$W/dep" ;;
  esac
}
docker() {
  case "$1" in
    ps) echo dokploy-postgres-1 ;;
    exec) if [ "$2" = dokploy-postgres-1 ]; then dokploy_sql "${*: -1}"; else command docker "$@"; fi ;;
    *) command docker "$@" ;;
  esac
}
curl() { # Dokploy's deploy webhook: "building" means bringing the toy stack up in the version TRIGGER_VERSION
  case "$*" in
    *localhost:3000/api/deploy/compose*) echo trigger >> "$W/triggers"; up "${TRIGGER_VERSION:-v3}"; echo d2 > "$W/dep"
      local out=""; while [ $# -gt 0 ]; do [ "$1" = "-o" ] && out="$2"; shift; done; echo '{"ok":true}' > "$out"; echo 200 ;;
    *) command curl "$@" ;;
  esac
}
runmain() { # run the script's main(); print its output indented when it did not exit 0 (so a failure explains itself); echo the exit code
  ( main "$@" ) >"$W/main.out" 2>&1; local r=$?
  if [ "$r" != 0 ] || [ -n "${TOY_VERBOSE:-}" ]; then sed 's/^/      | /' "$W/main.out" >&2; fi
  echo "$r"
}
fresh() { echo d1 > "$W/dep"; echo done > "$W/status"; : > "$W/triggers"; }

echo "  a) a good deploy (v4)"
fresh; TRIGGER_VERSION=v4 rc=$(runmain "production abcdef1234567890abcdef1234567890abcdef12")
expect "exits 0" test "$rc" = 0
expect "a backup was taken first" sh -c "grep -q 'database backed up' '$W/main.out'"
expect "Dokploy was asked once" test "$(wc -l < "$W/triggers" | tr -d ' ')" = 1
expect "v4 is running" test "$(version)" = v4
expect "v4 became the last good image" sh -c "grep -q 'remembered the running images' '$W/main.out'"

echo "  b) a bad deploy (v2 has no /health): checks fail, it rolls back by itself"
fresh; TRIGGER_VERSION=v2 rc=$(runmain "production abcdef1234567890abcdef1234567890abcdef12")
expect "exits 1 (the run turns red)" test "$rc" = 1
expect "says it rolled back" sh -c "grep -q 'ROLLED BACK' '$W/main.out'"
expect "the shop is on the last good version again (v4)" test "$(version)" = v4

echo "  c) the build fails: the running stack is not touched"
fresh; echo error > "$W/status"; TRIGGER_VERSION=v5 rc=$(runmain "production abcdef1234567890abcdef1234567890abcdef12")
expect "exits 1" test "$rc" = 1
expect "says the running stack was not touched" sh -c "grep -q 'was not touched' '$W/main.out'"

echo "  d) no database to back up: no deploy at all"
fresh; docker rm -f kctoy-postgres-1 >/dev/null 2>&1; : > "$W/triggers"
rc=$(runmain "production abcdef1234567890abcdef1234567890abcdef12")
expect "exits 1" test "$rc" = 1
expect "Dokploy was never asked" test "$(wc -l < "$W/triggers" | tr -d ' ')" = 0
expect "says why" sh -c "grep -q 'no backup, so no deploy' '$W/main.out'"

echo "  e) the manual commands"
rc=$(runmain "production rollback"); expect "rollback command exits 0" test "$rc" = 0
rc=$(runmain "production status"); expect "status command exits 0 and lists the last good image" sh -c "test $rc = 0 && grep -q 'last good backend image' '$W/main.out'"
rc=$(runmain "elsewhere"); expect "an unknown stack is refused (exit 2)" test "$rc" = 2
: > "$W/triggers"
rc=$(runmain "production rolback"); expect "a typo like 'rolback' is refused (exit 2), not read as a commit" test "$rc" = 2
rc=$(runmain "production abcdef1 frobnicate"); expect "an unknown option is refused (exit 2)" test "$rc" = 2
expect "neither asked Dokploy for a build" test "$(wc -l < "$W/triggers" | tr -d ' ')" = 0

echo
if [ "$fails" = 0 ]; then echo "toy stack: all checks passed"; else echo "toy stack: $fails FAILED"; exit 1; fi
