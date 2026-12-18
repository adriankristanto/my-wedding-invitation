#!/usr/bin/env bash
# Run from the deployment root. The host only needs the public age recipient.
set -euo pipefail
umask 077
export -n R2_ACCESS_KEY_ID R2_SECRET_ACCESS_KEY BACKUP_PING_URL

# An external monitor also detects a timer that never ran. Pass its secret URL
# through stdin, send no diagnostics and never follow redirects.
finish() {
  local result=$? url=${BACKUP_PING_URL:-} code
  if [[ -n "$tmp" ]]; then rm -rf -- "$tmp"; fi
  if [[ -n "$url" ]]; then
    if (( result != 0 )); then url="$url/fail"; fi
    if ! [[ "$url" =~ ^https://[a-zA-Z0-9./:_-]+$ ]] ||
      ! code=$(printf 'url = "%s"\n' "$url" | curl -q --config - --silent \
        --max-time 10 --output /dev/null --write-out '%{http_code}') ||
      [[ "$code" != 2?? ]]; then
      echo "Backup monitor did not acknowledge the ping" >&2
    fi
  fi
  exit "$result"
}
tmp=
trap finish EXIT

: "${R2_ACCOUNT_ID:?Missing R2 account}" "${R2_BUCKET:?Missing R2 bucket}"
: "${R2_ACCESS_KEY_ID:?Missing R2 key}" "${R2_SECRET_ACCESS_KEY:?Missing R2 secret}"
: "${AGE_RECIPIENT:?Missing age recipient}"
[[ "$R2_ACCOUNT_ID" =~ ^[a-f0-9]{32}$ ]] || { echo "Invalid R2 account" >&2; exit 1; }
[[ "$AGE_RECIPIENT" =~ ^age1[a-z0-9]+$ ]] || { echo "Expected a public age key" >&2; exit 1; }
r2() {
  AWS_ACCESS_KEY_ID=$R2_ACCESS_KEY_ID AWS_SECRET_ACCESS_KEY=$R2_SECRET_ACCESS_KEY \
    AWS_EC2_METADATA_DISABLED=true AWS_REQUEST_CHECKSUM_CALCULATION=when_required \
    aws --region auto --endpoint-url "https://$R2_ACCOUNT_ID.r2.cloudflarestorage.com" \
    s3api "$@" --bucket "$R2_BUCKET" --key "$key"
}

tmp=$(mktemp -d)
# A failed pg_dump may still produce valid ciphertext. Check the entire pipeline
# before allowing a PUT. Never stage the plaintext dump on the host.
# Serialize scheduled and post-admin jobs through publication of backup-status.
# A later snapshot must never be replaced by a slower, older upload.
exec 8>backup.lock
flock -w 600 8 || { echo "Timed out waiting for backup" >&2; exit 1; }
exec 9>deploy.lock
flock -w 600 9 || { echo "Timed out waiting for deployment" >&2; exit 1; }
# Read the version under the same lock as the dump, even during a release.
version=$(cat current/version)
[[ "$version" =~ ^[0-9a-f]{40}$ ]] || { echo "Invalid release version" >&2; exit 1; }
started=$(date +%s)
prefix=six-hourly
if [[ $(TZ=Asia/Jakarta date +%H) == 00 ]]; then prefix=daily; fi
suffix=$(openssl rand -hex 8)
key="$prefix/$(date -u +%Y%m%dT%H%M%SZ)-$version-$suffix.dump.age"
bash current/docker/production/stack.sh exec -T db pg_dump -U wedding_owner -d wedding -Fc --no-acl |
  age -r "$AGE_RECIPIENT" -o "$tmp/backup.age"
exec 9>&-

r2 put-object --body "$tmp/backup.age" >/dev/null
remote=$(r2 head-object --query ContentLength --output text)
if [[ "$remote" != "$(stat -c %s "$tmp/backup.age")" ]]; then
  echo "Backup size verification failed" >&2
  exit 1
fi
# Only publish confirmed snapshots. A failure preserves the last good marker.
printf '%s %s\n' "$started" "$key" > "backup-status.$suffix"
mv -f "backup-status.$suffix" backup-status
echo "Uploaded and checked $key ($remote bytes)"
