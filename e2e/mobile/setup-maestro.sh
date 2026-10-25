#!/usr/bin/env bash
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
VERSION=2.11.0
DEST="$HERE/.tools/maestro-$VERSION"
if [ -x "$DEST/bin/maestro" ]; then
  "$DEST/bin/maestro" --version
  exit 0
fi
mkdir -p "$HERE/.tools"
stage="$(mktemp -d "$HERE/.tools/install.XXXXXXXX")"
trap 'rm -rf "$stage"' EXIT
archive="${MAESTRO_ARCHIVE:-$stage/maestro.zip}"
if [ -z "${MAESTRO_ARCHIVE:-}" ]; then
  curl -fLsS --retry 2 "https://github.com/mobile-dev-inc/Maestro/releases/download/cli-$VERSION/maestro.zip" -o "$archive"
fi
printf '%s  %s\n' '5384593cb4e7a106489e75a821d157dd43f4e438df6bc308b72e82c685e1283a' "$archive" | shasum -a 256 -c -
unzip -q "$archive" -d "$stage/unpacked"
mv "$stage/unpacked/maestro" "$DEST"
"$DEST/bin/maestro" --version
