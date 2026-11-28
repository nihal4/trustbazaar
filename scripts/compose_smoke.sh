#!/bin/sh
# U9-01 (NFR-MNT-08, NFR-MNT-01, NFR-OBS-01, SEC-INF-02): starts the whole Compose system with its one command and checks what the design says of it
# (docs/design/09_integration, "Starting it"): the four long-running containers are healthy, the migration job has finished successfully, the health
# endpoints answer through the web container, the page and the API answer with the protections on, and only the web port is published.
#
#   sh scripts/compose_smoke.sh                       the system of this directory, on port 8080
#   TB_HTTP_PORT=18080 COMPOSE_PROJECT_NAME=smoke sh scripts/compose_smoke.sh     beside another copy of the system (its own containers, volumes and port)
# The system is left running (CI shows its logs on a failure and then removes it: `docker compose down -v`).
set -eu
cd "$(dirname "$0")/.."
BASE="http://localhost:${TB_HTTP_PORT:-8080}"
fail() { echo "FAIL: $*" >&2; exit 1; }
ok() { echo "ok:   $*"; }
code() { curl -s -o /dev/null -w '%{http_code}' "$@"; }

echo "== docker compose up --build -d --wait"
docker compose up --build -d --wait --wait-timeout "${WAIT_TIMEOUT:-420}"

# Order of start: postgres and redis healthy, migrate exits 0, then the backend ready, then the web container
for s in postgres redis backend web; do
  state=$(docker compose ps --format '{{.State}} {{.Health}}' "$s")
  [ "$state" = "running healthy" ] || fail "$s is '$state', not 'running healthy'"
  ok "$s is running and healthy"
done
state=$(docker compose ps --all --format '{{.State}} {{.ExitCode}}' migrate)
[ "$state" = "exited 0" ] || fail "migrate is '$state', not 'exited 0'"
ok "migrate finished with exit code 0"

# Health, through the web container as a visitor reaches it (DV-61)
[ "$(code "$BASE/healthz")" = 200 ] || fail "$BASE/healthz did not answer 200"
ok "/healthz answers 200"
curl -fsS "$BASE/api/v1/health/live" | grep -q '"ok"' || fail "/api/v1/health/live does not say ok"
curl -fsS "$BASE/api/v1/health/ready" | grep -q '"ok"' || fail "/api/v1/health/ready does not say ok (PostgreSQL and Redis)"
ok "/api/v1/health/live and /api/v1/health/ready say ok"

# The page and the API, with the protections of the web container (SEC-WEB-01, SEC-WEB-02)
curl -fsS "$BASE/" | grep -q 'id="root"' || fail "the home page is not the application's page"
headers=$(curl -fsSI "$BASE/")
echo "$headers" | grep -qi '^content-security-policy:.*require-trusted-types-for' || fail "the page has no Content-Security-Policy with Trusted Types"
echo "$headers" | grep -qi '^x-content-type-options: *nosniff' || fail "the page has no X-Content-Type-Options: nosniff"
ok "the home page is served with the Content-Security-Policy and nosniff"
[ "$(code "$BASE/api/v1/categories")" = 200 ] || fail "/api/v1/categories did not answer 200"
[ "$(code "$BASE/api/v1/no-such-route")" = 404 ] || fail "an unknown API path did not answer 404"
curl -sI "$BASE/api/v1/no-such-route" | grep -qi '^content-type: *application/problem+json' || fail "an unknown API path does not answer with a problem document"
ok "the API answers 200 for a known path and a problem document for an unknown one"

# Only the web port is published; PostgreSQL, Redis and the backend are reachable only inside (SEC-INF-02, NFR-MNT-01)
published() { docker inspect -f '{{range $p,$b := .NetworkSettings.Ports}}{{if $b}}{{$p}} {{end}}{{end}}' "$(docker compose ps -q "$1")"; }
for svc in postgres redis backend; do
  [ -z "$(published "$svc")" ] || fail "$svc publishes $(published "$svc")to the host"
done
[ "$(published web | tr -d ' ')" = "8080/tcp" ] || fail "the web container does not publish exactly 8080/tcp (it publishes: $(published web))"
ok "only the web container publishes a port (8080)"

# A second run of the migrations applies nothing (I-60, NFR-MNT-04)
docker compose run --rm --no-deps migrate | tee /tmp/second-migration.json
grep -q '"applied":\[\]' /tmp/second-migration.json || fail "a second run of the migrations applied something"
ok "a second run of the migrations applies nothing"

echo "== the system is up and as the design says"
