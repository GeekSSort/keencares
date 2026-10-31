#!/usr/bin/env bash
# Runs the same checks as .github/workflows/ci.yml on this machine, for when GitHub Actions is unavailable.
# Usage: bash ci-local.sh [backend|storefront|deploy-files]   (no argument = all three)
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
  if ( set -e; "$2" ); then echo "--- $1: PASS"; else echo "--- $1: FAIL"; failed+=("$1"); fi
}

backend() {
  cd backend
  $Y install --immutable
  # src/admin is vite-built ESM: TS1479/TS1470 there are expected (see CLAUDE.md)
  if npx tsc --noEmit | grep "error TS" | grep -vE "TS1479|TS1470"; then exit 1; fi
  $Y lint
  $Y test:unit
}

storefront() {
  cd storefront
  $Y install --immutable
  npx tsc --noEmit
  npx eslint src --quiet
}

deploy_files() {
  for f in deploy/*.sh dev.sh dev-setup.sh; do bash -n "$f"; done
  # compose wants a .env file: borrow .env.example only when there is none, never overwrite a real one
  if [ ! -f .env ]; then cp .env.example .env; trap 'rm -f .env' EXIT; fi
  docker compose config --quiet
  SERVER_IP=203.0.113.10 SHOP_PORT=3040 API_PORT=4040 SHOP_URL=http://203.0.113.10:3040 API_URL=http://203.0.113.10:4040 \
    docker compose -f docker-compose.yml -f docker-compose.ip.yml config --quiet
  docker compose -f docker-compose.dokploy.yml config --quiet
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

echo
if [ ${#failed[@]} -eq 0 ]; then echo "CI (local): all green"; else echo "CI (local): FAILED -> ${failed[*]}"; exit 1; fi
