#!/usr/bin/env bash
# Server side of .github/workflows/deploy.yml: unpacks a release, backs up and
# migrates the database, switches /opt/app/current to it and restarts the app
# under pm2, rolling back if it doesn't come up healthy.
#
# Installed on the VPS as /opt/path/deploy-myapp (the path the workflow calls):
#   scp deploy/deploy-release.sh catolearning:/opt/path/deploy-myapp
set -Eeuo pipefail

APP_DIR="/opt/app"
RELEASE_ID="${1:?ERROR: Release ID is required}"
RELEASES="$APP_DIR/releases"
ARCHIVE="$APP_DIR/incoming/$RELEASE_ID.tar.gz"
RELEASE="$RELEASES/$RELEASE_ID"
CURRENT="$APP_DIR/current"
ENV_FILE="/opt/path/env"
BACKUP_DIR="/var/lib/catolearning/backups"
PM2_NAME="myapp"
KEEP_RELEASES=3
KEEP_DB_BACKUPS=20
IMAGE_CACHE="/var/lib/catolearning/image-cache"
export PORT="${PORT:-3000}"
# Only nginx should reach the app; 0.0.0.0 would expose it on the public IP.
export HOSTNAME="127.0.0.1"

fail() { echo "ERROR: $*" >&2; exit 1; }

[[ "$RELEASE_ID" =~ ^[a-f0-9]{40}$ ]] || fail "Invalid release ID"
[[ -f "$ARCHIVE" ]] || fail "Release archive not found: $ARCHIVE"
[[ -f "$ENV_FILE" ]] || fail "Environment file not found: $ENV_FILE"
for cmd in node npm pm2 curl sqlite3; do command -v "$cmd" >/dev/null || fail "$cmd is not installed"; done
[[ ! -e "$RELEASE" ]] || fail "Release directory already exists: $RELEASE"

echo "Deploying release $RELEASE_ID (node $(node --version))"

# ---- Extract -------------------------------------------------------------
mkdir -p "$RELEASES"
mkdir "$RELEASE"
tar -xzf "$ARCHIVE" -C "$RELEASE" || fail "Failed to extract release archive"
APP="$RELEASE/app"
MIGRATION="$RELEASE/migration"
[[ -f "$APP/server.js" ]] || fail "Next.js standalone server is missing"
for f in package.json package-lock.json prisma/schema.prisma prisma.config.ts; do [[ -f "$MIGRATION/$f" ]] || fail "$f is missing"; done

# ---- Environment ---------------------------------------------------------
set -a
# shellcheck disable=SC1090
source "$ENV_FILE"
set +a
export NODE_ENV=production
[[ -n "${DATABASE_URL:-}" ]] || fail "DATABASE_URL is missing from $ENV_FILE"
# Without it uploads land inside the release folder and vanish on the next deploy.
[[ -n "${UPLOAD_DIR:-}" ]] || fail "UPLOAD_DIR is missing from $ENV_FILE"
mkdir -p "$UPLOAD_DIR" "$BACKUP_DIR"

# Secrets stay outside the release archive.
ln -s "$ENV_FILE" "$APP/.env"

# next/image's resized copies live outside the release, so a deploy doesn't throw them
# away and make the server resize every image again for the next visitors.
mkdir -p "$IMAGE_CACHE" "$APP/.next/cache"
rm -rf "$APP/.next/cache/images"
ln -s "$IMAGE_CACHE" "$APP/.next/cache/images"
ln -s "$ENV_FILE" "$MIGRATION/.env"

# ---- Back up, then migrate ----------------------------------------------
DB_FILE="${DATABASE_URL#file:}"
if [[ -f "$DB_FILE" ]]; then
  echo "Backing up the database before migrating..."
  sqlite3 "$DB_FILE" ".backup '$BACKUP_DIR/pre-deploy-$RELEASE_ID.db'"
  # Compressed to about a fifth; restore with gunzip -k.
  gzip -f "$BACKUP_DIR/pre-deploy-$RELEASE_ID.db"
fi

OLD_RELEASE=""
[[ -L "$CURRENT" ]] && OLD_RELEASE="$(readlink -f "$CURRENT" || true)"
OLD_MIGRATIONS="${OLD_RELEASE:+$(dirname "$OLD_RELEASE")/migration/prisma/migrations}"

# Installing Prisma's dependencies takes ~50s and pins the single CPU at 100%
# (slowing the live site), so it's skipped when the migrations are the same
# as the running release's: the running release only went live after they
# were applied, so nothing can be pending.
if [[ -n "$OLD_MIGRATIONS" && -d "$OLD_MIGRATIONS" ]] && diff -rq "$MIGRATION/prisma/migrations" "$OLD_MIGRATIONS" >/dev/null 2>&1; then
  echo "Migrations unchanged since the running release; skipping the migration step."
else
  cd "$MIGRATION"
  echo "Installing migration dependencies..."
  npm ci --no-audit --no-fund
  npx prisma validate

  # migrate deploy takes an exclusive lock on SQLite, which it can't get while
  # the running app holds the database open in WAL mode ("database is locked").
  # So it only runs when something is pending, with the app stopped for those
  # few seconds (the old code shouldn't run against a new schema anyway).
  if npx prisma migrate status >/dev/null 2>&1; then
    echo "No pending migrations."
  else
    echo "Applying migrations (stopping the app meanwhile)..."
    pm2 stop "$PM2_NAME" >/dev/null 2>&1 || true
    if ! npx prisma migrate deploy; then
      echo "ERROR: Migration failed, restarting the previous release" >&2
      pm2 start "$PM2_NAME" >/dev/null 2>&1 || true
      exit 1
    fi
  fi
  # Only needed for the migration; it's ~750 MB per release.
  rm -rf "$MIGRATION/node_modules"
fi

# ---- Activate ------------------------------------------------------------

switch_to() {
  ln -sfn "$1" "$APP_DIR/current.new"
  mv -Tf "$APP_DIR/current.new" "$CURRENT"
  pm2 delete "$PM2_NAME" >/dev/null 2>&1 || true
  pm2 start "$CURRENT/server.js" --name "$PM2_NAME" --cwd "$CURRENT" --update-env --max-memory-restart 600M
}

rollback() {
  echo "ERROR: $1, rolling back" >&2
  if [[ -n "$OLD_RELEASE" && -f "$OLD_RELEASE/server.js" ]]; then
    switch_to "$OLD_RELEASE" || true
    pm2 save || true
  fi
  exit 1
}

echo "Restarting Next.js..."
switch_to "$APP" || rollback "Failed to start Next.js"

# A fresh process loads each route's code on its first request and runs slowly
# until it's warm (a load test measured exam starts ~2x slower right after a
# deploy), so the pages and APIs students hit first are requested a few times
# before visitors get there. Signed-out calls to the exam routes (401) still load their code.
warm_up() {
  local base="http://127.0.0.1:$PORT" path
  for _ in 1 2 3; do
    for path in / /course-list /mock-tests /my-enrollments /api/courses?published=true /api/testimonials \
      /api/mock-tests /api/youtube /api/auth/session /api/me/enrollments /api/me/attempts; do
      curl --silent --output /dev/null --max-time 20 "$base$path" || true
    done
    curl --silent --output /dev/null --max-time 20 -X POST -H 'Content-Type: application/json' -d '{}' "$base/api/me/attempts" || true
  done
}

echo "Waiting for the health check..."
for _ in $(seq 1 20); do
  if curl --fail --silent "http://127.0.0.1:$PORT/api/health" >/dev/null; then
    echo "Warming up..."
    warm_up
    pm2 save
    rm -f "$ARCHIVE"
    # Keep the newest releases (the current one among them) for quick rollbacks.
    ls -1dt "$RELEASES"/*/ | tail -n +$((KEEP_RELEASES + 1)) | while read -r old; do
      [[ "$(readlink -f "$old")" == "$(readlink -f "$CURRENT/..")" ]] || rm -rf "$old"
    done
    # Keep the newest KEEP_DB_BACKUPS pre-deploy backups (one is made on every deploy, so
    # they pile up on busy days); the nightly backups (backup.sh) cover anything older.
    ls -1t "$BACKUP_DIR"/pre-deploy-*.db* 2>/dev/null | tail -n +$((KEEP_DB_BACKUPS + 1)) | xargs -r rm -f --
    # Resized images nobody has asked for in a month (old sizes, replaced uploads).
    find "$IMAGE_CACHE" -type f -mtime +30 -delete 2>/dev/null || true
    find "$IMAGE_CACHE" -mindepth 1 -type d -empty -delete 2>/dev/null || true
    echo "Deployment successful: $RELEASE_ID"
    exit 0
  fi
  sleep 2
done
rollback "Health check failed"
