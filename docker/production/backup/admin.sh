#!/usr/bin/env bash
# Install as /usr/local/sbin/wedding-admin, owned by root. Only the systemd
# manager needs access to the environment file. Release code runs as wedding.
set -euo pipefail
root=/home/wedding/wedding
scripts=$root/current/docker/production

# The CLI can commit before publishing a private CSV. Even an error after
# that point warrants a fresh snapshot. Preserve the original CLI status.
result=0
sudo -u wedding bash "$scripts/stack.sh" run -T --rm --no-deps admin "$@" || result=$?
case "${1:-} ${2:-}" in
  "guests revoke"|"guests rotate-token"|"guests restore"|"wishes hide"|"wishes restore")
    # Each edit needs a new dump, even if a scheduled job is already running.
    if ! systemd-run --quiet --wait --pipe --collect --uid=wedding \
      --working-directory="$root" --property=EnvironmentFile=/etc/wedding-backup.env \
      --property=RuntimeMaxSec=15min --property=PrivateTmp=yes --property=NoNewPrivileges=yes \
      /usr/bin/bash "$scripts/backup/backup.sh"; then
      if (( result == 0 )); then
        echo "Admin command succeeded, but backup failed. Retry only the backup." >&2
        exit 2
      fi
      echo "Admin command and backup failed. Check database state before retrying." >&2
    fi
    ;;
esac
exit "$result"
