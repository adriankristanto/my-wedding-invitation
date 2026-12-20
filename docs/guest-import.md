# Import wedding invitations from a Mac

Run these commands in **one Terminal window on your Mac**. The examples use a batch called `beta`. Use fresh filenames for each later batch. Stop if any command fails.

For [RSVP reports and wish moderation](production-admin.md) or a [file that already exists](production-admin.md#file-already-exists), see the server admin guide.

**Already uploaded the beta CSV?** Set up the connection in step 1, then skip to [the preview](#3-preview-the-import). You can repeat the preview safely.

## 1. Set up the connection

Use the administrator key and the [verified Droplet host key](digitalocean.md#prepare-the-server-once). Replace `YOUR_DROPLET_IPV4` with the Droplet's public address. These settings last only for this shell session.

```sh
ip=YOUR_DROPLET_IPV4
wedding_options=(
  -i "$HOME/.ssh/wedding_admin"
  -o IdentitiesOnly=yes
  -o StrictHostKeyChecking=yes
  -o "UserKnownHostsFile=$HOME/.ssh/wedding_known_hosts"
)
wedding_ssh() {
  ssh "${wedding_options[@]}" "root@$ip" "$@"
}
wedding_ssh 'cd /home/wedding/wedding && wedding-admin rsvps summary'
```

`wedding_ssh` runs a command on the Droplet. `scp` copies files over SSH. Either can transfer a CSV. Here we upload through SSH so the `wedding` user creates the file directly, then download the result with `scp`.

| Where           | Input CSV                                        |
| --------------- | ------------------------------------------------ |
| Mac             | `~/Downloads/beta-guests.csv`                    |
| Droplet         | `/home/wedding/wedding/.private/beta-guests.csv` |
| Admin container | `/private/beta-guests.csv`                       |

The container sees the Droplet's `.private` directory as `/private`. Run admin commands from `/home/wedding/wedding` because the restricted `wedding` user cannot access `/root`. If Compose reports `stat .: permission denied`, check the working directory first.

## 2. Prepare and upload the CSV

[Prepare the sheet](guest-administration.md#import-from-google-sheets) and download it as UTF-8 CSV. Use `reference,name,seat_limit,default_language` or keep the original three columns. Set the optional language to `en`, `id` or `zh-Hant`. A blank uses English for a new guest and keeps the current default for an existing guest. The first column is singular. Keep each invitation's reference fixed across batches.

```sh
wedding_ssh 'cd /home/wedding/wedding && sudo -u wedding sh -c "
  umask 077
  set -C
  cat > .private/beta-guests.csv
"' < "$HOME/Downloads/beta-guests.csv"
```

The Mac reads the file with `<`. The remote shell writes it with `>`. The file is private to its owner and `set -C` prevents overwriting an existing CSV. If you need to correct or retry an upload, choose a new filename and use it throughout the remaining steps.

Compare the first column of these two outputs. Matching SHA-256 checksums confirm the files are identical.

```sh
shasum -a 256 "$HOME/Downloads/beta-guests.csv"
wedding_ssh 'cd /home/wedding/wedding && sha256sum .private/beta-guests.csv'
```

If you corrected the header in a separate copy, compare against the corrected copy.

## 3. Preview the import

```sh
wedding_ssh 'cd /home/wedding/wedding && wedding-admin guests import /private/beta-guests.csv --dry-run'
```

For six new invitations, expect `New 6, modified 0, unchanged or skipped 0`. Check the count against the number of invitations, including one row per couple. Review any shared-name warnings or unexpected changes. The preview rolls back without creating guests or issuing links.

**Stop here for a dry run.** Continue only when the preview matches your intent.

## 4. Import and generate links

This step writes to production. Use the same input you previewed and a new output filename. If the preview shows modifications, [review the update rules](guest-administration.md#import-from-google-sheets) first.

```sh
wedding_ssh 'cd /home/wedding/wedding && wedding-admin guests import /private/beta-guests.csv --apply --output /private/beta-links.csv'
wedding_ssh 'cd /home/wedding/wedding && wedding-admin rsvps summary'
```

Check the number of issued links and the new invitation total. Only new invitations produce links. Repeating an unchanged import cannot recreate the original URLs.

If publication was interrupted, keep the `.pending` file private. Follow [the server recovery instructions](production-admin.md#recover-an-interrupted-link-export). Never send links from an unverified file.

## 5. Download the private links to your Mac

Create a fresh, owner-only directory outside the repository. The `&&` prevents copying over a previous batch if the directory already exists.

```sh
mkdir -m 700 "$HOME/wedding-beta" &&
  scp "${wedding_options[@]}" \
    "root@$ip:/home/wedding/wedding/.private/beta-links.csv" \
    "$HOME/wedding-beta/beta-links.csv"
```

Compare both checksums before using the file. If the download fails, retry from the existing server export into a fresh directory.

```sh
shasum -a 256 "$HOME/wedding-beta/beta-links.csv"
wedding_ssh 'cd /home/wedding/wedding && sha256sum .private/beta-links.csv'
```

Keep an encrypted backup of this CSV separately. The database stores only token hashes, so a database restore cannot reconstruct the original URLs. Keep the link file out of shared spreadsheets and [organiser reports](guest-administration.md#report-on-rsvps).

## 6. Back up the database before sharing

Imports do not trigger an immediate backup. Wait for any [scheduled backup](backups.md#after-an-access-or-moderation-change) already in progress to finish, then start a fresh one.

```sh
wedding_ssh 'systemctl start wedding-backup.service && journalctl -u wedding-backup.service -n 10 --no-pager'
```

Look for a new `Uploaded and checked` entry dated after the import and confirm the object in R2. If the backup fails, retry only the backup. Send each guest only their own URL.

## Replay the invitation for beta testing

Append `?reset=1` to each tester's private invitation home link for the first round. If the link already has a query, append `&reset=1`, for example `/i/EXAMPLE?lang=id&reset=1`. Ask testers to use the same browser each time.

Use `reset=2` for the next round, then `reset=3`, and so on. Use positive whole numbers without leading zeros. The browser remembers only the highest number across all invitations on this site. A browser that used the original `beta2` reset starts at 2.

After a valid invitation loads, a higher number restarts the tutorial, clears memories and removes the saved language choice. The link language or guest default applies again. The reset parameter disappears. Reopening the same or an older link preserves the new progress.

If the invitation is open in another tab, finish and submit any forms there before reloading. Progress made in that tab after the reset won’t be saved. If the browser can’t save a reset, the link keeps the number so the tester can retry or continue with existing progress.

Other devices keep their progress. RSVPs, wishes and avatars stay intact. Each new round only requires changing the number in the link.
