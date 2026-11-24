#!/usr/bin/env bash
# What the GitHub Actions key may do on the Dokploy server, and nothing else: "production" or "staging" (plus the commit,
# used as a label). It asks Dokploy to rebuild that stack from its branch, waits for Dokploy's own verdict, then checks that
# the shop answers. The key gets no shell. Exit 0 only when Dokploy says done AND the checks pass.
#
# Installed once on the server, as root (see deploy/DOKPLOY.md, "Automatic deploys"):
#   install -m 755 deploy/dokploy-deploy.sh /usr/local/bin/keencares-dokploy-deploy
#   echo 'restrict,command="/usr/local/bin/keencares-dokploy-deploy" ssh-ed25519 AAAA... keencares-github-actions' >> ~/.ssh/authorized_keys
# After changing this file, install it again by hand: a deploy does not replace the copy it is running from.
set -uo pipefail

read -r TARGET SHA _ <<<"${SSH_ORIGINAL_COMMAND:-${*:-}}"
SHA=$(printf '%s' "${SHA:-}" | tr -cd 'a-f0-9' | cut -c1-40)
case "${TARGET:-}" in
  production) APP=keencares-stack-stdb5v ;;
  staging)    APP=keencares-stackstaging-2jzfli ;;
  *) echo "usage: production|staging [commit]"; exit 2 ;;
esac

exec 9>"/var/lock/keencares-dokploy-$TARGET.lock"
flock -w 1800 9 || { echo "Another $TARGET deploy is still running. Nothing was changed."; exit 1; }

DB=$(docker ps --format '{{.Names}}' | grep -E '^dokploy-postgres' | head -1)
[ -n "$DB" ] || { echo "Dokploy's database container is not running."; exit 1; }
q() { docker exec "$DB" psql -U dokploy -d dokploy -tA -c "$1"; }

ROW=$(q "select \"composeId\"||'|'||\"refreshToken\"||'|'||coalesce(\"customGitBranch\",'') from compose where \"appName\"='$APP'")
IFS='|' read -r CID TOK BRANCH <<<"$ROW"
[ -n "$CID" ] && [ -n "$TOK" ] && [ -n "$BRANCH" ] || { echo "Dokploy has no $TARGET stack ($APP) with a branch set."; exit 1; }

latest() { q "select \"deploymentId\" from deployment where \"composeId\"='$CID' order by \"createdAt\" desc limit 1"; }
# Dokploy keeps only the last few deployment records per stack, so the COUNT can stay the same when a new one is added:
# a new deployment is a different newest id, not a bigger count
before=$(latest)
# Dokploy also deploys on its own the moment a push lands (its Autodeploy), minutes before CI finishes and this script runs.
# When the newest deployments already include this commit (running or done), wait for that one instead of asking for a second
# build, which Dokploy would ignore and this script would call "did not start a deployment". The commit is in the record's title
# or description (a push shows "Commit: <sha>", a trigger from here carries the short sha).
DEP=""
if [ -n "${SHA:-}" ]; then
  DEP=$(q "select \"deploymentId\" from deployment where \"composeId\"='$CID' and status in ('running','done') and (coalesce(title,'')||' '||coalesce(description,'')) ilike '%${SHA:0:7}%' order by \"createdAt\" desc limit 1" 2>/dev/null || true)
fi
if [ -n "$DEP" ]; then
  echo "==> $TARGET: Dokploy already deployed commit ${SHA:0:7} on its own ($DEP), so no second build is asked for"
else
  echo "==> $TARGET: asking Dokploy to deploy branch $BRANCH${SHA:+ (commit ${SHA:0:7})}"
  # Dokploy only accepts the trigger as a push event for the branch it tracks, and only with autodeploy on
  body=$(mktemp); trap 'rm -f "$body"' EXIT
  code=$(curl -s -m 30 -o "$body" -w '%{http_code}' -X POST "http://localhost:3000/api/deploy/compose/$TOK" \
    -H 'Content-Type: application/json' -H 'x-github-event: push' \
    --data "{\"ref\":\"refs/heads/$BRANCH\",\"head_commit\":{\"message\":\"GitHub Actions ${SHA:0:7}\"}}")
  [ "$code" = 200 ] || { echo "Dokploy refused the deploy (HTTP $code): $(cut -c1-200 "$body")"; echo "Is Autodeploy switched on for the $TARGET stack?"; exit 1; }

  # the new deployment record appears a moment after the trigger, or much later: Dokploy builds one thing at a time on the whole
  # server, so while another stack is building (staging after a merge, say) this one waits in line, up to 20 minutes. With nothing
  # running anywhere, a trigger that starts nothing is a real failure and is reported after 2 minutes.
  running_now() { q "select count(*) from deployment where status='running'" 2>/dev/null || echo 0; }
  for i in $(seq 1 240); do
    [ "$(latest)" != "$before" ] && break
    if [ "$i" -ge 24 ] && [ "$(running_now)" = 0 ]; then break; fi
    [ $((i % 12)) -eq 0 ] && echo "    queued behind another build ($((i * 5)) s, $(running_now) running on the server)"
    sleep 5
  done
  DEP=$(latest)
  if [ -z "$DEP" ] || [ "$DEP" = "$before" ]; then
    echo "Dokploy did not start a deployment."
    # Dokploy answers 200 even when it ignores the trigger (wrong branch, Autodeploy off, a build already queued), so show what it said
    echo "    Dokploy answered (HTTP $code): $(cut -c1-300 "$body")"
    echo "    Tracked branch: $BRANCH. Newest deployment before and after: ${before:-none} / ${DEP:-none}"
    echo "    Check on the $TARGET stack: Autodeploy is on, the branch above is the one you pushed, and no other build is stuck."
    exit 1
  fi
fi

# wait for Dokploy's verdict (a build is 1 to 21 minutes, so up to 20 here); a line every 30 s keeps the ssh session alive
status=running
for i in $(seq 1 240); do
  status=$(q "select status from deployment where \"deploymentId\"='$DEP'")
  [ "$status" != running ] && break
  [ $((i % 6)) -eq 0 ] && echo "    still building ($((i * 5)) s)"
  sleep 5
done
LOGF=$(q "select \"logPath\" from deployment where \"deploymentId\"='$DEP'")
if [ "$status" != done ]; then
  echo "Dokploy says: $status"; q "select coalesce(\"errorMessage\",'') from deployment where \"deploymentId\"='$DEP'" | head -5
  [ -f "$LOGF" ] && { echo "--- last lines of the build log:"; tail -n 25 "$LOGF" | cut -c1-200; }
  exit 1
fi
echo "==> Dokploy built and started it ($DEP)"

# the checks: the same ones that would have caught a broken storefront build
ENVF="/etc/dokploy/compose/$APP/code/.env"
val() { grep -E "^$1=" "$ENVF" | head -1 | cut -d= -f2- | tr -d '"'; }
SHOP=$(val SHOP_DOMAIN); API=$(val API_DOMAIN); PK=$(val MEDUSA_PUBLISHABLE_KEY)
get() { curl -sk -m 40 --resolve "$1:443:127.0.0.1" -o /tmp/kc-check.$$ -w '%{http_code}' "https://$1$2" -H "x-publishable-api-key: $PK"; }
ok=1
check() { # <label> <host> <path>
  # the backend answers only after its health check passes (up to ~90 s start period plus migrations), and Traefik hides it until then
  for _ in $(seq 1 40); do [ "$(get "$2" "$3")" = 200 ] && { echo "    ok   $1  https://$2$3"; return 0; }; sleep 5; done
  echo "    FAIL $1  https://$2$3 (HTTP $(get "$2" "$3"))"; ok=0
}
check "API  " "$API"  /health
check "Admin" "$API"  /app/login
check "Shop " "$SHOP" /
# a product, a category and a collection page: they read the backend while rendering
if [ -n "$PK" ]; then
  H=$(curl -sk -m 30 --resolve "$API:443:127.0.0.1" -H "x-publishable-api-key: $PK" "https://$API/store/products?limit=1&fields=handle" | grep -o '"handle":"[^"]*"' | head -1 | cut -d'"' -f4)
  [ -n "$H" ] && check "Product page" "$SHOP" "/products/$H" || echo "    (no products yet, product page not checked)"
  C=$(curl -sk -m 30 --resolve "$API:443:127.0.0.1" -H "x-publishable-api-key: $PK" "https://$API/store/product-categories?limit=1&fields=handle" | grep -o '"handle":"[^"]*"' | head -1 | cut -d'"' -f4)
  [ -n "$C" ] && check "Category page" "$SHOP" "/categories/$C"
fi
rm -f /tmp/kc-check.$$
[ "$ok" = 1 ] && { echo "==> $TARGET is up and answering"; exit 0; } || { echo "==> $TARGET was deployed but a check failed"; exit 1; }
