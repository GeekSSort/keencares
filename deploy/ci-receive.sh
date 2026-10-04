#!/usr/bin/env bash
# What the GitHub Actions deploy key may do on the server, and nothing else: take the code on stdin
# (a tar.gz of the commit), put it in place and run deploy.sh. The key gets no shell.
#
# Installed once on the server, as root:
#   install -m 755 deploy/ci-receive.sh /usr/local/bin/keencares-deploy
#   echo 'restrict,command="/usr/local/bin/keencares-deploy" ssh-ed25519 AAAA... keencares-github-actions' >> ~/.ssh/authorized_keys
# After changing this file, install it again by hand: a deploy does not replace the copy it is running from.
set -euo pipefail

DIR=${KEENCARES_DIR:-/opt/apps/keencares}
# The workflow sends the commit as the ssh command; it is only ever used as a label.
COMMIT=$(printf '%s' "${SSH_ORIGINAL_COMMAND:-}" | tr -cd 'a-f0-9' | cut -c1-40)

exec 9>/var/lock/keencares-deploy.lock
flock -n 9 || { echo "Another deploy is still running. Nothing was changed."; exit 1; }

tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
tar xzf - -C "$tmp"
chmod 755 "$tmp" # rsync copies this folder's mode onto $DIR
[ -f "$tmp/deploy/deploy.sh" ] && [ -f "$tmp/docker-compose.yml" ] || { echo "That is not the KeenCares code. Nothing was changed."; exit 1; }
[ -f "$DIR/.env" ] || { echo "$DIR/.env is missing: do the first deploy by hand (README, Go live)."; exit 1; }
cd "$DIR"
set -a; source .env; set +a
project=${COMPOSE_PROJECT_NAME:-$(basename "$PWD" | tr '[:upper:]' '[:lower:]')}

echo "==> Deploying ${COMMIT:-an unnamed commit} to $DIR"

# The new backend migrates the database when it starts: keep a copy from just before (the last 5).
if docker compose exec -T postgres pg_isready -U medusa >/dev/null 2>&1 < /dev/null; then
  mkdir -p backups
  docker compose exec -T postgres pg_dump -U medusa medusa < /dev/null | gzip > "backups/pre-deploy-$(date +%F-%H%M%S).sql.gz"
  ls -1t backups/pre-deploy-*.sql.gz | tail -n +6 | xargs -r rm -f
  echo "==> Database saved to backups/ before the update"
fi

# Keep the images that are serving now, to go back to if the new ones don't come up.
for s in backend storefront; do
  docker image inspect "$project-$s:latest" >/dev/null 2>&1 && docker tag "$project-$s:latest" "$project-$s:previous" || true
done

rsync -a --delete --exclude=/.env --exclude=/backups/ --exclude='/*.log' --exclude=/DEPLOYED "$tmp"/ "$DIR"/

if bash deploy/deploy.sh; then
  echo "${COMMIT:-unknown} $(date -u +%FT%TZ)" > DEPLOYED
  echo "==> Deployed ${COMMIT:-}"
  exit 0
fi

echo
echo "==> The deploy failed. Last lines from the backend and the storefront:"
docker compose logs --tail 25 backend storefront 2>&1 < /dev/null | cut -c1-300 || true
echo "==> Going back to the images that were serving before"
back=""
for s in backend storefront; do
  if docker image inspect "$project-$s:previous" >/dev/null 2>&1; then
    docker tag "$project-$s:previous" "$project-$s:latest"
    back="$back $s"
  fi
done
[ -z "$back" ] || docker compose up -d --no-build $back < /dev/null || true
echo "==> The code in $DIR is the new commit, but the previous version is serving. The database was not rolled back;"
echo "    its copy from before the update is in backups/."
exit 1
