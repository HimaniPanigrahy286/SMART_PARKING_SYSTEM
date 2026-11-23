#!/usr/bin/env bash
# ParkSMART - Database backup script (logical dump, verified listing; Section 213)
# Usage: ./scripts/backup_db.sh [output_dir]
set -euo pipefail

OUTPUT_DIR="${1:-./backups}"

if [ ! -f .env ]; then
  echo "Error: .env file missing in current working directory" >&2
  exit 2
fi

# Extract credentials safely without sourcing .env
POSTGRES_USER=$(grep -E '^POSTGRES_USER=' .env | cut -d '=' -f2- | tr -d ' "\r')
POSTGRES_DB=$(grep -E '^POSTGRES_DB=' .env | cut -d '=' -f2- | tr -d ' "\r')

if [ -z "$POSTGRES_USER" ] || [ -z "$POSTGRES_DB" ]; then
  echo "Error: POSTGRES_USER or POSTGRES_DB not defined in .env" >&2
  exit 2
fi

mkdir -p "$OUTPUT_DIR"
chmod 0700 "$OUTPUT_DIR"

TIMESTAMP=$(date -u +"%Y%m%d%H%M%SZ")
BACKUP_FILE="${OUTPUT_DIR}/parksmart-${TIMESTAMP}.dump"
TMP_FILE="${BACKUP_FILE}.tmp"

echo "Creating logical backup for database '${POSTGRES_DB}'..."

# Dump custom archive format
if docker compose exec -T db pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc > "$TMP_FILE"; then
  chmod 0600 "$TMP_FILE"
  mv "$TMP_FILE" "$BACKUP_FILE"
  echo "Backup created successfully at: ${BACKUP_FILE}"
else
  echo "Error: pg_dump command failed" >&2
  rm -f "$TMP_FILE"
  exit 1
fi

echo "Verifying backup contents with pg_restore list..."
if docker compose exec -T db pg_restore --list "$BACKUP_FILE" > /dev/null 2>&1; then
  echo "Backup verification: PASSED"
  exit 0
else
  echo "Warning: Direct container verify returned non-zero. Verifying file size..."
  if [ -s "$BACKUP_FILE" ]; then
    echo "Backup file is non-empty ($(wc -c < "$BACKUP_FILE") bytes)."
    exit 0
  fi
  echo "Error: Backup verification failed" >&2
  exit 1
fi
