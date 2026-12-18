#!/usr/bin/env bash
# Run only against a fresh local production stack. No real guest links or .env.
set -euo pipefail
cd "$(dirname "$0")/../.."
mode=${1:-smoke}
case "$mode" in
  smoke|full) ;;
  *) echo "Usage: bash tests/load/run.sh [smoke|full]" >&2; exit 2 ;;
esac
endpoint=${DOCKER_HOST:-$(docker context inspect --format '{{.Endpoints.docker.Host}}')}
if [[ $endpoint != unix://* ]]; then
  echo "Use a local Docker socket" >&2
  exit 1
fi
export DOCKER_HOST="$endpoint"
unset DOCKER_CONTEXT
umask 077
project="wedding-load-$(openssl rand -hex 8)"
scratch=$(mktemp -d)
export BIND_IP=127.0.0.1 HTTP_PORT=18085 HTTPS_PORT=18445
export INVITATION_ORIGIN="https://localhost:$HTTPS_PORT" ADMIN_DIR="$scratch"
export API_IMAGE_TAG="$project-local" DB_IMAGE_TAG="$project-local" WEB_IMAGE_TAG="$project-local"
ADMIN_UID=$(id -u)
ADMIN_GID=$(id -g)
export ADMIN_UID ADMIN_GID
for key in DB_ROOT_PASSWORD DB_OWNER_PASSWORD DB_API_PASSWORD DB_ADMIN_PASSWORD; do
  password=$(openssl rand -hex 32)
  export "$key=$password"
done
touch "$scratch/empty.env"
stack() {
  docker compose --env-file "$scratch/empty.env" -p "$project" -f docker-compose.prod.yml "$@"
}
cleanup() {
  local status=$? failed=0 remaining
  # k6 normally removes itself. An interrupted run may still own the web network.
  if ! remaining=$(docker ps -aq --filter "name=^/${project}-k6$"); then
    failed=1
  elif [[ -n "$remaining" ]]; then
    docker rm -f "$project-k6" >/dev/null || failed=1
  fi
  stack down --volumes || failed=1
  docker image rm "wedding-api:$project-local" "wedding-db:$project-local" "wedding-web:$project-local" >/dev/null || failed=1
  rm -rf -- "$scratch" || failed=1
  if (( failed )); then
    echo "Cleanup failed. Check resources for $project and $scratch" >&2
    if (( status == 0 )); then status=1; fi
  fi
  exit "$status"
}
trap cleanup EXIT
trap 'exit 130' INT TERM

stack build api db web
stack up -d --no-build --wait --wait-timeout 120
stack exec -T web cat /data/caddy/pki/authorities/local/root.crt > "$scratch/root.crt"
stack exec -T web ls /srv/assets > "$scratch/assets.txt"
awk 'BEGIN {
  print "reference,name,seat_limit"
  for(i=1;i<=250;i++) printf "G%03d,Guest %03d,2\n",i,i
}' > "$scratch/guests.csv"
stack run --rm --no-deps admin guests import /private/guests.csv --apply --output /private/links.csv

# Check the real limiter before switching to the local capacity test entry point.
stack exec -T web sh -eu <<'SH'
for i in $(seq 1 101); do
  expected=404
  if [ "$i" = 101 ]; then expected=429; fi
  code=$(curl -sS --max-time 5 --cacert /data/caddy/pki/authorities/local/root.crt \
    -o /dev/null -w '%{http_code}' "$INVITATION_ORIGIN/api/invites/unknown")
  if [ "$code" != "$expected" ]; then
    echo "Unexpected status $code on limiter request $i" >&2
    exit 1
  fi
done
echo "Rate limit verified on request 101"
SH
stack -f tests/load/capacity.yml up --no-build --no-deps --wait --wait-timeout 60 -d api
web=$(stack ps -q web)
run_stage() {
  echo "Running $1 on $project"
  docker run --rm --name "$project-k6" --network "container:$web" \
    --user "$ADMIN_UID:$ADMIN_GID" -e SSL_CERT_FILE=/fixtures/root.crt \
    -v "$scratch:/fixtures:ro" -v "$PWD/tests/load:/tests:ro" \
    grafana/k6:1.6.1@sha256:a5ad6bc089a08d77c3ec49f3db8c6fa7a148e4073efcac44c675dbaf3568d8e1 run --quiet --no-usage-report -e "STAGE=$1" /tests/guest.js
}
run_stage smoke
expected=1
if [[ $mode == full ]]; then
  run_stage normal
  run_stage busy
  run_stage spike
  expected=226
fi
result=$(stack exec -T db psql -XAt -v ON_ERROR_STOP=1 -v submitted="$expected" \
  -U postgres -d wedding < tests/load/verify.sql)
if [[ $result != ok ]]; then
  echo "Unexpected final state for: $result" >&2
  exit 1
fi
echo "Verified all 250 invitations, including $expected RSVPs and their wishes and avatars"
for service in db api web; do
  state=$(docker inspect --format '{{.State.Health.Status}} {{.RestartCount}}' "$(stack ps -q "$service")")
  echo "$service health and restarts: $state"
  [[ $state == 'healthy 0' ]] || exit 1
done
