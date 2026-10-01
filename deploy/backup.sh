#!/usr/bin/env bash
# Daily DB + uploads backup, keeps the last 7 days.
# Add to crontab (crontab -e):  0 3 * * * bash /opt/keencares/deploy/backup.sh
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p backups
TS=$(date +%F)
docker compose exec -T postgres pg_dump -U medusa medusa | gzip > "backups/db-$TS.sql.gz"
docker run --rm -v "$(basename "$PWD")_uploads:/u" -v "$PWD/backups:/b" alpine tar czf "/b/uploads-$TS.tgz" -C /u .
find backups -type f -mtime +7 -delete
echo "Backup done: backups/*-$TS.*"
