#!/usr/bin/env bash
# Safe, non-destructive MongoDB backup script for Skope.
# Usage:
#   MONGODB_URI="mongodb+srv://..." ./scripts/backup-db.sh
# Restoring (to a staging DB first for verification):
#   mongorestore --uri="$STAGING_MONGODB_URI" --gzip --archive="<backup-file.archive.gz>"

set -euo pipefail

if [ -z "${MONGODB_URI:-}" ]; then
  echo "Error: MONGODB_URI environment variable is not set." >&2
  exit 1
fi

if ! command -v mongodump >/dev/null 2>&1; then
  echo "Error: mongodump is not installed. Install MongoDB Database Tools first." >&2
  exit 1
fi

BACKUP_DIR="${BACKUP_DIR:-./backups}"
TIMESTAMP="$(date -u +%Y%m%dT%H%M%SZ)"
OUT_FILE="${BACKUP_DIR}/skope-${TIMESTAMP}.archive.gz"

mkdir -p "$BACKUP_DIR"
mongodump --uri="$MONGODB_URI" --gzip --archive="$OUT_FILE"
chmod 600 "$OUT_FILE"
echo "Backup created: $OUT_FILE"
