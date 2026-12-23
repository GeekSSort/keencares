#!/usr/bin/env bash
# kc-deploy-interface: 2   (the entry script runs this file for rollback / status / backup only if this line is here; an older script would read
#                             those words as a commit label and start a deploy instead)
# What the GitHub Actions key may do on the Dokploy server, and nothing else. It is run through deploy/deploy-entry.sh (installed once on
# the server), which fetches THIS file as it is at the commit being deployed, so the deploy logic always matches the code it deploys.
#
#   <stack> [<commit>]            deploy: back up the database (production), ask Dokploy to rebuild the stack from its branch, wait for
#                                 its verdict, check the shop, and if the checks fail switch back to the last good images
#   <stack> [<commit>] nowait     only ask Dokploy to rebuild; do not wait, check or roll back
#   <stack> rollback              switch the stack back to the last good images (no rebuild) and check it
#   <stack> status                the last good images, the newest backups and the end of the deploy log
#   <stack> backup                just back up the database
# <stack> is "production" or "staging". The key gets no shell. Exit 0 only when the stack was deployed AND the checks passed.
#
# How the rollback works (nothing is rebuilt): every successful deploy tags the running backend and storefront images as `:good`. Dokploy
# builds images named <app>-<service>; a rollback tags `:good` as `:latest` and runs `docker compose up -d --no-build`. A migration the
# new version ran stays in the database, so keep migrations additive; the backup taken before the deploy is the way back if one is not.
#
# Install once, as root (see deploy/DOKPLOY.md, "Automatic deploys"):
#   install -m 755 deploy/deploy-entry.sh /usr/local/bin/keencares-dokploy-deploy
#   echo 'restrict,command="/usr/local/bin/keencares-dokploy-deploy" ssh-ed25519 AAAA... keencares-github-actions' >> ~/.ssh/authorized_keys
set -uo pipefail

# --- settings (the KC_* ones are overridden by the tests, never by the key: a forced ssh command cannot set the environment)
LOG="${KC_LOG:-/var/log/keencares-deploy.log}"
BACKUP_DIR="${KC_BACKUP_DIR:-/var/backups/keencares}"
KEEP_BACKUPS="${KC_KEEP_BACKUPS:-7}"
# a backup is kept when it is one of the newest KEEP_BACKUPS OR younger than KEEP_DAYS: counting deploys alone left nothing older than a few hours
# after a busy day of deploys (seven deploys in an afternoon pushed out every backup from the days before)
KEEP_DAYS="${KC_KEEP_DAYS:-14}"
SERVICES="${KC_SERVICES:-backend storefront}"
COMPOSE_FILE_NAME="${KC_COMPOSE_FILE:-docker-compose.dokploy.yml}"

# --- the pieces (functions, so the tests can call them on a toy stack)
say() { echo "$@"; }

compose_dir() { echo "${KC_COMPOSE_DIR:-/etc/dokploy/compose/$APP/code}"; }
img() { echo "$APP-$1"; }   # the image Dokploy's compose build gives a service: <project>-<service>

have_good() { local s; for s in $SERVICES; do docker image inspect "$(img "$s"):good" >/dev/null 2>&1 || return 1; done; }

# remember the images that are running now as the last good ones
tag_good() {
  local s id
  for s in $SERVICES; do
    id=$(docker inspect -f '{{.Image}}' "$APP-$s-1" 2>/dev/null) || id=""
    [ -n "$id" ] || { say "    (no running $s container, its image is not remembered)"; return 1; }
    docker tag "$id" "$(img "$s"):good" || return 1
  done
  say "==> remembered the running images as the last good ones"
}

# One-time data that ships with the code (articles, banners, the hero picture). Dokploy only starts the backend (migrate + start), so
# this is where the seeds run, once the new version is up and answering. Each step records its name in store.metadata.kc_seeded, so it
# runs once per database and never touches what the owner changed since; running them every deploy is therefore harmless. A failing
# seed is reported and skipped: it must never turn a good deploy into a failed one (and so never into a rollback).
# NOT in the list on purpose: seed-posters and seed-banner-slots add placeholder banners the owner never asked for (issue #203); run them by hand if a new shop wants them
SEEDS="${KC_SEEDS:-seed-blog seed-winter seed-hero-pictures}"
run_seeds() {
  local s out rc t="${KC_SEED_TIMEOUT-timeout 300}"
  say "==> one-time data (each step runs once per database)"
  for s in $SEEDS; do
    out=$($t docker exec "$APP-backend-1" npx medusa exec "./src/scripts/$s.js" 2>&1); rc=$?
    if [ "$rc" -eq 0 ]; then say "    $s: ok"; else say "    $s: did not finish (exit $rc), the deploy is not affected"; fi
    [ -n "$out" ] && echo "$out" | tail -n 3 | cut -c1-200 | sed 's/^/      /'
  done
  return 0
}

# Warm Next's image cache right after a deploy. The first request for a picture size is slow (3 to 6 seconds: the server fetches the photo and encodes
# it to AVIF), and it was the visitor who paid for it. This asks for the pictures of the home page, the store, the blog and the first categories at the
# phone-sized widths, so a visitor gets a copy that already exists. It also asks for /sitemap.xml once: the storefront builds that list on the first
# request after a start (a few seconds on the live shop, #309) and keeps it for an hour, so search engines should not be the ones to wait for it.
# Never fails the deploy.
warm_cache() {
  if [ -n "${KC_WARM_CMD:-}" ]; then bash -c "$KC_WARM_CMD"; return 0; fi
  local ENVF SHOP cats pages urls n
  ENVF="$(compose_dir)/.env"
  SHOP=$(grep -E "^SHOP_DOMAIN=" "$ENVF" 2>/dev/null | head -1 | cut -d= -f2- | tr -d '"')
  [ -n "$SHOP" ] || { say "    (no SHOP_DOMAIN, so there is nothing to warm)"; return 0; }
  say "==> warming the sitemap and the image cache (home, store, blog, the first categories)"
  get() { curl -sk -m 40 --compressed --resolve "$SHOP:443:127.0.0.1" "https://$SHOP$1" 2>/dev/null; }
  get /sitemap.xml >/dev/null || true
  cats=$(get / | grep -oE 'href="/categories/[a-z0-9-]+"' | sort -u | head -4 | sed 's/href="//; s/"//')
  pages="/ /store /blog /winter /categories $cats"
  urls=$(for p in $pages; do get "$p" | grep -oE '/_next/image\?url=[^" ]+' | sed 's/&amp;/\&/g'; done | grep -E '&w=(256|384|640|828)&' | sort -u | head -"${KC_WARM_MAX:-150}")
  n=$(printf '%s\n' "$urls" | grep -c . || true)
  printf '%s\n' "$urls" | xargs -P 3 -I{} curl -sk -m 40 -o /dev/null -H 'Accept: image/avif,image/webp,*/*' --resolve "$SHOP:443:127.0.0.1" "https://$SHOP{}" 2>/dev/null || true
  say "    asked for $n pictures"
  return 0
}

# What follows a good deploy (the one-time data scripts, then the cache warm-up) has nothing to do with whether the deploy is good: the shop is already
# up and checked. It took 1 to 3 minutes on staging and about 11 on production (150 pictures encoded to AVIF on a busy server) while the workflow, and
# the person watching it, waited. So it runs in the background, detached, its lines going on in the deploy log, and the deploy ends when the shop is
# checked. Both steps already never fail a deploy. A deploy that starts while the last one's background steps still run only makes a seed say it did
# not finish (its container was replaced); a seed runs once per database, so the next deploy does it. KC_POST_BACKGROUND=0 runs them in line (the tests).
post_deploy() {
  if [ "${KC_POST_BACKGROUND:-1}" != 1 ]; then run_seeds; warm_cache; return 0; fi
  say "==> one-time data and the cache warm-up go on in the background (the shop is already up); their lines follow in $LOG"
  (
    trap '' HUP
    run_seeds
    warm_cache
    say "==> background steps finished"
  ) >>"$LOG" 2>&1 </dev/null 9>&- &   # 9 is the deploy lock: it must not stay held while these run, or the next deploy waits for them
  disown 2>/dev/null || true
  return 0
}

# Purge Cloudflare's cache right after a deploy, but only when CF_ZONE_ID and CF_API_TOKEN are in the stack's environment (Dokploy). Cloudflare may
# keep a public page for up to about two minutes (one fresh plus the stale-while-revalidate window, deploy/CLOUDFLARE-CACHE.md), and that page names
# script files of the build that was just replaced. The token needs only "Zone > Cache Purge". Never fails the deploy: without it the pages expire
# by themselves.
purge_cdn() {
  if [ -n "${KC_PURGE_CMD:-}" ]; then bash -c "$KC_PURGE_CMD"; return 0; fi
  local ENVF ZONE TOKEN out seen
  ENVF="$(compose_dir)/.env"
  # tolerant of what a hand-typed line may carry: leading spaces, "export", spaces around "=", quotes and a Windows line end
  cf_val() { grep -E "^[[:space:]]*(export[[:space:]]+)?$1[[:space:]]*=" "$ENVF" 2>/dev/null | head -1 | cut -d= -f2- | tr -d "\"'\r" | sed -E 's/^[[:space:]]+//; s/[[:space:]]+$//'; }
  ZONE=$(cf_val CF_ZONE_ID); TOKEN=$(cf_val CF_API_TOKEN)
  if [ -z "$ZONE" ] || [ -z "$TOKEN" ]; then
    # names only, never values: shows whether the variable is missing, misspelt or in another place
    seen=$(grep -oE "^[[:space:]]*(export[[:space:]]+)?(CF|CLOUDFLARE)[A-Za-z0-9_]*" "$ENVF" 2>/dev/null | sed -E 's/^[[:space:]]*(export[[:space:]]+)?//' | sort -u | tr '\n' ' ')
    say "    (no CF_ZONE_ID and CF_API_TOKEN in the stack's environment, so Cloudflare's cache is not purged; names starting CF or CLOUDFLARE in that .env: ${seen:-none})"
    return 0
  fi
  say "==> purging Cloudflare's cache"
  out=$(curl -s -m 30 -X POST "https://api.cloudflare.com/client/v4/zones/$ZONE/purge_cache" -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" --data '{"purge_everything":true}' 2>&1) || true
  if printf '%s' "$out" | grep -q '"success":true'; then say "    purged"; else say "    the purge did not report success (pages expire by themselves within about two minutes): $(printf '%s' "$out" | cut -c1-160)"; fi
  return 0
}

# the checks: the same ones that would have caught a broken storefront build. Returns 0 when everything answers, 1 otherwise.
run_checks() {
  if [ -n "${KC_CHECK_CMD:-}" ]; then bash -c "$KC_CHECK_CMD"; return; fi
  local ENVF; ENVF="$(compose_dir)/.env"
  local val SHOP API PK ok=1
  # tries of 5 s per check. The backend can take 5 to 6 minutes to boot when the server is busy (staging, 21 Dec 2026: 6 min, a rollback
  # failed the same way, production's boot that morning took 1.5 min), so the first check waits about 8 minutes. After one failure the
  # backend is not coming, so the rest only try briefly instead of each waiting out the full time.
  local tries="${KC_CHECK_TRIES:-100}"
  val() { grep -E "^$1=" "$ENVF" | head -1 | cut -d= -f2- | tr -d '"'; }
  SHOP=$(val SHOP_DOMAIN); API=$(val API_DOMAIN); PK=$(val MEDUSA_PUBLISHABLE_KEY)
  get() { curl -sk -m 40 --resolve "$1:443:127.0.0.1" -o /dev/null -w '%{http_code}' "https://$1$2" -H "x-publishable-api-key: $PK"; }
  check() { # <label> <host> <path>
    # the backend answers only after its health check passes (up to ~90 s start period plus migrations, 5 to 6 minutes on a busy server), and Traefik hides it until then
    local _
    for _ in $(seq 1 "$tries"); do [ "$(get "$2" "$3")" = 200 ] && { say "    ok   $1  https://$2$3"; return 0; }; sleep 5; done
    say "    FAIL $1  https://$2$3 (HTTP $(get "$2" "$3"))"; ok=0; tries=3
  }
  check "API  " "$API"  /health
  check "Admin" "$API"  /app/login
  check "Shop " "$SHOP" /
  # a product and a category page: they read the backend while rendering
  if [ -n "$PK" ]; then
    local H C
    H=$(curl -sk -m 30 --resolve "$API:443:127.0.0.1" -H "x-publishable-api-key: $PK" "https://$API/store/products?limit=1&fields=handle" | grep -o '"handle":"[^"]*"' | head -1 | cut -d'"' -f4)
    if [ -n "$H" ]; then check "Product page" "$SHOP" "/products/$H"; else say "    (no products yet, product page not checked)"; fi
    C=$(curl -sk -m 30 --resolve "$API:443:127.0.0.1" -H "x-publishable-api-key: $PK" "https://$API/store/product-categories?limit=1&fields=handle" | grep -o '"handle":"[^"]*"' | head -1 | cut -d'"' -f4)
    if [ -n "$C" ]; then check "Category page" "$SHOP" "/categories/$C"; fi
  fi
  [ "$ok" = 1 ]
}

# a compressed dump of the stack's database, kept KEEP_BACKUPS deep. Returns 1 when there is no usable dump.
backup_db() {
  local pg="$APP-postgres-1" ts file
  mkdir -p "$BACKUP_DIR" || return 1
  ts=$(date +%Y%m%d-%H%M%S)
  file="$BACKUP_DIR/$TARGET-$ts-${SHA:0:7}.sql.gz"
  if ! docker exec "$pg" pg_dump -U "${KC_PG_USER:-medusa}" -d "${KC_PG_DB:-medusa}" --no-owner 2>/dev/null | gzip > "$file.part"; then
    rm -f "$file.part"; say "Could not dump the database ($pg)."; return 1
  fi
  # a dump of an empty or broken database is a few hundred bytes; a real one is far larger
  if [ "$(wc -c < "$file.part")" -lt 1000 ]; then rm -f "$file.part"; say "The database dump is suspiciously small; not using it."; return 1; fi
  mv "$file.part" "$file"
  # shellcheck disable=SC2012
  ls -1t "$BACKUP_DIR/$TARGET"-*.sql.gz 2>/dev/null | tail -n +"$((KEEP_BACKUPS + 1))" | while read -r old; do
    # beyond the newest KEEP_BACKUPS: only the ones older than KEEP_DAYS go
    [ -n "$(find "$old" -mtime +"$KEEP_DAYS" 2>/dev/null)" ] && rm -f "$old"
  done
  say "==> database backed up: $file ($(du -h "$file" | cut -f1))"
}

# switch back to the last good images without a rebuild, then check
rollback() {
  have_good || { say "No last-good images are remembered yet (the first successful deploy remembers them). Nothing was changed."; return 1; }
  local s
  for s in $SERVICES; do docker tag "$(img "$s"):good" "$(img "$s"):latest" || return 1; done
  say "==> rolling $TARGET back to the last good images"
  ( cd "$(compose_dir)" && docker compose -p "$APP" -f "$COMPOSE_FILE_NAME" up -d --no-build $SERVICES ) || { say "docker compose could not start the previous images."; return 1; }
  run_checks || return 1
  # Cloudflare may hold pages of the build that was just taken away, naming script files the old images do not have
  purge_cdn
  return 0
}

status() {
  say "stack: $TARGET ($APP)"
  for s in $SERVICES; do
    if docker image inspect "$(img "$s"):good" >/dev/null 2>&1; then say "  last good $s image: built $(docker image inspect -f '{{.Created}}' "$(img "$s"):good" | cut -c1-19)"
    else say "  last good $s image: none yet"; fi
  done
  say "newest backups:"; ls -1t "$BACKUP_DIR/$TARGET"-*.sql.gz 2>/dev/null | head -3 | sed 's/^/  /' || true
  say "end of the deploy log:"; tail -n 8 "$LOG" 2>/dev/null | sed 's/^/  /' || true
}

# --- the deploy itself (Dokploy-specific; only runs when the file is executed, not when a test sources it)
main() {
  local ARGS="${SSH_ORIGINAL_COMMAND:-${*:-}}"
  local w1 w2 w3
  read -r w1 w2 w3 _ <<<"$ARGS"
  TARGET="${w1:-}"
  # the second word is a command word or a commit (7 to 40 hex characters); anything else (a typo such as "rolback") is refused instead of
  # being read as a commit label, which would start a deploy
  case "${w2:-}" in
    rollback|status|backup|nowait) MODE="$w2"; SHA="" ;;
    "") MODE=""; SHA="" ;;
    *) if [[ "$w2" =~ ^[0-9a-f]{7,40}$ ]]; then SHA="$w2"; MODE="${w3:-}"; else echo "unknown command '$w2'. usage: production|staging [commit] [nowait] | production|staging rollback|status|backup"; exit 2; fi ;;
  esac
  case "${MODE:-}" in ""|nowait|rollback|status|backup) ;; *) echo "unknown option '$MODE'"; exit 2 ;; esac
  case "$TARGET" in
    production) APP="${KC_APP:-keencares-stack-stdb5v}" ;;
    staging)    APP="${KC_APP:-keencares-stackstaging-2jzfli}" ;;
    *) echo "usage: production|staging [commit] [nowait] | production|staging rollback|status|backup"; exit 2 ;;
  esac

  # keep going if the ssh session drops (a runner timeout, a network blip): a half-finished deploy is worse than a long one. Everything
  # is also appended to a log on the server.
  trap '' HUP
  mkdir -p "$(dirname "$LOG")" 2>/dev/null || true
  exec > >(tee -a "$LOG") 2>&1
  say "===== $(date -u +%FT%TZ) $TARGET ${MODE:-deploy} ${SHA:+${SHA:0:7}} ====="

  exec 9>"${KC_LOCK_DIR:-/var/lock}/keencares-dokploy-$TARGET.lock"
  flock -w 1800 9 || { say "Another $TARGET deploy is still running. Nothing was changed."; exit 1; }

  case "${MODE:-}" in
    status)   status; exit 0 ;;
    backup)   backup_db; exit $? ;;
    rollback) rollback && { say "==> $TARGET is back on the last good images and answering"; exit 0; } || { say "==> the rollback did not leave $TARGET healthy"; exit 1; } ;;
  esac

  local DB ROW CID TOK BRANCH before DEP body code status LOGF
  DB=$(docker ps --format '{{.Names}}' | grep -E '^dokploy-postgres' | head -1)
  [ -n "$DB" ] || { say "Dokploy's database container is not running."; exit 1; }
  q() { docker exec "$DB" psql -U dokploy -d dokploy -tA -c "$1"; }

  ROW=$(q "select \"composeId\"||'|'||\"refreshToken\"||'|'||coalesce(\"customGitBranch\",'') from compose where \"appName\"='$APP'")
  IFS='|' read -r CID TOK BRANCH <<<"$ROW"
  [ -n "$CID" ] && [ -n "$TOK" ] && [ -n "$BRANCH" ] || { say "Dokploy has no $TARGET stack ($APP) with a branch set."; exit 1; }

  latest() { q "select \"deploymentId\" from deployment where \"composeId\"='$CID' order by \"createdAt\" desc limit 1"; }
  before=$(latest)

  # production: no deploy without a backup (staging holds test data and is not backed up unless KC_BACKUP_STAGING=1)
  if [ "$TARGET" = production ] || [ "${KC_BACKUP_STAGING:-0}" = 1 ]; then
    backup_db || { say "==> no backup, so no deploy. Nothing was changed."; exit 1; }
  fi
  # the first time there is nothing to go back to: if the stack is healthy now, its images are the first "good" ones
  if ! have_good && [ "${MODE:-}" != nowait ]; then
    if run_checks >/dev/null 2>&1; then tag_good; else say "    (the stack is not healthy before this deploy, so there is no last-good image to remember)"; fi
  fi

  # Dokploy also deploys on its own the moment a push lands (its Autodeploy), minutes before CI finishes and this script runs.
  # When the newest deployments already include this commit (running or done), wait for that one instead of asking for a second
  # build, which Dokploy would ignore. The commit is in the record's title or description.
  DEP=""
  if [ -n "${SHA:-}" ]; then
    DEP=$(q "select \"deploymentId\" from deployment where \"composeId\"='$CID' and status in ('running','done') and (coalesce(title,'')||' '||coalesce(description,'')) ilike '%${SHA:0:7}%' order by \"createdAt\" desc limit 1" 2>/dev/null || true)
  fi
  if [ -n "$DEP" ]; then
    say "==> $TARGET: Dokploy already deployed commit ${SHA:0:7} on its own ($DEP), so no second build is asked for"
    [ "${MODE:-}" = nowait ] && exit 0
  else
    say "==> $TARGET: asking Dokploy to deploy branch $BRANCH${SHA:+ (commit ${SHA:0:7})}"
    # Dokploy only accepts the trigger as a push event for the branch it tracks, and only with autodeploy on
    body=$(mktemp); trap 'rm -f "$body"' EXIT; trap '' HUP
    code=$(curl -s -m 30 -o "$body" -w '%{http_code}' -X POST "http://localhost:3000/api/deploy/compose/$TOK" \
      -H 'Content-Type: application/json' -H 'x-github-event: push' \
      --data "{\"ref\":\"refs/heads/$BRANCH\",\"head_commit\":{\"message\":\"GitHub Actions ${SHA:0:7}\"}}")
    [ "$code" = 200 ] || { say "Dokploy refused the deploy (HTTP $code): $(cut -c1-200 "$body")"; say "Is Autodeploy switched on for the $TARGET stack?"; exit 1; }

    if [ "${MODE:-}" = nowait ]; then
      # Dokploy answers 200 even when it ignores a trigger, so one cheap look for the record is worth having; a build queued behind
      # another one has no record yet, which is fine here
      for _ in $(seq 1 10); do [ "$(latest)" != "$before" ] && break; sleep 2; done
      if [ "$(latest)" != "$before" ]; then say "==> $TARGET: build started ($(latest)); not waiting for it"
      else say "==> $TARGET: Dokploy accepted the trigger; no build record yet (queued behind another build, or ignored): not waiting"; fi
      exit 0
    fi

    # the new deployment record appears a moment after the trigger, or much later: Dokploy builds one thing at a time on the whole
    # server, so while another stack is building this one waits in line, up to 20 minutes. With nothing running anywhere, a trigger that
    # starts nothing is a real failure and is reported after 2 minutes.
    running_now() { q "select count(*) from deployment where status='running'" 2>/dev/null || echo 0; }
    for i in $(seq 1 240); do
      [ "$(latest)" != "$before" ] && break
      if [ "$i" -ge 24 ] && [ "$(running_now)" = 0 ]; then break; fi
      [ $((i % 12)) -eq 0 ] && say "    queued behind another build ($((i * 5)) s, $(running_now) running on the server)"
      sleep 5
    done
    DEP=$(latest)
    if [ -z "$DEP" ] || [ "$DEP" = "$before" ]; then
      say "Dokploy did not start a deployment."
      say "    Dokploy answered (HTTP $code): $(cut -c1-300 "$body")"
      say "    Tracked branch: $BRANCH. Newest deployment before and after: ${before:-none} / ${DEP:-none}"
      say "    Check on the $TARGET stack: Autodeploy is on, the branch above is the one you pushed, and no other build is stuck."
      exit 1
    fi
  fi

  # wait for Dokploy's verdict (a build is 1 to 23 minutes, so up to 30 here); a line every 30 s keeps the ssh session alive
  status=running
  for i in $(seq 1 360); do
    status=$(q "select status from deployment where \"deploymentId\"='$DEP'")
    [ "$status" != running ] && break
    [ $((i % 6)) -eq 0 ] && say "    still building ($((i * 5)) s)"
    sleep 5
  done
  LOGF=$(q "select \"logPath\" from deployment where \"deploymentId\"='$DEP'")
  if [ "$status" != done ]; then
    # a failed build leaves the running containers alone (compose builds first and only then recreates), so there is nothing to roll back
    say "Dokploy says: $status"; q "select coalesce(\"errorMessage\",'') from deployment where \"deploymentId\"='$DEP'" | head -5
    [ -f "$LOGF" ] && { say "--- last lines of the build log:"; tail -n 25 "$LOGF" | cut -c1-200; }
    say "==> the build did not finish, so the running $TARGET was not touched"
    exit 1
  fi
  say "==> Dokploy built and started it ($DEP)"

  if run_checks; then
    tag_good
    # purge BEFORE the seeds: they can take up to 15 minutes, and the old pages stay at Cloudflare that whole time, naming script files of the
    # build that was just replaced
    purge_cdn
    post_deploy
    say "==> $TARGET is up and answering"; exit 0
  fi
  say "==> $TARGET was deployed but a check failed"
  if [ "${KC_NO_ROLLBACK:-0}" != 1 ] && have_good; then
    if rollback; then say "==> ROLLED BACK: $TARGET is running the last good images again. The new version needs fixing before the next deploy."
    else say "==> the rollback did not leave $TARGET healthy either: look at it now (docker ps, the deploy log, the backup in $BACKUP_DIR)"; fi
  else
    say "==> no last-good images to go back to"
  fi
  exit 1
}

# run it only when executed (a test sources this file to call the functions)
if [ "${BASH_SOURCE[0]}" = "$0" ]; then main "$@"; fi
