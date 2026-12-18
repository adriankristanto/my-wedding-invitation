#!/usr/bin/env bash
# Generate local configuration once. A new password would not reset an existing DB.
set -euo pipefail
cd "$(dirname "$0")/../.."
umask 077
set -C
origin=${1:-}
if [[ -n "$origin" && ! "$origin" =~ ^https://[a-z0-9][a-z0-9.-]*[a-z0-9]$ ]]; then
  echo "Expected https:// followed by the public hostname" >&2
  exit 1
fi
mkdir -p .private
while IFS= read -r line; do
  if [[ -n "$origin" ]]; then
    case "$line" in
      INVITATION_ORIGIN=*) line="INVITATION_ORIGIN=$origin" ;;
      BIND_IP=*) line="BIND_IP=0.0.0.0" ;;
      HTTP_PORT=*) line="HTTP_PORT=80" ;;
      HTTPS_PORT=*) line="HTTPS_PORT=443" ;;
    esac
  fi
  case "$line" in
    DB_*_PASSWORD=*)
      password=$(openssl rand -hex 32)
      printf '%s=%s\n' "${line%%=*}" "$password" ;;
    ADMIN_UID=*) echo "ADMIN_UID=$(id -u)" ;;
    ADMIN_GID=*) echo "ADMIN_GID=$(id -g)" ;;
    *) printf '%s\n' "$line" ;;
  esac
done < docker/production/env.example > .env.production
