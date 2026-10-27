#!/usr/bin/env bash
# Restore the database (and uploads) from a dated backup made by backup.sh.
# DESTRUCTIVE: replaces the CURRENT database with the backup. Proven by the drill in deploy/RECOVERY.md.
#   bash deploy/restore.sh 2026-10-27
set -euo pipefail
cd "$(dirname "$0")/.."

TS="${1:-}"
if [ -z "$TS" ]; then
  echo "Usage: bash deploy/restore.sh YYYY-MM-DD"
  echo "Available backups:"
  ls backups/db-*.sql.gz 2>/dev/null | sed 's#.*/db-##; s#\.sql\.gz##; s/^/  /' || echo "  (none found in backups/)"
  exit 1
fi

DB="backups/db-$TS.sql.gz"
UP="backups/uploads-$TS.tgz"
[ -f "$DB" ] || { echo "No database backup: $DB"; exit 1; }

read -r -p "This OVERWRITES the current database with the $TS backup. Type 'yes' to continue: " ok
[ "$ok" = "yes" ] || { echo "Aborted."; exit 1; }

echo "→ stopping backend (so it releases its DB connections)…"
docker compose stop backend || true

# DROP/CREATE must be separate statements — they cannot run inside one transaction block.
echo "→ recreating an empty database…"
docker compose exec -T postgres psql -U medusa -d postgres -c "DROP DATABASE IF EXISTS medusa WITH (FORCE);"
docker compose exec -T postgres psql -U medusa -d postgres -c "CREATE DATABASE medusa OWNER medusa;"

echo "→ loading the dump…"
gunzip -c "$DB" | docker compose exec -T postgres psql -U medusa -d medusa -q

if [ -f "$UP" ]; then
  echo "→ restoring uploaded images…"
  docker run --rm -v "$(basename "$PWD")_uploads:/u" -v "$PWD/backups:/b" alpine \
    sh -c "rm -rf /u/* && tar xzf /b/uploads-$TS.tgz -C /u"
else
  echo "→ no uploads archive for $TS, skipping images."
fi

echo "→ starting backend…"
docker compose start backend
echo "✅ Restored from $TS. Open the admin and check a couple of recent orders."
