#!/bin/sh
# U9-03 (NFR-PERF-01 to NFR-PERF-08, NFR-SCL-03): the reference load against the Compose system, in steps.
#   sh scripts/loadtest.sh up        build and start the system (its own project, web port 18081), with ports for the seed and the generator
#   sh scripts/loadtest.sh seed      the catalogue of 100,000 listings, the people with their sessions, the auction and the last unit (loadtest/fixtures.json)
#   sh scripts/loadtest.sh run       the load (k6): loadtest/k6/reference.js; the summary goes to loadtest/results/
#   sh scripts/loadtest.sh verify    the correctness guarantees of NFR-PERF-08 and the integration checks, on the database that took the load
#   sh scripts/loadtest.sh down      remove the system and its volumes
#   sh scripts/loadtest.sh all       up, seed, run, verify (the system is left up; `down` removes it)
# Scale with LOAD_LISTINGS, LOAD_BROWSERS, LOAD_BIDDERS, LOAD_BUYERS, LOAD_PAYERS (the seed), LOAD_BROWSERS, LOAD_VIEWERS, LOAD_BID_RATE, LOAD_THINK_MIN, LOAD_THINK_MAX and LOAD_SECONDS (the run). Needs Docker, Node 20 and k6.
set -eu
cd "$(dirname "$0")/.."
export COMPOSE_PROJECT_NAME="${COMPOSE_PROJECT_NAME:-tbload}"
export TB_HTTP_PORT="${TB_HTTP_PORT:-18081}"
export TB_LOAD_PG_PORT="${TB_LOAD_PG_PORT:-55440}" TB_LOAD_REDIS_PORT="${TB_LOAD_REDIS_PORT:-56440}" TB_LOAD_API_PORT="${TB_LOAD_API_PORT:-13000}"
export PUBLIC_ORIGIN="http://localhost:${TB_HTTP_PORT}"
# --env-file /dev/null: a .env file in the repository (a developer's own values) is not read, so the system is the one the compose file describes, with its development values
COMPOSE="docker compose --env-file /dev/null -f docker-compose.yml -f loadtest/docker-compose.load.yml"
APP_PW="${TB_APP_PASSWORD:-dev-only-app-password-0123456789ab}"
REDIS_PW="${REDIS_PASSWORD:-dev-only-redis-password-0123456789}"
export DATABASE_URL="postgres://tb_app:${APP_PW}@localhost:${TB_LOAD_PG_PORT}/trustbazaar"
export REDIS_URL="redis://:${REDIS_PW}@localhost:${TB_LOAD_REDIS_PORT}/0"
export LOAD_OUT="${LOAD_OUT:-loadtest/fixtures.json}"
OUT=loadtest/results; mkdir -p "$OUT"

backend_env() { eval "$($COMPOSE config --format json | node loadtest/env.mjs)"; }

case "${1:-}" in
  up)
    $COMPOSE up --build -d --wait --wait-timeout 420
    ;;
  seed)
    backend_env
    (cd backend && LOAD_OUT="../$LOAD_OUT" npx ts-node --transpile-only test/load/seed.ts)
    # after a bulk load PostgreSQL vacuums and analyses what was loaded; done now, so the load meets the settled database, not that work (a search p95 of 2.6 s was seen without it)
    $COMPOSE exec -T -e PGPASSWORD="${POSTGRES_PASSWORD:-dev-only-postgres-superuser-password}" postgres psql -U postgres -d trustbazaar -v ON_ERROR_STOP=1 -q \
      -c "VACUUM (ANALYZE) listings.listings, listings.listing_photos, auctions.auctions, auctions.bids, identity.users, identity.sessions"
    ;;
  run)
    mkdir -p "$OUT"
    k6 run --summary-export "$OUT/summary.json" \
      -e FIXTURES="$(pwd)/$LOAD_OUT" -e API="http://localhost:${TB_LOAD_API_PORT}/api/v1" -e WS="ws://localhost:${TB_LOAD_API_PORT}" \
      -e SECONDS_RUN="${LOAD_SECONDS:-60}" -e LOAD_BROWSERS="${LOAD_BROWSERS:-500}" -e LOAD_VIEWERS="${LOAD_VIEWERS:-200}" -e LOAD_BID_RATE="${LOAD_BID_RATE:-20}" -e LOAD_THINK_MIN="${LOAD_THINK_MIN:-4}" -e LOAD_THINK_MAX="${LOAD_THINK_MAX:-12}" \
      loadtest/k6/reference.js 2>&1 | tee "$OUT/k6.log"
    ;;
  verify)
    # the data checks of NFR-PERF-08, then the integration checks of the schema (the database as the load left it), as the superuser inside the container
    AUCTION=$(node -e "console.log(JSON.parse(require('fs').readFileSync('$LOAD_OUT','utf8')).auctionId)")
    LASTUNIT=$(node -e "console.log(JSON.parse(require('fs').readFileSync('$LOAD_OUT','utf8')).lastUnitId)")
    PSQL="$COMPOSE exec -T -e PGPASSWORD=${POSTGRES_PASSWORD:-dev-only-postgres-superuser-password} postgres psql -U postgres -d trustbazaar -v ON_ERROR_STOP=1"
    { $PSQL -v auction="$AUCTION" -v lastunit="$LASTUNIT" -f - < loadtest/verify.sql
      echo "== the integration checks of the schema"
      schema=$($PSQL -f - < docs/design/sql/09_integration_checks.sql 2>&1 | grep -E "NOTICE:  (PASS|FAIL)" | sed -E 's/^.*NOTICE:  //')
      echo "PASS  $(echo "$schema" | grep -c '^PASS') integration checks of the schema"
      echo "$schema" | grep '^FAIL' || true
    } 2>&1 | tee "$OUT/verify.log"
    if grep -q "^FAIL" "$OUT/verify.log"; then echo "verify: a guarantee did not hold" >&2; exit 1; fi
    ;;
  down)
    $COMPOSE down -v
    ;;
  all)
    sh "$0" up && sh "$0" seed && sh "$0" run && sh "$0" verify
    ;;
  *)
    sed -n 2,11p "$0"; exit 2
    ;;
esac
