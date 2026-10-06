#!/bin/sh
# Starts the docs server. No password, no site.
# .env holds the plain name and password; the Caddyfile needs them in two other shapes:
#   DOCS_LOGIN  what the sign-in page sends for the right name and password (base64 of "name:password")
#   DOCS_TOKEN  the cookie a signed-in browser carries. It comes from the password, so it survives a
#               restart and stops working the moment the password is changed.
set -eu
: "${DOCS_PASSWORD:?Set DOCS_PASSWORD in .env}"
DOCS_USER="${DOCS_USER:-keencares}"

DOCS_LOGIN="$(printf '%s' "$DOCS_USER:$DOCS_PASSWORD" | base64 | tr -d '\n')"
DOCS_TOKEN="$(printf '%s' "kc-docs:$DOCS_USER:$DOCS_PASSWORD" | sha256sum | cut -d' ' -f1)"
export DOCS_LOGIN DOCS_TOKEN

exec caddy run --config /etc/caddy/Caddyfile --adapter caddyfile
