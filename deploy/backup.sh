#!/usr/bin/env bash
# Nightly backup of the SQLite database and the uploaded images, kept for 14
# days. Installed as /usr/local/bin/catolearning-backup and run by
# /etc/cron.d/catolearning-backup. `.backup` is safe while the app is running.
#
# Each night's copies are also encrypted and uploaded to Bunny Storage (the
# lesson-PDF zone, folder backups/), so they survive losing the VPS. The key is
# /root/catolearning-backup.key (keep a copy off the server too, e.g. in a
# password manager: without it the off-site copies can't be opened). To restore one:
#   openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -pass file:catolearning-backup.key -in db-X.db.gz.enc | gunzip > restored.db
set -Eeuo pipefail

ENV_FILE="/opt/path/env"
BACKUP_DIR="/var/lib/catolearning/backups"
KEEP_DAYS=14

KEY_FILE="/root/catolearning-backup.key"

env_value() { grep -E "^$1=" "$ENV_FILE" | tail -1 | cut -d= -f2- | tr -d '"' | tr -d "'" || true; }
DATABASE_URL="$(env_value DATABASE_URL)"
UPLOAD_DIR="$(env_value UPLOAD_DIR)"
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

# ---- Off-site copy -----------------------------------------------------------
ZONE="$(env_value BUNNY_STORAGE_ZONE)"
PASSWORD="$(env_value BUNNY_STORAGE_PASSWORD)"
HOST="$(env_value BUNNY_STORAGE_HOST)"
HOST="${HOST:-storage.bunnycdn.com}"
[[ "$HOST" == *://* ]] || HOST="https://$HOST"
REMOTE="${HOST%/}/$ZONE/backups"
[[ -n "$ZONE" && -n "$PASSWORD" ]] || { echo "Off-site copy skipped: BUNNY_STORAGE_* is not set" >&2; exit 1; }
[[ -s "$KEY_FILE" ]] || { echo "Off-site copy skipped: $KEY_FILE is missing" >&2; exit 1; }

# The storage password goes in a header file, not the command line (where ps would show it).
AUTH="$(mktemp)"; ENC="$(mktemp)"
trap 'rm -f "$AUTH" "$ENC"' EXIT
chmod 600 "$AUTH" "$ENC"
printf 'AccessKey: %s\n' "$PASSWORD" > "$AUTH"

upload() {
  openssl enc -aes-256-cbc -pbkdf2 -iter 200000 -salt -pass "file:$KEY_FILE" -in "$1" -out "$ENC"
  curl --fail --silent --show-error --max-time 600 -X PUT -H "@$AUTH" -H 'Content-Type: application/octet-stream' \
    --data-binary "@$ENC" "$REMOTE/$(basename "$1").enc" >/dev/null
}
upload "$BACKUP_DIR/db-$STAMP.db.gz"
[[ -f "$BACKUP_DIR/uploads-$STAMP.tar.gz" ]] && upload "$BACKUP_DIR/uploads-$STAMP.tar.gz"

# Off-site copies are kept as long as the local ones.
CUTOFF="$(date -u -d "-$KEEP_DAYS days" +%Y-%m-%dT%H:%M:%S)"
curl --fail --silent --show-error --max-time 60 -H "@$AUTH" "$REMOTE/" |
  python3 -c 'import json,sys; [print(f["ObjectName"]) for f in json.load(sys.stdin) if not f["IsDirectory"] and f["DateCreated"] < sys.argv[1]]' "$CUTOFF" |
  while read -r old; do curl --fail --silent --show-error --max-time 60 -X DELETE -H "@$AUTH" "$REMOTE/$old" >/dev/null || true; done
echo "Copied db-$STAMP off-site (Bunny Storage, backups/)"
