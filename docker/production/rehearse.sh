#!/usr/bin/env bash
# Rehearse releases on a throwaway project. Leave the upload directory untouched.
set -euo pipefail
umask 077
release=${1:?Expected the packaged release directory}
scratch=$(mktemp -d)
WEDDING_PROJECT="wedding-rehearsal-$(openssl rand -hex 8)"
export WEDDING_PROJECT
origin=https://localhost:8443
stack() { bash "$scratch/current/docker/production/stack.sh" "$@"; }
cleanup() {
  if [[ -f "$scratch/.env.production" ]]; then
    bash "$scratch/first/docker/production/stack.sh" down --volumes
  fi
  docker image rm "$WEDDING_PROJECT:api" "$WEDDING_PROJECT:db" "$WEDDING_PROJECT:web" >/dev/null 2>&1 || true
  rm -rf -- "$scratch"
}
trap cleanup EXIT

# Change one real image at a time, then use the same packager as the release.
fixture() {
  local name=$1 service=$2 target
  for target in api db web; do
    docker tag "wedding-security-review:$target" "$WEDDING_PROJECT:$target"
  done
  docker build -q --network none -t "$WEDDING_PROJECT:$service" -
  bash "$(dirname "$0")/package.sh" "$(openssl rand -hex 20)" "$scratch/$name" "$WEDDING_PROJECT"
}
activate() {
  local dir="$scratch/$1"
  bash "$dir/docker/production/activate.sh" "$(cat "$dir/version")" "${2:-$origin}"
}
expect_failure() {
  local reason=$1
  shift
  if activate "$@" >"$scratch/failed.log" 2>&1 || ! grep -Fq "$reason" "$scratch/failed.log"; then
    cat "$scratch/failed.log" >&2
    echo "Expected failed activation with: $reason" >&2
    exit 1
  fi
}
sql() { stack exec -T db psql -X -U wedding_owner -d "${2:-wedding}" -v ON_ERROR_STOP=1 -Atc "$1"; }
check_service() {
  [[ "$(readlink "$scratch/current")" == "$1" ]]
  stack exec -T web sh /web.sh check
  [[ "$(sql "select count(*) from wedding.guests where name = 'Tester'")" == 1 ]]
}

fixture first web <<'DOCKER'
FROM wedding-security-review:web
RUN echo 'previous release' > /srv/previous.txt
DOCKER
bash "$scratch/first/docker/production/init.sh"
mv "$scratch/first/.env.production" "$scratch/"
mkdir "$scratch/.private"
activate first
stack run -T --rm admin guests add G001 --name Tester --seats 2 --output /private/links.csv
[[ -s "$scratch/.private/links.csv" ]]
db_id=$(stack ps -q db)
db_started=$(docker inspect -f '{{.State.StartedAt}}' "$db_id")
web_id=$(stack ps -q web)

echo "Checking a frontend upgrade keeps PostgreSQL running"
cp -R "$release" "$scratch/second"
expect_failure "Deployment origin differs" second https://wrong.example
activate second
check_service second
[[ "$(stack ps -q db)" == "$db_id" && "$(stack ps -q web)" != "$web_id" ]]
[[ "$(docker inspect -f '{{.State.StartedAt}}' "$db_id")" == "$db_started" ]]
dumps=("$scratch"/backups/*.dump)
stack exec -T db createdb -U postgres -O wedding_owner restored
stack exec -T db pg_restore -U wedding_owner --exit-on-error --no-owner -d restored < "${dumps[0]}"
[[ "$(sql "select count(*) from wedding.guests where name = 'Tester'" restored)" == 1 ]]

echo "Checking encrypted off-site backups on disposable data"
sql "insert into wedding.rsvps (guest_id, is_attending, attendance_limit, attendance_count) select id, true, seat_limit, seat_limit from wedding.guests"
sql "insert into wedding.wishes (guest_id, message) select id, 'Congratulations!' from wedding.guests"
bash "$(dirname "$0")/test-backups.sh" "$scratch"

echo "Checking incompatible history is rejected before replacing services"
api_id=$(stack ps -q api)
sql "insert into schema_migrations (filename) values ('999_future.sql')"
cp -R "$release" "$scratch/older"
expect_failure "migrations missing from this build: 999_future.sql" older
[[ "$(stack ps -q api)" == "$api_id" ]]
sql "delete from schema_migrations where filename = '999_future.sql'"
check_service second

echo "Checking recovery after a failed SQL migration"
fixture bad-sql api <<'DOCKER'
FROM wedding-security-review:api
USER root
RUN echo 'select 1/0;' > migrations/999_failure.sql
USER node
DOCKER
expect_failure "Recovered previous release" bad-sql
[[ "$(sql "select count(*) from schema_migrations where filename = '999_failure.sql'")" == 0 ]]
check_service second

echo "Checking rollback after a replacement fails its health check"
fixture unhealthy web <<'DOCKER'
FROM wedding-security-review:web
RUN echo 'broken HTML' > /srv/index.html
DOCKER
# Fail fast in the rehearsal instead of waiting through the public TLS grace period.
sed -e 's/interval: 15s/interval: 1s/' -e 's/start_period: 30s/start_period: 1s/' \
  "$release/docker-compose.prod.yml" > "$scratch/unhealthy/docker-compose.prod.yml"
expect_failure "Recovered previous release" unhealthy
check_service second

echo "Checking stopped database recovery and mandatory backup on retry"
stack stop db
cp -R "$release" "$scratch/stopped"
expect_failure "Backup failed" stopped
stack recover-db
check_service second
cp -R "$release" "$scratch/retry"
activate retry
retry_dumps=("$scratch"/backups/*-retry.dump)
[[ -s "${retry_dumps[0]}" ]]
check_service retry
echo "Checking rollback is refused when a new migration already committed"
fixture partial api <<'DOCKER'
FROM wedding-security-review:api
USER root
RUN echo 'select 1;' > migrations/998_applied.sql && echo 'select 1/0;' > migrations/999_failure.sql
USER node
DOCKER
expect_failure "Cannot confirm prior schema compatibility" partial
grep -Fq "migrations missing from this build: 998_applied.sql" "$scratch/failed.log"
[[ "$(readlink "$scratch/current")" == retry ]]
# A compatible forward fix must work without deleting migration history.
fixture fixed api <<'DOCKER'
FROM wedding-security-review:api
USER root
RUN echo 'select 1;' > migrations/998_applied.sql
USER node
DOCKER
activate fixed
check_service fixed
echo "Release rehearsal passed."
