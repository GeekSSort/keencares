#!/usr/bin/env bash
# Gives GitHub what it needs to sign the Android apps (.github/workflows/android.yml). Run it yourself, once: bash tools/android-ci-secrets.sh
# It makes the GitHub environment `android-release`, which only the main branch can use, and puts in it, encrypted:
#   the two signing keys and passwords from ~/.keencares/android-signing (tools/android-keys.sh made them)
#   the live shop's publishable key from app/.env.production.local
# Nothing secret is printed, and GitHub never shows a saved secret again. Running it again replaces the values.
set -euo pipefail
cd "$(dirname "$0")/.."
dir="${KC_ANDROID_SIGNING_DIR:-$HOME/.keencares/android-signing}"
env=android-release
command -v gh >/dev/null || { echo "gh is missing: https://cli.github.com"; exit 1; }
for app in keenadmin keencares; do
  [ -s "$dir/$app.jks" ] && [ -s "$dir/$app.properties" ] || { echo "No key for $app in $dir: run bash tools/android-keys.sh first"; exit 1; }
done
shop_key="$(sed -nE "s/^EXPO_PUBLIC_MEDUSA_KEY=[\"']?(pk_[A-Za-z0-9_]+).*/\1/p" app/.env.production.local 2>/dev/null | head -1)"
[ -n "$shop_key" ] || { echo "Put EXPO_PUBLIC_MEDUSA_KEY=pk_... in app/.env.production.local first"; exit 1; }
repo="$(gh repo view --json nameWithOwner -q .nameWithOwner)"
echo "Repository: $repo"

# the environment is closed to every branch but main before any secret goes in
printf '{"deployment_branch_policy":{"protected_branches":false,"custom_branch_policies":true}}' |
  gh api -X PUT "repos/$repo/environments/$env" --input - >/dev/null
policies="repos/$repo/environments/$env/deployment-branch-policies"
if ! gh api "$policies" -q '.branch_policies[].name' | grep -qx main; then gh api -X POST "$policies" -f name=main -f type=branch >/dev/null; fi
allowed="$(gh api "$policies" -q '.branch_policies[].name')"
[ "$allowed" = main ] || { echo "The environment also allows: $allowed. Remove the others on GitHub (Settings > Environments), then run this again."; exit 1; }

put() { gh secret set "$1" --repo "$repo" --env "$env" >/dev/null && echo "  saved $1"; } # the value comes on stdin, never as an argument
for app in keenadmin keencares; do
  name="$(printf '%s' "$app" | tr '[:lower:]' '[:upper:]')"
  base64 < "$dir/$app.jks" | tr -d '\n' | put "${name}_JKS"
  sed -n 's/^storePassword=//p' "$dir/$app.properties" | tr -d '\n' | put "${name}_PASSWORD"
done
printf '%s' "$shop_key" | put SHOP_PUBLISHABLE_KEY
echo "Done. Only the main branch can use these."
