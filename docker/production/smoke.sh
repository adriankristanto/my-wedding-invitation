#!/usr/bin/env bash
# Exercise a disposable production build with synthetic data only.
set -euo pipefail
cd "$(dirname "$0")/../.."
umask 077
project="wedding-smoke-$(openssl rand -hex 8)"
scratch=$(mktemp -d)
export BIND_IP=127.0.0.1 HTTP_PORT=18081 HTTPS_PORT=18444
export INVITATION_ORIGIN="https://localhost:$HTTPS_PORT"
export ADMIN_DIR="$scratch"
export API_IMAGE_TAG="$project-local" DB_IMAGE_TAG="$project-local" WEB_IMAGE_TAG="$project-local"
ADMIN_UID=$(id -u)
ADMIN_GID=$(id -g)
export ADMIN_UID ADMIN_GID
for key in DB_ROOT_PASSWORD DB_OWNER_PASSWORD DB_API_PASSWORD DB_ADMIN_PASSWORD; do
  password=$(openssl rand -hex 32)
  export "$key=$password"
done

# Never load the developer's .env or target an existing Compose project.
touch "$scratch/empty.env"
stack() {
  docker compose --env-file "$scratch/empty.env" -p "$project" -f docker-compose.prod.yml "$@"
}
cleanup() {
  stack down --volumes --rmi local
  # Compose leaves explicitly tagged images behind.
  docker image rm "wedding-api:$project-local" "wedding-db:$project-local" "wedding-web:$project-local" >/dev/null 2>&1 || true
  rm -rf -- "$scratch"
}
trap cleanup EXIT

expect_failure() {
  local reason=$1
  shift
  if "$@" >"$scratch/failure.log" 2>&1; then
    echo "Expected failure containing $reason" >&2
    exit 1
  fi
  if ! grep -Fq "$reason" "$scratch/failure.log"; then
    echo "Command failed without the expected diagnostic: $reason" >&2
    exit 1
  fi
}
sql() {
  stack exec -T db psql -X -v ON_ERROR_STOP=1 -U postgres -d wedding -c "$1"
}

# Simulate an interrupted first boot. A failed setup must be recoverable
# on the initialized volume without deleting data or resetting passwords.
echo "Checking role provisioning and recovery"
if [[ ${1:-} == --prebuilt ]]; then
  for target in api web db; do
    docker tag "wedding-security-review:$target" "wedding-$target:$project-local"
  done
else
  stack build --pull api web db
fi
stack up --no-build -d --wait --wait-timeout 120 db
sql 'create role wedding_admin nologin'
expect_failure 'Expected restricted wedding login roles' stack run --rm --no-deps provision
sql 'drop role wedding_admin'
stack up --no-build -d --wait --wait-timeout 120
expect_failure 'password authentication failed' stack run --rm --no-deps -e API_PASSWORD=incorrect provision

echo "Checking migration and origin guards"
sql "insert into schema_migrations (filename) values ('999_future.sql')"
expect_failure 'migrations missing from this build: 999_future.sql' stack run --rm --no-deps migrate
sql "delete from schema_migrations where filename = '999_future.sql'"
expect_failure 'matching HTTPS_PORT' stack exec -T -e INVITATION_ORIGIN=https://localhost web sh /web.sh check

stack exec -T web cat /data/caddy/pki/authorities/local/root.crt > "$scratch/root.crt"
request() {
  curl -fsS --cacert "$scratch/root.crt" --max-time 10 "$@"
}
redirect=$(curl -sS -o /dev/null -w '%{redirect_url}' "http://localhost:$HTTP_PORT/i/test")
[[ "$redirect" == "$INVITATION_ORIGIN/i/test" ]]
request "$INVITATION_ORIGIN/api/health" | grep -q '"db":"connected"'
stack run --rm admin guests add G001 --name Tester --seats 2 --language id --output /private/links.csv
link=$(tail -1 "$scratch/links.csv" | cut -d, -f4)
[[ "$link" == "$INVITATION_ORIGIN/i/"* ]]

echo "Checking www redirects preserve the guest link in one hop"
guest_path="${link#"$INVITATION_ORIGIN"}/play?source=family%20chat&lang=en"
for origin in "http://www.localhost:$HTTP_PORT" "https://www.localhost:$HTTPS_PORT"; do
  redirect=$(request --noproxy '*' --resolve "www.localhost:${origin##*:}:127.0.0.1" \
    -o /dev/null -w '%{http_code} %{redirect_url}' "$origin$guest_path")
  [[ "$redirect" == "308 $INVITATION_ORIGIN$guest_path" ]]
done

invite="$INVITATION_ORIGIN/api/invites/${link##*/}"
request "$link/play" | grep -q 'id="root"'
request -D "$scratch/headers" "$invite" | grep -q '"name":"Tester"'
grep -qi '^cache-control: no-store' "$scratch/headers"
request "$invite" | grep -Fq '"defaultLanguage":"id"'
stack run --rm admin guests update G001 --language zh-Hant
request "$invite" | grep -Fq '"defaultLanguage":"zh-Hant"'
request -X PUT -H 'Content-Type: application/json' -d '{"isAttending":true}' "$invite/rsvps/mine" | grep -Fq '"attendanceInferred":true'
stack run --rm admin rsvps list --inferred | grep -q G001
stack run --rm admin rsvps update G001 --attending 1
request "$invite" | grep -Fq '"attendanceCount":1'
request -X PUT -H 'Content-Type: application/json' -d '{"isAttending":true,"attendanceCount":2,"expectedRevision":2}' "$invite/rsvps/mine" | grep -Fq '"revision":3'
expect_failure 'Correct the RSVP' stack run --rm admin guests update G001 --seats 1
request -X PUT -H 'Content-Type: application/json' -d '{"message":"Congratulations!"}' "$invite/wishes/mine" >/dev/null
request -X PUT -H 'Content-Type: application/json' -d '{"customisations":{"hair":"bob"}}' "$invite/characters/mine" >/dev/null

echo "Checking moderation with the production API and admin roles"
expect_failure 'permission denied' sql 'set role wedding_api; update wedding.wishes set hidden_at = now() where false'
stack run --rm admin guests add G002 --name Viewer --seats 1 --output /private/viewer.csv
viewer_link=$(tail -1 "$scratch/viewer.csv" | cut -d, -f4)
viewer="$INVITATION_ORIGIN/api/invites/${viewer_link##*/}"
request "$viewer/wishes" | grep -Fq 'Congratulations!'
request "$viewer/characters" | grep -Fq 'Congratulations!'
stack run --rm admin wishes hide G001
stack run --rm admin wishes mark-read G001 --revision 1
request -X PUT -H 'Content-Type: application/json' -d '{"message":"Edited wish"}' "$invite/wishes/mine" >/dev/null
stack run --rm admin wishes list --unread | grep -Fq 'G001  [unread, hidden]  revision 2'
request "$viewer/wishes" | grep -Fq '"total":0'
request "$viewer/characters" | grep -Fq '"wishMessage":null'
stack run --rm admin wishes restore G001 --revision 2
request "$viewer/wishes" | grep -Fq 'Edited wish'
request "$viewer/characters" | grep -Fq 'Edited wish'

track=$(stack exec -T web sh -c 'cd /srv && ls assets/*.mp3 | head -1')
status=$(request --range 0-9 -o "$scratch/audio" -w '%{http_code}' "$INVITATION_ORIGIN/$track")
[[ "$status" == 206 && $(wc -c < "$scratch/audio") -eq 10 ]]
for path in assets/missing.js api/invites/unknown; do
  status=$(curl -sS --cacert "$scratch/root.crt" -D "$scratch/headers" -o /dev/null -w '%{http_code}' "$INVITATION_ORIGIN/$path")
  [[ "$status" == 404 ]]
  if grep -qi immutable "$scratch/headers"; then exit 1; fi
done

echo "Checking readiness when the upstream API is unavailable"
stack stop api
if stack exec -T web sh /web.sh check >/dev/null 2>&1; then
  echo "Web readiness passed with a stopped API" >&2
  exit 1
fi

# Compose discards container logs on down. Inspect each set before removal.
check_private_logs() {
  stack logs > "$scratch/logs"
  if grep -Fq -e "${link##*/}" -e "${viewer_link##*/}" "$scratch/logs"; then
    echo "Invitation token found in container logs" >&2
    exit 1
  fi
}
check_private_logs

# Containers can be replaced without losing the DB or Caddy's local CA.
stack down
stack up -d --no-build --wait --wait-timeout 120
request "$invite" | grep -q '"isAttending":true'
stack run --rm admin rsvps list --status attending | grep -q G001
check_private_logs
echo "Production smoke test passed."
