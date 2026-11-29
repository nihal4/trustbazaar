#!/bin/sh
# U9-05 (NFR-REL-05): restores one backup (database and files) into a Compose system whose PostgreSQL and file volumes
# are up. Stop the application first when replacing live data (docker compose stop backend web).
#
#   BACKUP_KEY_FILE=... BACKUP_DIR=... sh scripts/backup/restore.sh STAMP [--replace]
#
# STAMP is the part of the file name between "tb-" and ".db.enc". Without --replace the restore is refused when the
# database already holds accounts, so a mistake cannot overwrite live data.
set -eu
umask 077
cd "$(dirname "$0")/../.."
. scripts/backup/lib.sh
STAMP=${1:?usage: restore.sh STAMP [--replace]}; REPLACE=${2:-}
BACKUP_DIR=${BACKUP_DIR:-$PWD/backups}
tb_need_key; tb_need_dir
[ -f "$BACKUP_DIR/tb-$STAMP.db.enc" ] || die "no backup tb-$STAMP.db.enc in $BACKUP_DIR"

users=$(docker compose exec -T postgres sh -c 'PGPASSWORD="$POSTGRES_PASSWORD" psql -h 127.0.0.1 -U postgres -d trustbazaar -t -A -c "SELECT count(*) FROM identity.users"' 2>/dev/null || echo 0)
if [ "${users:-0}" != 0 ] && [ "$REPLACE" != "--replace" ]; then
  die "the database already holds $users accounts; run again with --replace to overwrite it"
fi

tmp=$(mktemp -d "$BACKUP_DIR/.tmp.XXXXXX"); trap 'rm -rf "$tmp"' EXIT
tb_decrypt "$BACKUP_DIR/tb-$STAMP.db.enc" "$tmp/db"
tb_decrypt "$BACKUP_DIR/tb-$STAMP.files.enc" "$tmp/files"

docker compose exec -T postgres sh -c 'PGPASSWORD="$POSTGRES_PASSWORD" pg_restore -h 127.0.0.1 -U postgres -d trustbazaar --clean --if-exists --exit-on-error' < "$tmp/db" || die "pg_restore failed"
tb_log restore-database "tb-$STAMP.db.enc"
docker compose run --rm --no-deps -T --entrypoint tar backend -C /srv/files -xf - < "$tmp/files" || die "restoring the files failed"
tb_log restore-files "tb-$STAMP.files.enc"
echo "restored backup $STAMP"
