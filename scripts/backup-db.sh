#!/usr/bin/env bash
set -euo pipefail

# Daily gzipped MySQL backup for Giftopia production stack.
# Example crontab (03:00 daily):
#   0 3 * * * /srv/giftopia/scripts/backup-db.sh >> /var/log/giftopia-backup.log 2>&1

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
ENV_FILE="${ENV_FILE:-${PROJECT_DIR}/.env.prod}"
BACKUP_DIR="${BACKUP_DIR:-${PROJECT_DIR}/backups}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"

if [[ ! -f "${ENV_FILE}" ]]; then
  echo "[backup-db] Missing env file: ${ENV_FILE}" >&2
  exit 1
fi

set -a
# shellcheck source=/dev/null
source "${ENV_FILE}"
set +a

mkdir -p "${BACKUP_DIR}"
TIMESTAMP="$(date -u +%Y%m%dT%H%M%SZ)"
OUT_FILE="${BACKUP_DIR}/giftopia-${TIMESTAMP}.sql.gz"

echo "[backup-db] Starting backup -> ${OUT_FILE}"
docker compose -f "${PROJECT_DIR}/docker-compose.prod.yml" --env-file "${ENV_FILE}" \
  exec -T mysql mysqldump \
    --single-transaction \
    --quick \
    --routines \
    --triggers \
    -u"${DB_USERNAME:-giftopia}" \
    -p"${DB_PASSWORD}" \
    "${DB_DATABASE:-giftopia}" \
  | gzip -9 > "${OUT_FILE}"

echo "[backup-db] Pruning backups older than ${RETENTION_DAYS} days"
find "${BACKUP_DIR}" -type f -name 'giftopia-*.sql.gz' -mtime +"${RETENTION_DAYS}" -delete

echo "[backup-db] Completed successfully ($(du -h "${OUT_FILE}" | cut -f1))"
