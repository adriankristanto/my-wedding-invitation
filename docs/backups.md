# Off-site database backups

Production runs a host timer at midnight, 06:00, noon and 18:00 Jakarta time. Each run streams a compressed PostgreSQL archive through [age](https://github.com/FiloSottile/age) and uploads the encrypted file to a private Cloudflare R2 Standard bucket. A failed dump never reaches storage. A successful PUT and matching HEAD size record an upload. Only a restore proves the data is usable.

With healthy jobs, expect up to six hours of lost writes. Time a full recovery against a one-hour target. Both are goals. Keep the separate local pre-deploy dumps for upgrades. Protect private link CSVs and `.env.production` separately. The database contains token hashes and cannot recreate the links.

## Prepare once

1. On your Mac install age and Docker. Generate a dedicated key outside the repository. Save the **private** file in your password manager and keep an encrypted offline copy. Losing both copies makes recovery impossible. Share only the **public** recipient printed by the second command with the Droplet. Newer age releases default to hybrid keys. For compatibility with Ubuntu's older age package use the classic key option when available.

   ```sh
   umask 077
   age-keygen -pq=false -o ~/.wedding.agekey
   age-keygen -y ~/.wedding.agekey
   ```

   If your version does not recognise `-pq=false`, omit it. Never overwrite an existing key. Keep old identities until their last backups expire.

2. Create a dedicated **private** R2 Standard bucket with public access disabled. Configure both [bucket locks](https://developers.cloudflare.com/r2/buckets/bucket-locks/) to resist overwrites and deletion, and [lifecycle rules](https://developers.cloudflare.com/r2/buckets/object-lifecycles/) for automatic expiry. Match prefixes exactly, including the slash.

   | Prefix        | Runs starting in Jakarta time | Lock and expire after |
   | ------------- | ----------------------------- | --------------------- |
   | `daily/`      | Midnight hour                 | 30 days               |
   | `six-hourly/` | Other hours                   | 7 days                |

   Each object name contains the UTC start time, deployed 40-character Git commit and a random suffix. A persistent timer catches up once after downtime. It cannot reconstruct missed snapshots. Check both prefixes after the first day.

3. Create an [R2 API token](https://developers.cloudflare.com/r2/api/tokens/) with Object Read & Write scoped only to this bucket. Keep bucket administration off the host. Use a separate read-only token or the dashboard for recovery. Record the account ID, bucket, access key ID and secret access key privately.

4. Optionally create a [Healthchecks-compatible check](https://healthchecks.io/docs/http_api/) with a six-hour period, one-hour grace and a tested notification channel. Use its secret HTTPS ping URL without a trailing slash. The job sends an empty GET on success or appends `/fail` on failure. A missed ping can signal a dead host. A monitor outage logs a warning without invalidating a confirmed backup. Without a monitor you must check status manually.

## Install on the Droplet

After deploying a release containing these files, use an administrator shell. Install [AWS CLI v2](https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html) system-wide using the verified Linux installer. Review the units and admin script against the trusted release before installing them as root. Supply secrets on the host only. Never put credentials in the repository, GitHub Actions, command arguments or chat.

```sh
apt-get update
apt-get install -y age curl
sudo -u wedding aws --version
cd /home/wedding/wedding/current/docker/production/backup
test -e /etc/wedding-backup.env || install -m 600 env.example /etc/wedding-backup.env
sudoedit /etc/wedding-backup.env
install -m 755 admin.sh /usr/local/sbin/wedding-admin
install -m 644 wedding-backup.service wedding-backup.timer /etc/systemd/system/
systemctl daemon-reload
systemctl start wedding-backup.service
journalctl -u wedding-backup.service -n 20 --no-pager
```

Use the R2 S3 credentials for the standard global endpoint and a single public recipient. Leave `BACKUP_PING_URL` empty to disable pings. Confirm the object appears in R2, check the monitor and **run the restore drill below before importing guests**. Then enable scheduling.

```sh
systemctl enable --now wedding-backup.timer
systemctl list-timers wedding-backup.timer
cd /home/wedding/wedding
sudo -u wedding bash current/docker/production/backup/status.sh
```

The job runs as `wedding` and waits up to ten minutes for the deployment lock. It releases the lock before upload. Systemd retries after five minutes, with at most three starts per hour. Status exits nonzero for a missing marker or a snapshot older than seven hours. Check the journal, R2 permissions, free disk, timer and database health. After fixing the cause, run `systemctl reset-failed wedding-backup.service` and start it again. Check for a fresh object and successful ping. No need to restart the web app.

Reinstall the reviewed admin script or units when they change and reload systemd for unit changes. The scripts follow the active release. Rolling back to a release without these scripts interrupts backups. Keep a compatible release available.

## After an access or moderation change

Use `wedding-admin` over the pinned administrator SSH connection. It runs the CLI as `wedding`, then waits for a separate backup after guest revocation, token rotation, guest restoration, hiding a wish or restoring a wish. The raw Compose CLI bypasses this protection. Reports and reads need no extra backup.

```sh
wedding_ssh 'cd /home/wedding/wedding && wedding-admin guests revoke G003 --confirm G003'
wedding_ssh 'cd /home/wedding/wedding && wedding-admin wishes hide G001'
```

Keep a private record **off the Droplet** of the time, reference, action and confirmed object key for each change. Never put tokens or message text in that record. The snapshot's audit log cannot show later changes. Keep replacement link CSVs separately.

An edit can commit before an export or upload fails. The wrapper requests a snapshot even on a CLI error. If the edit succeeded and the backup failed (exit 2), **retry only the backup**. If interrupted, check guest or wish state and any pending export first. Wait for any running scheduled job to finish, then start a fresh job and confirm its key in R2 before distributing links.

```sh
wedding_ssh 'systemctl start wedding-backup.service && journalctl -u wedding-backup.service -n 10 --no-pager'
```

## Restore drill

Download a known-good object from the private bucket on your trusted Mac. Check its key and size against the journal when available. If the server is lost, use your independent records and trusted bucket history to choose a snapshot. Anyone with the public recipient can encrypt a file, so never restore an untrusted archive. From the repository root run the following with the path to your download.

```sh
bash docker/production/backup/verify.sh ~/.wedding.agekey ~/Downloads/backup.dump.age
```

The script streams the decrypted archive into a new, isolated PostgreSQL 19 container with no host mounts or network. It restores as a restricted owner, shows counts and removes the container and anonymous volume on exit. Compare the counts with expected guests, RSVPs, wishes, characters, migrations and audit events. Repeat monthly, after key changes and after major schema changes. Record the recovery time. CI uses synthetic data, a temporary key and stand-ins for R2 and the monitor.

## Rebuild an expired release

The normal release artifact expires after 14 days. On your Mac use the 40-character commit in the snapshot name, checked against your deployment history. If the artifact has expired, go to **Actions → Production image security → Run workflow** on `main`. Enter that commit in `recovery_sha`. Only first-parent commits on main qualify. A blank field runs the regular scan.

The recovery run rebuilds images, runs smoke tests, scans and rehearses the release. It publishes a separate `recovery-<sha>` artifact and never deploys. Updated base images can change the image IDs. If dependencies or security checks prevent a rebuild, fix the build on main and rehearse a newer compatible commit. Never skip the checks.

From the repository root, use the successful recovery run ID. For an unexpired original release, use the push run ID and `wedding-$sha` instead. Transfer only to a fresh replacement with its SSH fingerprint verified.

```sh
set -eo pipefail
sha=REPLACE_WITH_FULL_COMMIT
run=REPLACE_WITH_RUN_ID
bundle=$(mktemp -d)
gh run download "$run" -n "recovery-$sha" -D "$bundle"
test "$(cat "$bundle/version")" = "$sha"
test -s "$bundle/images.tar.gz"
tar -C "$bundle" -cf - . | wedding_ssh 'sudo -u wedding bash -ec "umask 077
  cd /home/wedding
  mkdir -p wedding
  mkdir wedding/release.NEW
  tar -xf - -C wedding/release.NEW"'
```

## Recover after losing the database

1. Stop new writes, pause deployments and the timer, preserve the old volume and select the last trusted snapshot before the incident. Verify it on your Mac first. Reconcile anything newer from a trusted source. If the host was compromised, rotate credentials and investigate the snapshot's origin before continuing.
2. Prepare a **new, empty replacement host** using the [server guide](digitalocean.md). Keep public access closed and DNS unchanged. Stage the [matching release](#rebuild-an-expired-release) in a fresh directory under `~/wedding` without activating it. As `wedding` in that directory, load the bundled images, create the configuration and provision only the database.

   ```sh
   set -eu
   umask 077
   test ! -e ../.env.production
   test ! -e ../current
   docker load -i images.tar.gz
   bash docker/production/init.sh https://adrianplusjosephine.com
   mv .env.production ../
   mkdir ../.private
   bash docker/production/stack.sh up -d --no-build --wait db
   bash docker/production/stack.sh run -T --rm --no-deps provision
   ```

3. On the Mac point the pinned administrator SSH function from the server guide at the verified **replacement**. Replace `release.NEW` with the actual directory. Stream the tested object over SSH. Keep the private key on the Mac. [Single-transaction restore](https://www.postgresql.org/docs/current/app-pgrestore.html) rolls back SQL errors. If either side fails, discard the isolated replacement and investigate. Never run this against a serving database.

   ```sh
   set -o pipefail
   age -d -i ~/.wedding.agekey ~/Downloads/backup.dump.age |
     wedding_ssh 'sudo -u wedding bash /home/wedding/wedding/release.NEW/docker/production/stack.sh exec -T db pg_restore --single-transaction --exit-on-error --no-owner --no-acl -U wedding_owner -d wedding'
   ```

4. **Keep the web ports closed.** As `wedding` in the replacement release, check migration compatibility and reapply grants before using the restricted CLI. Compare each affected reference with your independent records, including changes made after the snapshot.

   ```sh
   stack() { bash docker/production/stack.sh "$@"; }
   stack run -T --rm --no-deps migrate node dist/db/migrate.js --check
   stack run -T --rm --no-deps migrate
   stack exec -T db psql -X -v ON_ERROR_STOP=1 -U wedding_owner -d wedding -c '
     select g.reference, g.revoked_at, g.token_rotated_at, w.hidden_at
     from wedding.guests g left join wedding.wishes w on w.guest_id = g.id
     order by g.reference'
   ```

   - Revoke any invitation that should still be disabled. An old snapshot can reactivate a revoked link.
   - For missing rotations or restorations, invalidate the old token. Issue and privately back up a fresh replacement only for confirmed active guests.
   - Re-hide moderated wishes and review the current text before restoring visibility. Compare RSVP totals and guest references with trusted exports.
   - Use `stack run -T --rm --no-deps admin` in place of `pnpm admin` in the [guest guide](guest-administration.md) during isolated recovery. Repeat the query, verify every correction and keep uncertain invitations revoked and wishes hidden. If you cannot determine the affected references, keep the site offline until reconciled.

5. When ready for cutover, open the web ports, update DNS for TLS and run `bash docker/production/activate.sh "$(cat version)" https://adrianplusjosephine.com` as `wedding`. This reapplies grants and pending migrations. Verify HTTPS, database health, an existing guest link and the admin RSVP summary. Update the deployment host and pinned SSH key, reinstall backups and confirm a new restore before resuming releases.
