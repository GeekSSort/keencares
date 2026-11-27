#!/usr/bin/env bash
# Runs the same checks as .github/workflows/ci.yml on this machine, for when GitHub Actions is unavailable.
# Usage: bash ci-local.sh [backend|storefront|deploy-files|money]   (no argument = the first three; "money" only when asked)
#        bash ci-local.sh --linux [ref]   committed code of <ref> (default HEAD), clean copy, in a linux/amd64 node:22 container
#                                         (what GitHub runs; needs Docker running; the first run is slow under emulation)
# Keep in step with ci.yml.
set -uo pipefail
cd "$(dirname "$0")"
Y="node .yarn/releases/yarn-4.12.0.cjs"
failed=()

job() { # job <name> <function>
  [[ -n "${ONLY:-}" && "$ONLY" != "$1" ]] && return
  echo; echo "=== $1 ==="
  # The subshell must stand on its own: inside `if`, `||` or `&&` bash ignores its `set -e`, so a command failing in the middle
  # of a job was skipped over and the job passed whenever its last command did.
  ( set -e; "$2" )
  local rc=$?
  if [ "$rc" -eq 0 ]; then echo "--- $1: PASS"; else echo "--- $1: FAIL"; failed+=("$1"); fi
}

# On a pull request, a part the change does not touch is skipped (a storefront-only change needs no backend tests, and the other way round),
# so minutes are not spent re-checking what did not move. Anywhere else (a laptop, a push to main, a manual run) everything runs.
# GITHUB_BASE_REF is set by GitHub only on pull requests.
touched() { # touched <top-level dir>
  [ -z "${GITHUB_BASE_REF:-}" ] && return 0
  git fetch --quiet --depth=1 origin "$GITHUB_BASE_REF" 2>/dev/null || return 0
  git diff --name-only FETCH_HEAD HEAD | grep -qE "^($1)/|^ci-local\.sh$|^\.github/"
}

backend() {
  touched backend || { echo "nothing under backend/ changed: skipped"; return 0; }
  cd backend
  $Y install --immutable
  # src/admin is vite-built ESM: TS1479/TS1470 there are expected (see CLAUDE.md)
  # Read tsc's output after it has finished: piped straight into grep, its own exit code (with pipefail) kept the `if` false for
  # every error, so this step could never fail. A tsc that fails without naming an error (not installed, out of memory) fails too.
  local out rc=0
  out=$(npx tsc --noEmit) || rc=$?
  if grep "error TS" <<<"$out" | grep -vE "TS1479|TS1470"; then exit 1; fi
  if [ "$rc" -ne 0 ] && ! grep -q "error TS" <<<"$out"; then echo "$out"; echo "tsc failed (exit $rc)"; exit 1; fi
  $Y lint
  $Y test:unit
  # the real build the Docker image runs (`medusa build`): it type-checks with its own settings, and a job that passed `tsc --noEmit` above still
  # failed it once (redis-memory.ts, 25 Nov 2026: staging could not build), so a broken backend build is caught here and not halfway through a deploy
  $Y build
}

storefront() {
  touched storefront || { echo "nothing under storefront/ changed: skipped"; return 0; }
  cd storefront
  $Y install --immutable
  npx tsc --noEmit
  npx eslint src --quiet
  # the pure helpers' own checks (filters, addresses, JSON-LD, SEO, the shelf rule...): a few seconds, and they used to run only by hand
  for f in $(git ls-files 'src/**/*.check.mts'); do node --experimental-strip-types --no-warnings "$f" > /tmp/kc-check.log 2>&1 || { echo "FAIL $f"; cat /tmp/kc-check.log; exit 1; }; done
  # a production build catches what tsc cannot (a bad import in a route, a server/client mix-up). It needs no running backend: the shop's
  # pages are all rendered on request. The two values are placeholders so the build can start.
  MEDUSA_BACKEND_URL=http://127.0.0.1:1 NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY=pk_ci NEXT_TELEMETRY_DISABLED=1 npx next build
}

# The shop's money flows end to end on a throwaway stack: the till, returns, credit, write-offs, the books and the
# month report, run through Medusa's own workflows against mock gateways (e2e/tests/admin). Needs Docker. It uses the
# dev compose file and database, so it is NOT part of the default run: on a laptop it would use your dev data.
money() {
  docker compose -f docker-compose.dev.yml up -d
  for _ in $(seq 1 30); do docker compose -f docker-compose.dev.yml exec -T postgres pg_isready -U postgres >/dev/null 2>&1 && break; sleep 2; done
  ( cd backend
    [ -f .env ] || { cp .env.template .env; sed -i.bak 's/^# REDIS_URL=/REDIS_URL=/' .env; }
    $Y install --immutable
    npx medusa db:migrate --execute-safe-links --execute-safe-search
    log=$($Y setup-store 2>&1 | tee /dev/stderr)
    echo "$log" | grep -o 'pk_[a-f0-9]*' | tail -1 > /tmp/kc-pk
    $Y import-sample
    $Y sync-settings || true
    bash ../e2e/scripts/create-admin.sh )
  ( cd storefront
    [ -f .env.local ] || cp .env.template .env.local
    sed -i.bak "s|^NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY=.*|NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY=$(cat /tmp/kc-pk)|" .env.local
    $Y install --immutable )
  bash e2e/run.sh tests/admin
}

deploy_files() {
  for f in deploy/*.sh dev.sh dev-setup.sh; do bash -n "$f"; done
  # compose wants a .env file: borrow .env.example only when there is none, never overwrite a real one
  if [ ! -f .env ]; then cp .env.example .env; trap 'rm -f .env' EXIT; fi
  docker compose config --quiet
  SERVER_IP=203.0.113.10 SHOP_PORT=3040 API_PORT=4040 SHOP_URL=http://203.0.113.10:3040 API_URL=http://203.0.113.10:4040 \
    docker compose -f docker-compose.yml -f docker-compose.ip.yml config --quiet
  docker compose -f docker-compose.dokploy.yml config --quiet
  # the entry script that runs the deploy script on the server: which script it picks and when it refuses (no Docker, a second)
  bash deploy/tests/entry.sh
  # the uptime watcher: the checks and the incident issue logic (python3 and curl, no Docker)
  bash deploy/tests/uptime.sh
  bash deploy/tests/uptime-incident.sh
  # the deploy script's backup, last-good tagging and rollback, tried on a toy Docker stack (needs Docker; about 30 s). On a pull request
  # only when something under deploy/ (or this file, or the workflows) changed.
  if command -v docker >/dev/null 2>&1 && docker info >/dev/null 2>&1; then
    if touched deploy; then bash deploy/tests/toy-stack.sh; else echo "nothing under deploy/ changed: toy-stack test skipped"; fi
  else
    echo "no Docker here: toy-stack test skipped"
  fi
}

if [ "${1:-}" = "--linux" ]; then
  ref="${2:-HEAD}"
  d="$(mktemp -d)"; trap 'rm -rf "$d"' EXIT
  git archive "$ref" | tar -x -C "$d" || exit 1   # committed files only: no node_modules, no stray edits
  cp ci-local.sh "$d/ci-local.sh"                  # run this copy even if <ref> predates the script
  echo "linux run of $ref ($(git rev-parse --short "$ref"))"
  for j in backend storefront; do
    docker run --rm --platform linux/amd64 -v "$d":/repo -w /repo node:22 bash ci-local.sh "$j" || failed+=("$j")
  done
  # deploy-files needs docker compose, so it runs on the host from the same clean copy
  ( cd "$d" && bash ci-local.sh deploy-files ) || failed+=(deploy-files)
  echo
  if [ ${#failed[@]} -eq 0 ]; then echo "CI (linux): all green"; else echo "CI (linux): FAILED -> ${failed[*]}"; exit 1; fi
  exit 0
fi

ONLY="${1:-}"
job backend backend
job storefront storefront
job deploy-files deploy_files
[ "$ONLY" = "money" ] && job money money

echo
if [ ${#failed[@]} -eq 0 ]; then echo "CI (local): all green"; else echo "CI (local): FAILED -> ${failed[*]}"; exit 1; fi
