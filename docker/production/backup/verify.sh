#!/usr/bin/env bash
# Restore drills run on a trusted workstation. Never accept a target database.
set -euo pipefail
identity=${1:?Expected path to private age identity}
archive=${2:?Expected path to downloaded .dump.age file}
[[ -r "$identity" && -r "$archive" ]] || { echo "Missing identity or archive" >&2; exit 1; }

# No host mounts, published ports or access to any production network. Docker
# removes the anonymous data volume with this single disposable container.
db=$(docker run -d --rm --network none -e POSTGRES_HOST_AUTH_METHOD=trust \
  -e POSTGRES_DB=wedding postgres:19-trixie)
trap 'docker rm -f "$db" >/dev/null' EXIT
for ((attempt=0; attempt<60; attempt++)); do
  if docker exec "$db" pg_isready -q -h 127.0.0.1 -U postgres -d wedding; then break; fi
  sleep 1
done
docker exec "$db" pg_isready -q -h 127.0.0.1 -U postgres -d wedding
docker exec "$db" psql -X -v ON_ERROR_STOP=1 -U postgres -d wedding -q -c '
  create role wedding_owner login;
  grant create on database wedding to wedding_owner;
  grant create on schema public to wedding_owner;'
age -d -i "$identity" "$archive" |
  docker exec -i "$db" pg_restore --single-transaction --exit-on-error \
    --no-owner --no-acl -U wedding_owner -d wedding
docker exec "$db" psql -X -v ON_ERROR_STOP=1 -U wedding_owner -d wedding -x -c '
  select (select count(*) from schema_migrations) as migrations,
         (select count(*) from wedding.guests) as guests,
         (select count(*) from wedding.guests where revoked_at is not null) as revoked,
         (select count(*) from wedding.guests where token_rotated_at is not null) as rotated,
         (select count(*) from wedding.wishes where hidden_at is not null) as hidden,
         (select count(*) from wedding.rsvps) as rsvps,
         (select count(*) from wedding.wishes) as wishes,
         (select count(*) from wedding.characters) as characters,
         (select count(*) from wedding.guest_audit) as audit_events;'
