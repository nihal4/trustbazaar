#!/bin/sh
# U9-09: fills a running TrustBazaar system with the demonstration data (people, listings, auctions, orders in every state,
# disputes, an identity-check queue) and writes the guide with the accounts to demo-guide.local.md (which is not in git).
#
#   sh scripts/demo/seed.sh                 a development system on this machine (TB_ENV development)
#   sh scripts/demo/seed.sh --demo-host     the production-mode system of the demonstration host (sets DEMO_ALLOW)
#   sh scripts/demo/seed.sh --force         add the data although accounts of real people exist
#   TB_HTTP_PORT=18083 COMPOSE_PROJECT_NAME=demo sh scripts/demo/seed.sh     another copy of the system
#
# The passwords come from a secret kept in .demo-secret (made on first use, mode 600, not in git): the same secret gives the same
# passwords on every run. Delete the file and run again to change them. Takes about two minutes. Safe to run again.
set -eu
cd "$(dirname "$0")/../.."
ALLOW=no; FORCE=no
for a in "$@"; do case "$a" in --demo-host) ALLOW=yes ;; --force) FORCE=yes ;; *) echo "usage: seed.sh [--demo-host] [--force]" >&2; exit 2 ;; esac; done
[ -s .demo-secret ] || ( umask 077; openssl rand -hex 24 > .demo-secret )
SECRET=$(cat .demo-secret)
OUT=demo-guide.local.md
JOINED=$(mktemp); trap 'rm -f "$JOINED"' EXIT
cat scripts/demo/data.js scripts/demo/seed.js > "$JOINED"
BODY=$(mktemp); trap 'rm -f "$JOINED" "$BODY"' EXIT
docker compose exec -T -e DEMO_SECRET="$SECRET" -e DEMO_ALLOW="$ALLOW" -e DEMO_FORCE="$FORCE" ${DEMO_SITE:+-e DEMO_SITE="$DEMO_SITE"} backend node - < "$JOINED" > "$BODY"
( umask 077; { cat docs/demo/GUIDE.md; echo; cat "$BODY"; } > "$OUT" )
echo "the guide with the accounts is in $OUT (not in git: it holds passwords)"
