# Guest administration

On the production Droplet, use the [server admin guide](production-admin.md) to [export RSVP reports](production-admin.md#export-csv-files), [moderate wishes](production-admin.md#moderate-wishes) or [manage invitations](production-admin.md#manage-invitations). For a new batch, follow [Import wedding invitations from a Mac](guest-import.md).

For local use, run the commands below from the repository root in a private terminal. One reference represents one invitation, including couples. Anyone with the link can respond for that invitation.

## Set up once

1. Back up the database privately. Before migration 004, check existing names and seat limits against the rules below. Coordinate the API upgrade with the migration because older builds expect plaintext tokens.
2. As the schema owner, set MAIN_DATABASE_URL and run `pnpm -F @my-wedding-invitation/api db:migrate`. Existing IDs, links and responses survive. Legacy references use G900 followed by the guest ID. Rotate any weak or previously exposed links. Old backups may still contain plaintext.
3. Create a dedicated PostgreSQL login named `wedding_admin` with database connection access and no elevated privileges. As the owner, run `psql "$MAIN_DATABASE_URL" -v ON_ERROR_STOP=1 -f apps/api/admin/grants.sql`.
4. Supply `ADMIN_DATABASE_URL` for that login only to the CLI. Set `INVITATION_ORIGIN` to the public HTTPS origin, e.g. `https://invite.example.org`, without a trailing slash. Keep admin credentials out of the API environment. Exclude invitation URLs from access logs and analytics.

Keep demo guests out of production. Local demo seeding requires `ALLOW_DEMO_SEED=true` outside production. Seeding skips existing references or token hashes and only adds sample responses to newly created guests. If a rotated guest has a migration-style reference and no recorded admin creation, the seeder skips the whole batch. The original demo identity can no longer be verified. Use a fresh development database for sample data in that case.

When upgrading a local setup to migration 008, reapply the admin grants in step 3 to allow language changes. The production deployment reapplies both API and admin grants automatically.

## Import from Google Sheets

Download as UTF-8 CSV. The fourth column is optional. Assign permanent references as plain values. Never recalculate them when sorting rows.

```csv
reference,name,seat_limit,default_language
G001,Ms. Alice Tan & Mr. Bob Lee,2,en
G002,"Chen, Jamie",1,zh-Hant
G004,Bapak Budi & Keluarga,4,id
```

- Use `en` for English, `id` for Indonesian or `zh-Hant` for Traditional Chinese. Other codes fail the whole import.
- An empty cell or a three-column file gives new invitations English and preserves the current language on existing invitations. Use `en` explicitly to reset a default.
- Use uppercase G followed by at least three digits. Duplicate references fail the batch. Shared names produce warnings.
- Names are trimmed and must contain 1–200 Unicode code points without control characters. Seat limits are integers from 1 to 20.
- Use a private local directory outside the repository and a new output filename each time.

```sh
pnpm admin guests import guests.csv --dry-run
pnpm admin guests import guests.csv --apply --output ~/private/batch-01.csv
```

Preview again after editing the sheet. If existing names, seat limits or language defaults differ, apply requires `--update-existing`. Changes preserve links and responses. Missing rows remain untouched. Revoked invitations are skipped. Only new invitations produce links. A repeat import with no changes creates no file.

## Manage individual invitations

```sh
pnpm admin guests list
pnpm admin guests search Alice
pnpm admin guests show G001
pnpm admin guests add G003 --name 'Alex Lee' --seats 2 --language id --output ~/private/alex.csv
pnpm admin guests update G003 --seats 3
pnpm admin guests update G003 --language zh-Hant
pnpm admin guests rotate-token G003 --confirm G003 --output ~/private/replacement.csv
pnpm admin guests revoke G003 --confirm G003
pnpm admin guests restore G003 --confirm G003 --output ~/private/restored.csv
pnpm admin guests export --output ~/private/roster.csv
```

Revocation disables access and hides the guest's wish and avatar. Restoration issues a fresh link. Both restoration and rotation preserve responses and invalidate previous links. The audit table records the operation, changed fields, database user and time.

The roster contains reference, name, seat limit and revocation time. It contains no links or RSVP status.

## Report on RSVPs

Apply migrations through 010 before using the updated API or CLI. For a local database, reapply the grants as the schema owner to allow RSVP updates and reporting. Production Compose runs the grants after migrations.

```sh
psql "$MAIN_DATABASE_URL" -v ON_ERROR_STOP=1 -f apps/api/admin/grants.sql
```

Run reports with `ADMIN_DATABASE_URL` from the repository root.

```sh
pnpm admin rsvps summary
pnpm admin rsvps list --status pending
pnpm admin rsvps list --inferred
pnpm admin rsvps update G003 --attending 2
pnpm admin rsvps update G004 --declined
pnpm admin rsvps export --inferred --output ~/private/reconfirm-01.csv
pnpm admin rsvps export --output ~/private/organiser-01.csv
pnpm admin rsvps export --status attending --output ~/private/attending-01.csv
```

Reports exclude revoked invitations. Each invitation counts once, including couples. Reserved seats are the sum of seat limits for attending invitations. The estimated total combines confirmed and inferred people. A tilde marks an inferred count in the list. For example, `~4/4` means four seats were assumed, while `2/4` means two people confirmed.

Use `update` to record a response received by phone or WhatsApp. The count includes the invitee. It must fit the invitation. Updates take effect immediately and create an audit entry. Confirming a number keeps existing dietary notes for attendees. Declining clears them. Reducing a seat limit below attendance is blocked even during import previews. Correct the response first.

Both `list` and `export` include all active invitations by default. Use `--status` to select `pending` (no response yet), `attending` or `declined`.

The terminal list shortens long names and dietary notes with an ellipsis (…). Export the CSV to see the full text.

Each export is a snapshot. Rerun it with a fresh filename before sharing an update. The CSV columns are `reference,name,seat_limit,status,attendance_count,attendance_inferred,dietary_restrictions`. Pending counts are blank and declines are zero. Only attending invitations include dietary notes. Share it privately with your organiser and keep the separate CSV containing invitation links to yourself.

## Moderate wishes

For an existing installation, run migrations through 010 before deploying the updated API. Run these commands as the schema owner, then use the restricted `ADMIN_DATABASE_URL` login for the CLI.

```sh
pnpm -F @my-wedding-invitation/api db:migrate
psql "$MAIN_DATABASE_URL" -v ON_ERROR_STOP=1 -f apps/api/admin/grants.sql
```

```sh
pnpm admin wishes list
pnpm admin wishes list --unread
pnpm admin wishes hide G001
pnpm admin wishes mark-read G001 --revision 1
pnpm admin wishes restore G001 --revision 1
```

- Existing and new wishes start unread and visible on active invitations. Listing wishes leaves their status unchanged. Use the invitation reference to distinguish guests with identical names.
- Hiding removes the message from subsequent feed and game requests. A customised avatar can still appear with the generic greeting. The author can see and edit their own wish.
- Changing the text makes the wish unread again, even when hidden. Resubmitting identical text preserves review status. Only `mark-read` clears the unread flag.
- Use the revision displayed beside the text you reviewed (1 in the examples). If the guest edits it, both `mark-read` and `restore` refuse the stale revision. List the wishes again and review the new text. Hiding always applies to the latest text. Restoration publishes the current version on an active invitation. It never reactivates a revoked invitation.
- The audit log records moderation changes without copying message text. No email or external service is required.

## Protect and recover links

The database stores only the SHA-256 hash of each random token. Keep the original private CSV backed up securely. Send each guest only their own URL. Never sync this file to the organiser's sheet. If you lose it, rotate affected links and resend them.

The CLI writes an owner-only pending file before committing and publishes it after commit. Use a local filesystem supporting hard links. If interrupted, keep the pending file private and verify it against the same database and origin.

```sh
pnpm admin guests recover ~/private/batch-01.csv.pending --output ~/private/recovered.csv
```

Recovery checks every URL against an active invitation before exporting. If verification fails, check the database and references before retrying. Never distribute an unverified pending file. After confirming the recovered export, remove the extra pending copy securely.
