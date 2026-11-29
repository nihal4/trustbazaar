#!/bin/sh
# U9-05 (NFR-REL-05, SEC-DAT-06): the restore rehearsal. On a separate copy of the system (its own Compose project, volumes
# and port, so a running development system is not touched):
#   1. start it and fill it with the demonstration data through the real API (scripts/demo/seed.sh);
#   2. take an encrypted backup with backup.sh and note every table's row count and every file's checksum;
#   3. destroy the copy with its volumes (docker compose down -v) and start a new empty one;
#   4. restore the backup with restore.sh and check: the same rows in every table, the same files, the integration
#      checks of the design, the application starting on the restored data (the migration job applies nothing);
#   5. print how long the restore took (the recovery time to compare with the 4 hours of NFR-REL-05).
#
#   sh scripts/backup/restore_rehearsal.sh            (about 5 minutes; leaves the copy running, remove with the last line it prints)
set -eu
cd "$(dirname "$0")/../.."
export COMPOSE_PROJECT_NAME=${COMPOSE_PROJECT_NAME:-tbrestore} TB_HTTP_PORT=${TB_HTTP_PORT:-18081}
WORK=$(mktemp -d); trap 'rm -rf "$WORK"' EXIT
export BACKUP_DIR="$WORK/backups" BACKUP_KEY_FILE="$WORK/key"
( umask 077; openssl rand -base64 48 > "$BACKUP_KEY_FILE" )
fail() { echo "FAIL: $*" >&2; exit 1; }
ok() { echo "ok:   $*"; }
psql_pg() { docker compose exec -T postgres sh -c "PGPASSWORD=\"\$POSTGRES_PASSWORD\" psql -h 127.0.0.1 -U postgres -d trustbazaar -X -q -t -A -v ON_ERROR_STOP=1 $*"; }
COUNTS="SELECT string_agg(format('%s=%s', t, (xpath('/row/c/text()', query_to_xml(format('SELECT count(*) AS c FROM %s', t), false, true, '')))[1]::text), ' ' ORDER BY t) FROM (SELECT c.oid::regclass::text t FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE c.relkind = 'r' AND n.nspname IN ('identity','audit','orders','payments','listings','auctions','delivery','game_accounts','chat','notify','disputes','trust','staff')) x"
counts() { psql_pg "-c \"$COUNTS\""; }
filesums() { docker compose run --rm --no-deps -T --entrypoint sh backend -c 'cd /srv/files && find . -type f | sort | xargs -r sha256sum' | sort; }

echo "== 1. start a copy and fill it with the demonstration data"
docker compose down -v >/dev/null 2>&1 || true
docker compose up --build -d --wait --wait-timeout "${WAIT_TIMEOUT:-420}" >/dev/null
sh scripts/demo/seed.sh >/dev/null 2>&1 || fail "the demonstration seed (scripts/demo/seed.sh) stopped"
# the application's background jobs keep writing notifications; stop it so that the counts and the backup are of the same state
docker compose stop backend web >/dev/null
before=$(counts); sums_before=$(filesums)
rows=$(echo "$before" | tr ' ' '\n' | awk -F= '{s+=$2} END {print s}')
nfiles=$(echo "$sums_before" | grep -c . || true)
[ "$rows" -gt 1000 ] || fail "only $rows rows after the seed"
ok "the copy holds $rows rows and $nfiles files"

echo "== 2. encrypted backup"
sh scripts/backup/backup.sh >/dev/null
stamp=$(ls "$BACKUP_DIR" | sed -n 's/^tb-\(.*\)\.db\.enc$/\1/p' | head -1)
[ -n "$stamp" ] || fail "no backup was written"
for f in db.enc db.enc.mac files.enc files.enc.mac; do [ -s "$BACKUP_DIR/tb-$stamp.$f" ] || fail "tb-$stamp.$f is missing"; done
[ "$(ls -ld "$BACKUP_DIR" | cut -c1-10)" = 'drwx------' ] || fail "the backup folder is not mode 700"
grep -q "backup tb-$stamp.db.enc" "$BACKUP_DIR/backup.log" || fail "the backup was not logged"
ok "backup $stamp written, encrypted, folder mode 700, logged"
# no recognisable plaintext in the files: a PostgreSQL dump starts with PGDMP, a tar has 'ustar'
! head -c 600 "$BACKUP_DIR/tb-$stamp.db.enc" | grep -q "PGDMP" || fail "the database backup is not encrypted"
! head -c 600 "$BACKUP_DIR/tb-$stamp.files.enc" | grep -q "ustar" || fail "the file backup is not encrypted"
ok "the backup files hold no plaintext header"

echo "== 3. destroy the copy and its volumes, start an empty one"
docker compose down -v >/dev/null
docker compose up -d --wait postgres redis >/dev/null

echo "== 4. restore"
start=$(date +%s)
# the init script made the roles and the empty database; the tables come from the backup (with the record of the applied migrations)
sh scripts/backup/restore.sh "$stamp" --replace >/dev/null || fail "restore.sh failed"
after=$(counts); sums_after=$(filesums)   # before the application starts and writes again
docker compose up -d --wait >/dev/null
end=$(date +%s)
[ "$before" = "$after" ] || { echo "$before" | tr ' ' '\n' > "$WORK/b"; echo "$after" | tr ' ' '\n' > "$WORK/a"; diff "$WORK/b" "$WORK/a" | head; fail "row counts differ after the restore"; }
ok "$rows rows in the same tables after the restore"
[ "$sums_before" = "$sums_after" ] || fail "the files differ after the restore"
ok "$nfiles files with the same checksums"
docker compose exec -T postgres sh -c 'PGPASSWORD="$POSTGRES_PASSWORD" psql -h 127.0.0.1 -U postgres -d trustbazaar -X -q -v ON_ERROR_STOP=1 -t' < docs/design/sql/09_integration_checks.sql >/dev/null 2>&1 || fail "the integration checks fail on the restored database"
ok "the integration checks of the design pass on the restored database"
[ "$(docker compose ps --all --format '{{.State}} {{.ExitCode}}' migrate)" = "exited 0" ] || fail "the migration job did not finish"
docker compose run --rm migrate 2>&1 | grep -q '"applied":\[\]' || fail "the migration job applied migrations to the restored database"
ok "the migration job applies nothing: the schema came back whole"
curl -fsS "http://localhost:$TB_HTTP_PORT/api/v1/health/ready" | grep -q '"ok"' || fail "the application is not ready on the restored data"
[ "$(curl -s -o /dev/null -w '%{http_code}' "http://localhost:$TB_HTTP_PORT/api/v1/categories")" = 200 ] || fail "the categories do not answer"
ok "the application is ready and answers on the restored data"

echo "== 5. result"
echo "restore time (empty system to running on restored data): $((end - start)) s, recovery point = the time of the backup (nightly); target RTO 4 h, WAL archiving is production only"
echo "remove the copy with: COMPOSE_PROJECT_NAME=$COMPOSE_PROJECT_NAME TB_HTTP_PORT=$TB_HTTP_PORT docker compose down -v"
