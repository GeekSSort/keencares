#!/usr/bin/env bash
# Publishes a desktop release to the shop's downloads bucket (Cloudflare R2, keencares-downloads, served at
# https://downloads.keencares.com/desktop), from a computer signed in to Cloudflare (`npx wrangler login`).
# No key is kept in GitHub or in this repository: the upload uses that sign-in.
#
#   1. raise "version" in desktop/package.json, merge it
#   2. git tag desktop-v<version> && git push origin desktop-v<version>   (GitHub builds Windows and Mac)
#   3. bash desktop/publish.sh desktop-v<version>                          (once that build is green)
#
# Order matters: the installers first, the update feeds (latest.yml, latest-mac.yml) last, so an installed app
# never reads a feed whose files are not there yet. The feeds are never cached; the installers for 5 minutes.
# Every version is also kept under desktop/<version>/, and only the two newest stay (KC_KEEP_VERSIONS, 2): the
# files of an older one are deleted after the upload, to save space. desktop/versions.txt in the bucket lists what
# was published and under which names (wrangler cannot list a bucket). To go back a version, publish that version's
# tag again (GitHub keeps a build 30 days); the version being published is never deleted.
# The build is fetched into ~/Library/Caches/keencares-desktop (or $XDG_CACHE_HOME) and resumed when a slow line
# drops, so running it again continues where it stopped.
set -euo pipefail
cd "$(dirname "$0")"

TAG="${1:-desktop-v$(node -p "require('./package.json').version")}"
VERSION="${TAG#desktop-v}"
REPO="${KC_REPO:-GeekSSort/keencares}"
BUCKET="${KC_DOWNLOADS_BUCKET:-keencares-downloads}"
PUBLIC="${KC_DESKTOP_DOWNLOADS:-https://downloads.keencares.com/desktop}"
WRANGLER="npx -y wrangler@4"
KEEP="${KC_KEEP_VERSIONS:-2}"

case "$VERSION" in [0-9]*.[0-9]*.[0-9]*) ;; *) echo "Give a tag like desktop-v1.0.0 (got $TAG)"; exit 1 ;; esac

run="$(gh run list -R "$REPO" -w desktop.yml -b "$TAG" -L 1 --json databaseId,status,conclusion -q '.[0] | "\(.databaseId) \(.status) \(.conclusion)"')"
[ -n "$run" ] || { echo "No build for $TAG yet. Push the tag first: git tag $TAG && git push origin $TAG"; exit 1; }
read -r id status conclusion <<<"$run"
[ "$status" = completed ] || { echo "The build for $TAG is still $status. Wait for it: gh run watch $id -R $REPO"; exit 1; }
[ "$conclusion" = success ] || { echo "The build for $TAG ended with: $conclusion. See: gh run view $id -R $REPO"; exit 1; }

cache="${XDG_CACHE_HOME:-$HOME/Library/Caches}/keencares-desktop/$id"
work="$cache/files"
mkdir -p "$cache"
echo "Downloading the build of $TAG (run $id) into $cache"
link() { # GitHub answers with a link to the file that lasts about a minute; ask for the link only (token on stdin)
  printf 'Authorization: Bearer %s\n' "$(gh auth token)" | curl -fsS -H @- -H "Accept: application/vnd.github+json" \
    -o /dev/null -w '%{redirect_url}' "https://api.github.com/repos/$REPO/actions/artifacts/$1/zip"
}
while read -r aid name size; do
  zip="$cache/$name.zip"
  echo "  $name ($((size / 1048576)) MB)"
  for try in $(seq 1 30); do
    have=$(stat -f %z "$zip" 2>/dev/null || stat -c %s "$zip" 2>/dev/null || echo 0)
    [ "$have" -ge "$size" ] && break
    [ "$try" -gt 1 ] && echo "    resuming at $((have / 1048576)) MB (try $try)"
    url="$(link "$aid")" || true
    [ -n "$url" ] || { sleep 5; continue; }
    curl -fL -C - --speed-limit 1024 --speed-time 60 -o "$zip" "$url" || sleep 3
  done
  have=$(stat -f %z "$zip" 2>/dev/null || stat -c %s "$zip" 2>/dev/null || echo 0)
  [ "$have" -eq "$size" ] || { echo "Could not download $name ($have of $size bytes). Run this again to resume."; exit 1; }
done < <(gh api "repos/$REPO/actions/runs/$id/artifacts" -q '.artifacts[] | "\(.id) \(.name) \(.size_in_bytes)"')
rm -rf "$work"; mkdir -p "$work"
for zip in "$cache"/*.zip; do unzip -oq "$zip" -d "$work"; done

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

# Keep the newest $KEEP versions: record this one, then delete what the list names for the older ones
register="$cache/versions.txt"
$WRANGLER r2 object get "$BUCKET/desktop/versions.txt" --remote --pipe 2>/dev/null >"$register" || : >"$register"
keys=""
for f in "${files[@]}" "${feeds[@]}"; do keys="$keys $VERSION/$(basename "$f")"; done
{ grep -v "^$VERSION " "$register" || true; echo "$VERSION$keys"; } | grep -E '^[0-9]+\.[0-9]+\.[0-9]+ ' >"$register.new"
keep="$( { cut -d' ' -f1 "$register.new" | sort -V -r | head -n "$KEEP"; echo "$VERSION"; } | sort -u)"
: >"$register.kept"; drop=""
while read -r v rest; do
  if grep -Fqx "$v" <<<"$keep"; then echo "$v $rest" >>"$register.kept"; else drop="$drop $rest"; echo "Removing version $v"; fi
done <"$register.new"
put "$register.kept" "versions.txt" "no-cache"
for key in $drop; do
  case "$key" in [0-9]*.[0-9]*.[0-9]*/*) $WRANGLER r2 object delete "$BUCKET/desktop/$key" --remote >/dev/null && echo "  deleted desktop/$key" ;; esac
done
echo "Kept: $(echo $keep)"

echo "Live now:"
for feed in latest.yml latest-mac.yml; do
  printf '  %s: ' "$feed"
  curl -fsS -m 20 "$PUBLIC/$feed" 2>/dev/null | grep '^version:' || echo "(not reachable from here yet)"
done
rm -rf "$cache"
