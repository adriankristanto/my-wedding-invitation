#!/usr/bin/env bash
# Generate local configuration once. A new password would not reset an existing DB.
set -euo pipefail
cd "$(dirname "$0")/../.."
umask 077
set -C
mkdir -p .private
while IFS= read -r line; do
  case "$line" in
    DB_*_PASSWORD=*)
      password=$(openssl rand -hex 32)
      printf '%s=%s\n' "${line%%=*}" "$password" ;;
    ADMIN_UID=*) echo "ADMIN_UID=$(id -u)" ;;
    ADMIN_GID=*) echo "ADMIN_GID=$(id -g)" ;;
    *) printf '%s\n' "$line" ;;
  esac
done < docker/production/env.example > .env.production
