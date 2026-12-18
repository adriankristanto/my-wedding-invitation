#!/usr/bin/env bash
# Run only inside the isolated release rehearsal. No live bucket or credentials.
set -euo pipefail
umask 077
[[ "${WEDDING_PROJECT:-}" == wedding-rehearsal-* ]] || exit 1
verify=$(cd "$(dirname "$0")" && pwd)/backup/verify.sh
cd "${1:?Expected rehearsal directory}"
export fixtures="$PWD/backup-test"
mkdir "$fixtures"
export PATH="$fixtures:$PATH"
export R2_ACCOUNT_ID=00000000000000000000000000000000 R2_BUCKET=test-bucket
export R2_ACCESS_KEY_ID=example R2_SECRET_ACCESS_KEY=example
age-keygen -o "$fixtures/test.agekey" 2>/dev/null
AGE_RECIPIENT=$(age-keygen -y "$fixtures/test.agekey")
export AGE_RECIPIENT
cat > "$fixtures/aws" <<'MOCK'
#!/usr/bin/env bash
set -eu
[[ "$1 $2 $3 $4 $5" == "--region auto --endpoint-url https://$R2_ACCOUNT_ID.r2.cloudflarestorage.com s3api" ]] || exit 1
operation=$6
shift 6
while (( $# )); do
  case "$1" in
    --body) body=$2 ;;
    --key) key=$2 ;;
    --bucket) [[ "$2" == test-bucket ]] || exit 1 ;;
  esac
  shift 2
done
[[ "$key" =~ ^(daily|six-hourly)/[0-9]{8}T[0-9]{6}Z-[0-9a-f]{16}\.dump\.age$ ]] || exit 1
case "$operation" in
  put-object)
    [[ "${fail_upload:-}" != yes ]] || exit 1
    grep -aq '^age-encryption.org/v1' "$body"
    echo "$key" > "$fixtures/key"
    cp "$body" "$fixtures/upload.age" ;;
  head-object)
    [[ "$key" == "$(cat "$fixtures/key")" ]] || exit 1
    if [[ "${bad_size:-}" == yes ]]; then echo 1; else stat -c %s "$fixtures/upload.age"; fi ;;
  *) exit 1 ;;
esac
MOCK
cat > "$fixtures/curl" <<'MOCK'
#!/usr/bin/env bash
set -eu
[[ "$*" != *test.invalid* ]] || exit 1
cat > "$fixtures/ping"
echo "${ping_response:-200}"
MOCK
cat > "$fixtures/date" <<'MOCK'
#!/usr/bin/env bash
if [[ "$1" == +%H && "$TZ" == Asia/Jakarta ]]; then
  echo "${test_hour:-06}"
else
  exec /bin/date "$@"
fi
MOCK
chmod 700 "$fixtures/aws" "$fixtures/curl" "$fixtures/date"
export BACKUP_PING_URL=https://test.invalid/heartbeat
status="$PWD/current/docker/production/backup/status.sh"
job="$PWD/current/docker/production/backup/backup.sh"
expect_failure() {
  if "$@" >"$fixtures/failure.log" 2>&1; then
    echo "Unexpected success in backup failure test" >&2
    exit 1
  fi
}

# Even a partial dump encrypts successfully. Nothing should reach the bucket.
mkdir -p "$fixtures/current/docker/production"
echo 'echo partial; exit 42' > "$fixtures/current/docker/production/stack.sh"
(cd "$fixtures" && expect_failure bash "$job")
[[ ! -e "$fixtures/upload.age" ]] || exit 1
expect_failure env AGE_RECIPIENT=invalid bash "$job"
[[ ! -e "$fixtures/upload.age" ]] || exit 1
expect_failure env fail_upload=yes bash "$job"
grep -Fxq 'url = "https://test.invalid/heartbeat/fail"' "$fixtures/ping"
expect_failure bash "$status"
bash "$job"
grep -q '^six-hourly/' "$fixtures/key"
grep -Fxq 'url = "https://test.invalid/heartbeat"' "$fixtures/ping"
bash "$status"
cp backup-status "$fixtures/confirmed"
bash "$verify" "$fixtures/test.agekey" "$fixtures/upload.age" > "$fixtures/result"
for name in guests rsvps wishes; do
  grep -Eq "^$name +\| 1$" "$fixtures/result"
done
head -c 100 "$fixtures/upload.age" > "$fixtures/truncated.age"
expect_failure bash "$verify" "$fixtures/test.agekey" "$fixtures/truncated.age"
expect_failure env bad_size=yes bash "$job"
cmp backup-status "$fixtures/confirmed"
grep -Fxq 'url = "https://test.invalid/heartbeat/fail"' "$fixtures/ping"
# A monitor outage cannot invalidate an otherwise confirmed midnight backup.
env test_hour=00 ping_response=503 bash "$job" 2>"$fixtures/monitor.log"
grep -q 'monitor did not acknowledge' "$fixtures/monitor.log"
grep -q ' daily/' backup-status
bash "$status"
echo '1000000000 stale' > backup-status
expect_failure bash "$status"
echo "Encrypted backup rehearsal passed."
