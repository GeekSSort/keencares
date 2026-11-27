#!/usr/bin/env bash
# Puts a stack's database back from one of the dumps the deploy script takes before a production deploy (/var/backups/keencares/<stack>-<time>-<sha>.sql.gz).
# DESTRUCTIVE: it REPLACES the stack's whole database. Run it by hand on the server, as root, never from GitHub (it is not one of the commands the
# deploy key may use). The old way written in DOKPLOY.md (`gunzip | psql` into the existing database) does not work: the dump has no DROP statements,
# so every table "already exists" and nothing is restored.
#
#   bash deploy/restore-dokploy.sh <production|staging> <backup.sql.gz> --yes
#
# What it does, in order, and stops at the first thing that fails:
#   1. checks the file is a readable gzip and that the stack's postgres is running
#   2. takes a dump of the CURRENT database first (pre-restore-<time>.sql.gz in the backup folder), so a wrong choice can be undone
#   3. stops the backend (nothing may write while the database is replaced)
#   4. drops and recreates the database, loads the dump with errors stopping the load
#   5. starts the backend again and waits for /health
# The KC_* settings are for the tests, like in dokploy-deploy.sh.
set -uo pipefail

TARGET="${1:-}"; FILE="${2:-}"; CONFIRM="${3:-}"
case "$TARGET" in
  production) APP="${KC_APP:-keencares-stack-stdb5v}" ;;
  staging)    APP="${KC_APP:-keencares-stackstaging-2jzfli}" ;;
  *) echo "usage: $0 <production|staging> <backup.sql.gz> --yes" >&2; exit 2 ;;
esac
BACKUP_DIR="${KC_BACKUP_DIR:-/var/backups/keencares}"
PG="$APP-postgres-1"; BACKEND="$APP-backend-1"
PG_USER="${KC_PG_USER:-medusa}"; PG_DB="${KC_PG_DB:-medusa}"
HEALTH="${KC_RESTORE_HEALTH_CMD:-docker exec $BACKEND wget -qO- http://localhost:9000/health}"
say() { echo "$@"; }
die() { say "STOPPED: $*"; exit 1; }

[ "$CONFIRM" = "--yes" ] || die "this replaces the whole $TARGET database. Add --yes to go ahead."
[ -f "$FILE" ] || die "no such file: $FILE"
gzip -t "$FILE" 2>/dev/null || die "$FILE is not a readable gzip file"
docker exec "$PG" pg_isready -U "$PG_USER" >/dev/null 2>&1 || die "$PG is not running"

mkdir -p "$BACKUP_DIR" || die "cannot write to $BACKUP_DIR"
SAFE="$BACKUP_DIR/pre-restore-$TARGET-$(date +%Y%m%d-%H%M%S).sql.gz"
say "==> 1/4 saving the current database first: $SAFE"
docker exec "$PG" pg_dump -U "$PG_USER" -d "$PG_DB" --no-owner 2>/dev/null | gzip > "$SAFE.part" || { rm -f "$SAFE.part"; die "could not dump the current database; nothing was changed"; }
mv "$SAFE.part" "$SAFE"

say "==> 2/4 stopping the backend"
docker stop "$BACKEND" >/dev/null 2>&1 || say "    (the backend was not running)"

say "==> 3/4 replacing the database"
# WITH (FORCE) disconnects anything still connected
docker exec "$PG" psql -U "$PG_USER" -d postgres -v ON_ERROR_STOP=1 -q -c "DROP DATABASE IF EXISTS \"$PG_DB\" WITH (FORCE)" -c "CREATE DATABASE \"$PG_DB\"" \
  || die "could not recreate the database. The backend is stopped; the previous data is in $SAFE"
if ! gzip -dc "$FILE" | docker exec -i "$PG" psql -U "$PG_USER" -d "$PG_DB" -v ON_ERROR_STOP=1 -q >/dev/null; then
  die "loading $FILE failed part-way. The database is now incomplete: put the previous data back with: $0 $TARGET $SAFE --yes"
fi

say "==> 4/4 starting the backend"
docker start "$BACKEND" >/dev/null 2>&1 || die "could not start $BACKEND (the data is restored)"
for _ in $(seq 1 40); do
  if eval "$HEALTH" >/dev/null 2>&1; then say "==> restored from $FILE; the backend answers"; say "    before this, the data was saved in $SAFE"; exit 0; fi
  sleep 3
done
say "==> restored from $FILE, but the backend did not answer /health within two minutes: look at it (docker logs $BACKEND). The data before this is in $SAFE"
exit 1
