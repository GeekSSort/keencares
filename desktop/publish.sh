#!/usr/bin/env bash
# Publishes a desktop release to the shop's downloads bucket (Cloudflare R2, keencares-downloads, served at
# https://downloads.keencares.com/desktop), from a computer signed in to Cloudflare (`npx wrangler login`).
# No key is kept in GitHub or in this repository: the upload uses that sign-in.
#
#   1. raise "version" in desktop/package.json, merge it
#   2. git tag desktop-v<version> && git push origin desktop-v<version>   (GitHub builds Windows and Mac)
#   3. bash desktop/publish.sh desktop-v<version>                          (once that build is green)
#
# Order matters: a copy under desktop/<version>/ first, then the current names, the update feeds (latest.yml,
# latest-mac.yml) last, so an installed app never reads a feed whose files are not there yet. The feeds are never
# cached; the installers for 5 minutes. To go back a version, publish that version's tag again.
set -euo pipefail
cd "$(dirname "$0")"

TAG="${1:-desktop-v$(node -p "require('./package.json').version")}"
VERSION="${TAG#desktop-v}"
REPO="${KC_REPO:-GeekSSort/keencares}"
BUCKET="${KC_DOWNLOADS_BUCKET:-keencares-downloads}"
PUBLIC="${KC_DESKTOP_DOWNLOADS:-https://downloads.keencares.com/desktop}"
WRANGLER="npx -y wrangler@4"

case "$VERSION" in [0-9]*.[0-9]*.[0-9]*) ;; *) echo "Give a tag like desktop-v1.0.0 (got $TAG)"; exit 1 ;; esac

run="$(gh run list -R "$REPO" -w desktop.yml -b "$TAG" -L 1 --json databaseId,status,conclusion -q '.[0] | "\(.databaseId) \(.status) \(.conclusion)"')"
[ -n "$run" ] || { echo "No build for $TAG yet. Push the tag first: git tag $TAG && git push origin $TAG"; exit 1; }
read -r id status conclusion <<<"$run"
[ "$status" = completed ] || { echo "The build for $TAG is still $status. Wait for it: gh run watch $id -R $REPO"; exit 1; }
[ "$conclusion" = success ] || { echo "The build for $TAG ended with: $conclusion. See: gh run view $id -R $REPO"; exit 1; }

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
echo "Downloading the build of $TAG (run $id)"
gh run download "$id" -R "$REPO" -D "$work"

files=(); feeds=()
while IFS= read -r f; do
  case "$(basename "$f")" in latest*.yml) feeds+=("$f") ;; KeenCares-*) files+=("$f") ;; esac
done < <(find "$work" -type f | sort)
[ "${#files[@]}" -gt 0 ] || { echo "The build has no installers"; exit 1; }
for f in "${feeds[@]}"; do
  grep -qx "version: $VERSION" "$f" || { echo "$(basename "$f") is not version $VERSION: wrong build?"; exit 1; }
done
[ "${#feeds[@]}" -eq 2 ] || echo "Note: ${#feeds[@]} update feed(s) found; a Windows and a Mac build make two."

type_of() {
  case "$1" in
    *.exe) echo "application/vnd.microsoft.portable-executable" ;;
    *.dmg) echo "application/x-apple-diskimage" ;;
    *.zip) echo "application/zip" ;;
    *.yml) echo "text/yaml" ;;
    *) echo "application/octet-stream" ;;
  esac
}
put() { # file, key, cache-control
  $WRANGLER r2 object put "$BUCKET/desktop/$2" --file "$1" --remote --cache-control "$3" --content-type "$(type_of "$1")" >/dev/null
  echo "  desktop/$2"
}

echo "Uploading $VERSION to $BUCKET"
for f in "${files[@]}"; do put "$f" "$VERSION/$(basename "$f")" "public, max-age=31536000, immutable"; done
for f in "${files[@]}"; do put "$f" "$(basename "$f")" "public, max-age=300"; done
for f in "${feeds[@]}"; do put "$f" "$VERSION/$(basename "$f")" "no-cache"; done
for f in "${feeds[@]}"; do put "$f" "$(basename "$f")" "no-cache"; done

echo "Live now:"
for feed in latest.yml latest-mac.yml; do
  printf '  %s: ' "$feed"
  curl -fsS -m 20 "$PUBLIC/$feed" 2>/dev/null | grep '^version:' || echo "(not reachable from here yet)"
done
