#!/usr/bin/env bash
# Tests deploy/deploy-entry.sh against fake repositories laid out as files: which script it runs, and when it refuses. No Docker needed.
# Run:  bash deploy/tests/entry.sh
set -uo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
export KC_DEPLOY_SRC="file://$T"
SHA=$(printf 'a%.0s' $(seq 1 40)); fails=0
ok() { echo "  ok    $*"; }; bad() { echo "  FAIL  $*"; fails=$((fails + 1)); }
fake() { # fake <ref> <label> <with marker 1|0>
  mkdir -p "$T/$1/deploy"
  { echo '#!/usr/bin/env bash'; [ "$3" = 1 ] && echo '# kc-deploy-interface: 2'; echo "echo \"$2 ran: \$SSH_ORIGINAL_COMMAND\""; } > "$T/$1/deploy/dokploy-deploy.sh"
}
run() { out=$(SSH_ORIGINAL_COMMAND="$1" bash "$HERE/../deploy-entry.sh" 2>&1); rc=$?; }
contains() { case "$out" in *"$1"*) return 0 ;; *) return 1 ;; esac; }

echo "1. special commands skip an old script and use the first new enough one"
fake main OLD 0; fake staging NEW-staging 1; fake dev NEW-dev 1
run "production status"; { [ $rc = 0 ] && contains "NEW-staging ran: production status" && ! contains OLD; } && ok "status ran staging's script, not main's old one" || bad "status: $out"
run "production rollback"; { [ $rc = 0 ] && contains "NEW-staging ran: production rollback"; } && ok "rollback ran staging's script" || bad "rollback: $out"

echo "2. no script is new enough: refuse, run nothing"
fake staging OLD2 0; fake dev OLD3 0
run "production rollback"; { [ $rc = 1 ] && contains "Nothing was run" && ! contains "ran:"; } && ok "rollback refused" || bad "rollback with only old scripts: $out"
run "production backup";   { [ $rc = 1 ] && ! contains "ran:"; } && ok "backup refused" || bad "backup: $out"

echo "3. a deploy command with a full sha runs that commit's script, old or new"
fake "$SHA" ANY 0
run "staging $SHA"; { [ $rc = 0 ] && contains "ANY ran: staging $SHA"; } && ok "a plain deploy of an older commit still works" || bad "deploy: $out"
run "staging $SHA nowait"; { [ $rc = 0 ] && contains "ANY ran: staging $SHA nowait"; } && ok "the nowait option is passed on" || bad "nowait: $out"

echo "4. a sha that does not exist, a broken file, a file that is not the script"
run "staging $(printf 'b%.0s' $(seq 1 40))"; { [ $rc = 1 ] && contains "Could not fetch"; } && ok "missing sha refused" || bad "missing: $out"
C=$(printf 'c%.0s' $(seq 1 40)); mkdir -p "$T/$C/deploy"; printf '#!/usr/bin/env bash\nif then fi (\n' > "$T/$C/deploy/dokploy-deploy.sh"
run "staging $C"; { [ $rc = 1 ] && contains "syntax error"; } && ok "syntax error refused" || bad "syntax: $out"
D=$(printf 'd%.0s' $(seq 1 40)); mkdir -p "$T/$D/deploy"; printf 'echo hello\n' > "$T/$D/deploy/dokploy-deploy.sh"
run "staging $D"; { [ $rc = 1 ] && contains "not the deploy script"; } && ok "non-script refused" || bad "non-script: $out"

echo
if [ "$fails" = 0 ]; then echo "entry script: all checks passed"; else echo "entry script: $fails FAILED"; exit 1; fi
