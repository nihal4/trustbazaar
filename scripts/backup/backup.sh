#!/bin/sh
# U9-05 (SEC-DAT-06, NFR-REL-05, DV-64): one encrypted backup of the running Compose system: the database (pg_dump,
# custom format) and the six file volumes (one tar of /srv/files), each encrypted and authenticated.
#
#   BACKUP_KEY_FILE=/safe/place/tb-backup.key BACKUP_DIR=/var/backups/trustbazaar sh scripts/backup/backup.sh
#
# Nightly at 02:30 Dhaka time (cron):  30 2 * * *  cd /path/to/trustbazaar && CRON_TZ=Asia/Dhaka ... sh scripts/backup/backup.sh
# The folder is created with mode 700 and the key file must not be readable by others. Every action is logged to backup.log in it.
set -eu
umask 077
cd "$(dirname "$0")/../.."
. scripts/backup/lib.sh
BACKUP_DIR=${BACKUP_DIR:-$PWD/backups}
tb_need_key; tb_need_dir

stamp=$(date -u +%Y%m%dT%H%M%SZ)
tmp=$(mktemp -d "$BACKUP_DIR/.tmp.XXXXXX"); trap 'rm -rf "$tmp"' EXIT

docker compose exec -T postgres sh -c 'PGPASSWORD="$POSTGRES_PASSWORD" pg_dump -h 127.0.0.1 -U postgres -Fc -d trustbazaar' > "$tmp/db" || die "pg_dump failed"
[ -s "$tmp/db" ] || die "the database dump is empty"
docker compose run --rm --no-deps -T --entrypoint tar backend -C /srv/files -cf - . > "$tmp/files" || die "copying the file volumes failed"

tb_encrypt "$tmp/db" "$BACKUP_DIR/tb-$stamp.db.enc"
tb_log backup "tb-$stamp.db.enc"
tb_encrypt "$tmp/files" "$BACKUP_DIR/tb-$stamp.files.enc"
tb_log backup "tb-$stamp.files.enc"
tb_prune
echo "backup $stamp written to $BACKUP_DIR"
