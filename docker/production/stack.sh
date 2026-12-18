#!/usr/bin/env bash
# Both current and candidate releases use the same project, secrets and volumes.
set -euo pipefail
bundle=$(cd -P "$(dirname "$0")" && cd ../.. && pwd -P)
root=$(dirname "$bundle")
# Pin each service to the bundled image, even if the caller exported a tag.
unset API_IMAGE_TAG DB_IMAGE_TAG WEB_IMAGE_TAG
for target in API DB WEB; do
  grep -Eq "^${target}_IMAGE_TAG=[0-9a-f]{64}$" "$bundle/images.env" || exit 1
done
project=${WEDDING_PROJECT:-wedding-production}
compose=(docker compose --project-directory "$root" -p "$project"
  --env-file "$root/.env.production" --env-file "$bundle/images.env"
  -f "$bundle/docker-compose.prod.yml")

if [[ ${1:-} == recover-db ]]; then
  exec 9>"$root/deploy.lock"
  flock -n 9 || { echo "A deployment is already running" >&2; exit 1; }
  [[ "$bundle" == "$(cd "$root/current" && pwd -P)" ]] || {
    echo "Recover only from the last healthy release" >&2
    exit 1
  }
  # Compose would silently create an empty volume if the original were missing.
  volume="${project}_pgdata"
  docker volume inspect "$volume" >/dev/null
  image=$("${compose[@]}" config --images db)
  docker run --rm --network none --pull never --entrypoint sh \
    --mount "type=volume,src=$volume,dst=/var/lib/postgresql,readonly" \
    "$image" -ec 'test "$(cat "$PGDATA/PG_VERSION")" = "$PG_MAJOR"'
  "${compose[@]}" up -d --no-build --no-deps --wait --wait-timeout 120 db
  "${compose[@]}" exec -T db psql -X -U wedding_owner -d wedding -v ON_ERROR_STOP=1 \
    -c 'select count(*) as applied_migrations from schema_migrations'
  exit 0
fi
exec "${compose[@]}" "$@"
