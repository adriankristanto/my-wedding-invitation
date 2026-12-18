#!/usr/bin/env bash
# Run inside a newly unpacked release directory on the Docker host.
set -euo pipefail
umask 077
cd "$(dirname "$0")/../.."
root=$(dirname "$(pwd -P)")
version=$(cat version)
[[ "$version" =~ ^[0-9a-f]{40}$ && "$version" == "${1:?Expected commit SHA}" ]] || exit 1
origin=${2:?Expected invitation origin}
exec 9>"$root/deploy.lock"
flock -n 9 || { echo "A deployment is already running" >&2; exit 1; }

if [[ ! -f "$root/.env.production" ]]; then
  [[ ! -L "$root/current" && ! -e "$root/current" ]] || { echo "Restore the missing production configuration" >&2; exit 1; }
  bash docker/production/init.sh "$origin"
  mkdir -p "$root/.private"
  mv .env.production "$root/.env.production"
fi
grep -Fxq "INVITATION_ORIGIN=$origin" "$root/.env.production" || {
  echo "Deployment origin differs from the existing server configuration" >&2
  exit 1
}

docker load -i images.tar.gz
rm images.tar.gz
stack() { bash docker/production/stack.sh "$@"; }
previous() { bash "$root/current/docker/production/stack.sh" "$@"; }

# Resolve all release images before touching the running services.
images=$(stack config --images)
while IFS= read -r image; do
  docker image inspect "$image" >/dev/null
done <<< "$images"

check_schema=(run --rm -T --no-deps migrate node dist/db/migrate.js --check)
start=(up -d --no-build --wait --wait-timeout 180)
if [[ -L "$root/current" ]]; then
  # Never create a replacement DB or skip the backup when the existing DB is down.
  mkdir -p "$root/backups"
  backup="$root/backups/$(date -u +%Y%m%dT%H%M%SZ)-$(basename "$PWD").dump"
  if ! previous exec -T db pg_dump -U wedding_owner -d wedding -Fc --no-acl > "$backup.partial"; then
    rm -f "$backup.partial"
    echo "Backup failed. If PostgreSQL is down, run current/docker/production/stack.sh recover-db via bash, then retry." >&2
    exit 1
  fi
  mv "$backup.partial" "$backup"
  # Run only the candidate's history check against the live DB. No replacement yet.
  stack "${check_schema[@]}"
fi

if ! stack "${start[@]}"; then
  echo "Activation failed for $version" >&2
  if [[ -L "$root/current" ]]; then
    # An earlier migration may have committed before a later step failed.
    # Never restore a dump over live guest writes or start an incompatible API.
    if ! previous "${check_schema[@]}"; then
      echo "Cannot confirm prior schema compatibility. Check DB availability and deploy a compatible build." >&2
    elif previous "${start[@]}"; then
      echo "Recovered previous release $(cat "$root/current/version")" >&2
    else
      echo "Recovery failed. Inspect the previous services before retrying." >&2
    fi
  fi
  exit 1
fi
ln -s "$(basename "$(pwd -P)")" "$root/next-$$"
mv -Tf "$root/next-$$" "$root/current"
echo "Healthy deployment: $version"
