#!/usr/bin/env bash
# The ONE file installed by hand on the Dokploy server, once, as /usr/local/bin/keencares-dokploy-deploy (the ssh key's forced command).
# It does not deploy anything itself: it fetches deploy/dokploy-deploy.sh from the repository AT THE COMMIT BEING DEPLOYED and runs that,
# so the deploy logic always matches the code it deploys and nobody has to reinstall a newer script by hand (an old copy on the server
# once made good deploys look failed). The commit comes from the workflow (the full 40-character sha); for commands with no commit
# (rollback, status, backup) it uses the first of main, staging, dev whose script knows those commands (see the marker check below).
#
#   curl -fsSL https://raw.githubusercontent.com/GeekSSort/keencares/<a commit that has this file>/deploy/deploy-entry.sh -o /tmp/e.sh \
#     && bash -n /tmp/e.sh && install -m 755 /tmp/e.sh /usr/local/bin/keencares-dokploy-deploy
#
# Trust: the script that runs is the repository's, already merged behind a pull request with passing checks; it is the same code the server
# builds and runs anyway. Only a full hex sha or `main` is ever put in the address, and only this repository is ever contacted.
set -uo pipefail

ARGS="${SSH_ORIGINAL_COMMAND:-${*:-}}"
read -r _ W2 _ <<<"$ARGS"
BASE="${KC_DEPLOY_SRC:-https://raw.githubusercontent.com/GeekSSort/keencares}"   # KC_DEPLOY_SRC is for the tests only

# rollback / status / backup exist only in the newer script. An older one would read those words as a commit label and START A DEPLOY, so
# for these commands only a script carrying the marker line is ever run.
SPECIAL=0
case "${W2:-}" in rollback|status|backup) SPECIAL=1 ;; esac

# which commit's script: the full sha the workflow passes; with no sha (the special commands, typed by hand) the first of main, staging,
# dev that has a script new enough
if [[ "${W2:-}" =~ ^[0-9a-f]{40}$ ]]; then REFS=("$W2"); else REFS=(main staging dev); fi

tmp=$(mktemp) || exit 1
trap 'rm -f "$tmp"' EXIT
found=""
for REF in "${REFS[@]}"; do
  curl -fsS -m 30 "$BASE/$REF/deploy/dokploy-deploy.sh" -o "$tmp" 2>/dev/null || continue
  [ "$SPECIAL" = 1 ] && ! grep -q 'kc-deploy-interface: 2' "$tmp" && continue
  found="$REF"; break
done
if [ -z "$found" ]; then
  if [ "$SPECIAL" = 1 ]; then echo "No deploy script new enough for '$W2' was found (tried ${REFS[*]}). Nothing was run."
  else echo "Could not fetch deploy/dokploy-deploy.sh at ${REFS[0]} from GitHub. Nothing was changed."; fi
  exit 1
fi
bash -n "$tmp" || { echo "The fetched deploy script has a syntax error. Nothing was changed."; exit 1; }
head -c 20 "$tmp" | grep -q '^#!/usr/bin/env bash' || { echo "The fetched file is not the deploy script. Nothing was changed."; exit 1; }
SSH_ORIGINAL_COMMAND="$ARGS" bash "$tmp"
