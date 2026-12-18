#!/bin/sh
set -eu

psql -X -w -v ON_ERROR_STOP=1 -U postgres -f /roles.sql

# Verify actual TCP authentication, including credentials on an existing volume.
verify_login() {
  PGPASSWORD="$2" psql -X -w -v ON_ERROR_STOP=1 -U "$1" -c 'select 1' >/dev/null
}
verify_login wedding_owner "$OWNER_PASSWORD"
verify_login wedding_api "$API_PASSWORD"
verify_login wedding_admin "$ADMIN_PASSWORD"
