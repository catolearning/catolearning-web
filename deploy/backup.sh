#!/usr/bin/env bash
# Nightly backup of the SQLite database and the uploaded images, kept for 14
# days. Installed as /usr/local/bin/catolearning-backup and run by
# /etc/cron.d/catolearning-backup. `.backup` is safe while the app is running.
#
# These copies live on the same VPS: also turn on DigitalOcean droplet backups,
# or sync $BACKUP_DIR off the server (e.g. rclone to Spaces/S3/Google Drive).
set -Eeuo pipefail

ENV_FILE="/opt/path/env"
BACKUP_DIR="/var/lib/catolearning/backups"
KEEP_DAYS=14

DATABASE_URL="$(grep -E '^DATABASE_URL=' "$ENV_FILE" | cut -d= -f2- | tr -d '"')"
UPLOAD_DIR="$(grep -E '^UPLOAD_DIR=' "$ENV_FILE" | cut -d= -f2- | tr -d '"')"
DB_FILE="${DATABASE_URL#file:}"
STAMP="$(date +%Y%m%d-%H%M)"

mkdir -p "$BACKUP_DIR"
sqlite3 "$DB_FILE" ".backup '$BACKUP_DIR/db-$STAMP.db'"
sqlite3 "$BACKUP_DIR/db-$STAMP.db" 'PRAGMA integrity_check;' | grep -qx ok || { echo "Backup failed its integrity check" >&2; exit 1; }
gzip "$BACKUP_DIR/db-$STAMP.db"
if [[ -n "$UPLOAD_DIR" && -d "$UPLOAD_DIR" ]]; then
  tar -czf "$BACKUP_DIR/uploads-$STAMP.tar.gz" -C "$(dirname "$UPLOAD_DIR")" "$(basename "$UPLOAD_DIR")"
fi
find "$BACKUP_DIR" \( -name 'db-*.db.gz' -o -name 'uploads-*.tar.gz' \) -mtime +$KEEP_DAYS -delete
echo "Backed up to $BACKUP_DIR (db-$STAMP)"
