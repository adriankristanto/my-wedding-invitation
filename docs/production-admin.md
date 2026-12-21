# Manage guests on the production Droplet

[Export RSVPs](#export-csv-files) · [Download a CSV](#download-a-csv-to-your-mac) · [Moderate wishes](#moderate-wishes) · [Manage invitations](#manage-invitations) · [Recover links](#recover-an-interrupted-link-export) · [File already exists](#file-already-exists)

For a new batch, use the [CSV import walkthrough](guest-import.md). For day-to-day work, use `wedding-admin` on the Droplet. It runs the restricted admin CLI and takes an immediate backup after certain changes.

## Connect from your Mac

**Mac** — Follow [connection setup](guest-import.md#1-set-up-the-connection) once per Terminal session. This defines `ip`, `wedding_options` and `wedding_ssh`. Open an interactive session by running the helper without arguments.

```sh
wedding_ssh
```

**Droplet** — Start here after each login. The `wedding` user cannot work from `/root`.

```sh
cd /home/wedding/wedding
wedding-admin rsvps summary
wedding-admin wishes list --unread
```

Unless marked **Mac**, run commands below on the Droplet. Replace `GXXX` with the reference you checked. Run only the action you intend. These commands affect real invitations.

## Check RSVPs

```sh
wedding-admin rsvps list
wedding-admin rsvps list --status pending
wedding-admin rsvps list --status attending
wedding-admin rsvps list --status declined
```

Use `pending` for WhatsApp follow-ups. RSVP reports exclude revoked invitations. A couple on one invitation counts as one response. Reserved seats sum the seat limits for attending invitations. The estimated total combines explicitly confirmed people and inferred people. Check actual attendance separately on the wedding day.

### Follow up on attendance counts

Migration 009 preserves existing replies and their timestamps. It assumes the full allocation for previous YES responses and marks them as inferred. Migration 010 adds a revision number. Each guest or admin update advances it so an open invitation cannot silently overwrite a newer reply. Old browser tabs can create an initial inferred response. If an older tab cannot update a reply, ask the guest to reload their original invitation. No new links or imports are needed.

```sh
wedding-admin rsvps list --inferred
wedding-admin rsvps export --inferred --output "/private/reconfirm-$(date -u +%Y%m%dT%H%M%SZ).csv"
```

In the list, `~4/4` is an estimate, `2/4` means two people confirmed out of four seats, and `-/4` is pending. Use the inferred filter for reconfirmations and the pending filter for invitations without a reply.

### Record a response received by phone

Check the reference and name first. Choose one update command for the appropriate invitation. These commands immediately save and audit the response.

```sh
wedding-admin guests show G003
wedding-admin rsvps update G003 --attending 2
wedding-admin rsvps update G004 --declined
wedding-admin rsvps summary
```

Count everyone including the invitee. A confirmed number clears the inferred flag and keeps existing dietary notes. Declining records zero and clears the notes. If a seat reduction conflicts with a response, confirm the new count with the guest and correct the response before editing or importing the lower limit.

## Export CSV files

**For the wedding organiser**, export a fresh snapshot with a UTC timestamp. The terminal may shorten names and dietary notes. The CSV includes the full values.

```sh
report="rsvps-$(date -u +%Y%m%dT%H%M%SZ).csv"
wedding-admin rsvps export --output "/private/$report" && echo "$report"
```

The columns are `reference,name,seat_limit,status,attendance_count,attendance_inferred,dietary_restrictions`. A blank count means pending and zero means declined. Check `attendance_inferred` before treating a count as confirmed. Only attending guests have dietary notes in this report. Share it privately. It contains no invitation URLs. Repeat the export for an updated snapshot.

**For a filtered report**, use the same statuses as `rsvps list`. This example exports only attending parties.

```sh
report="attending-$(date -u +%Y%m%dT%H%M%SZ).csv"
wedding-admin rsvps export --status attending --output "/private/$report" && echo "$report"
```

**For your own roster**, include language defaults, revoked invitations and their revocation times. This export omits RSVP status and private links.

```sh
report="roster-$(date -u +%Y%m%dT%H%M%SZ).csv"
wedding-admin guests export --output "/private/$report" && echo "$report"
```

## Download a CSV to your Mac

The admin container's `/private` is the Droplet's `/home/wedding/wedding/.private`. Use the host path with `scp`.

**Droplet** — Copy the exact filename and checksum, then return to your Mac. For a link file, set `report` to its filename first, for example `report=beta-links.csv`.

```sh
sha256sum ".private/$report"
exit
```

**Mac** — In the same Terminal window, replace the example filename with the one you copied. Each download uses a new private directory to protect earlier exports.

```sh
file=rsvps-20261219T010000Z.csv
folder=$(mktemp -d "$HOME/wedding-export.XXXXXXXX") &&
  scp "${wedding_options[@]}" \
    "root@$ip:/home/wedding/wedding/.private/$file" "$folder/$file" &&
  shasum -a 256 "$folder/$file"
```

The first column must match the Droplet checksum. The second shows where to find the file. If the copy fails or the hashes differ, retry the download into a new folder. Keep link CSVs separate from reports and back them up privately. Only send each guest their own URL.

To continue on the server, [reconnect](#connect-from-your-mac).

## Moderate wishes

New wishes on active invitations appear immediately. Check the unread list manually. Listing wishes never marks them read.

```sh
wedding-admin wishes list --unread
wedding-admin wishes list
```

Look for the reference, visibility and revision beside each message, for example `G123  [unread, visible]  revision 2`. Replace `2` below with the revision you actually reviewed.

| Intent                        | Droplet command                                    | Effect                                                        |
| ----------------------------- | -------------------------------------------------- | ------------------------------------------------------------- |
| Finish reviewing              | `wedding-admin wishes mark-read GXXX --revision 2` | Clears unread status. Visibility stays the same.              |
| Hide an inappropriate message | `wedding-admin wishes hide GXXX`                   | Hides the latest text from subsequent feed and game requests. |
| Republish reviewed text       | `wedding-admin wishes restore GXXX --revision 2`   | Clears the hidden flag. A revoked invitation stays revoked.   |

The author can still see and edit a hidden wish. Their customised avatar may still appear with a generic greeting. An edit marks the wish unread again and keeps it hidden. If you see `Wish changed`, list the wishes again and read the new text before marking it read or restoring it. Use the full list to verify a hidden or already-read wish.

## Manage invitations

Find the invitation first. Names can repeat. Check the reference, name, seats and revocation status before changing anything.

```sh
wedding-admin guests search "Alex"
wedding-admin guests show GXXX
wedding-admin guests list
```

**Add one invitation** using an unused reference. Download and protect the resulting link CSV.

```sh
wedding-admin guests add GXXX --name "Alex Lee" --seats 2 --language id --output /private/GXXX-links-01.csv
```

**Correct an active invitation** with either or both options. The link and existing responses stay valid. Update the source sheet too.

```sh
wedding-admin guests update GXXX --name "Alex Lee & Family" --seats 3
```

Change only the opening language without issuing a new link. Use `en`, `id` or `zh-Hant`. The guest's [saved preference](localisation.md#opening-language) still takes priority.

```sh
wedding-admin guests update GXXX --language id
```

**Change access** only after checking the reference with `guests show`. Replace both occurrences of `GXXX` with the same reference and use a fresh output path.

| Intent                                                                        | Droplet command                                                                              |
| ----------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| Replace a lost or exposed link                                                | `wedding-admin guests rotate-token GXXX --confirm GXXX --output /private/replacement-01.csv` |
| Disable access and exclude the guest from RSVP reports, the feed and the game | `wedding-admin guests revoke GXXX --confirm GXXX`                                            |
| Reactivate a revoked invitation                                               | `wedding-admin guests restore GXXX --confirm GXXX --output /private/restored-01.csv`         |

Rotation and restoration preserve responses and issue a new link. Previous links stop working. [Download the new file](#download-a-csv-to-your-mac) and confirm the backup before sending the replacement.

## Check backups after changes

- Revoking, rotating or restoring an invitation and hiding or restoring a wish trigger an immediate encrypted backup. [Record the change and confirmed object key](backups.md#after-an-access-or-moderation-change) privately.
- Imports, individual additions, guest edits and marking wishes read use the regular schedule. For new invitations, start a fresh backup before sharing the links.
- If the wrapper reports that the command succeeded but backup failed (exit 2), **retry only the backup**. Repeating a rotation would invalidate the new link.

**Droplet** — To check the timer and last verified upload from the deployment directory, run these commands.

```sh
systemctl list-timers wedding-backup.timer
sudo -u wedding bash current/docker/production/backup/status.sh
```

**Droplet** — To start a fresh backup, wait for any running scheduled job to finish first. Then run the following and confirm the new object key in R2.

```sh
systemctl start wedding-backup.service && journalctl -u wedding-backup.service -n 10 --no-pager
```

## File already exists

Keep the existing file until you know what it contains. Avoid adding a deletion step before an upload or export.

| File                             | What to do                                                                                                            |
| -------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Uploaded guest list              | For identical input, reuse it and preview again. For corrections, upload a new filename such as `beta-guests-v2.csv`. |
| RSVP report or roster            | Generate a new timestamp and repeat the export.                                                                       |
| Private links                    | Download the original file if the links are still valid. Reimporting unchanged guests cannot recreate their URLs.     |
| Link export ending in `.pending` | Verify it using the recovery procedure below before distributing anything.                                            |
| Partial download on the Mac      | Retry the same server file into a fresh local folder.                                                                 |

## Recover an interrupted link export

The database may have committed before the CLI finished publishing the file. Check the invitation state first. If you have the pending link CSV, verify it against the live database and write a fresh file.

```sh
wedding-admin guests recover /private/beta-links.csv.pending --output /private/beta-recovered-01.csv
```

Only use the verified output after a successful recovery. If verification fails, check for revoked, rotated or uncommitted references. Never send a pending file. If all copies of an active guest's link are lost, rotate that guest's token. The database and R2 dumps contain only token hashes.
