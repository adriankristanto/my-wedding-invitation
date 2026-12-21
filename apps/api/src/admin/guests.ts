import type { Pool, PoolClient } from "pg";
import { generateToken, hashToken } from "../invitationToken.js";
import {
  AdminError,
  guest,
  csv,
  stageFile,
  type GuestInput,
  type Invitation
} from "./csv.js";

type PlannedGuest = Required<GuestInput>;
type Row = PlannedGuest & { revoked_at: Date | null };
type Change = {
  action: "add" | "update" | "rotate-token" | "restore" | "revoke";
  entry: PlannedGuest;
  fields: string[];
};
export type Operation =
  | { kind: "import"; rows: GuestInput[]; updateExisting: boolean }
  | { kind: "add"; entry: GuestInput }
  | {
      kind: "update";
      reference: string;
      name?: string;
      seats?: string;
      language?: string;
    }
  | { kind: "restore" | "rotate-token" | "revoke"; reference: string };

export async function listGuests(db: Pool | PoolClient) {
  return (
    await db.query<Row>(
      "select reference,name,seat_limit,default_language,revoked_at from wedding.guests order by reference"
    )
  ).rows;
}
function plan(
  existing: Row[],
  op: Operation,
  log: (text: string) => void
): Change[] {
  const byRef = new Map(existing.map((row) => [row.reference, row]));
  const changes: Change[] = [];
  if (op.kind !== "import" && op.kind !== "add") {
    const row = byRef.get(op.reference);
    if (!row) throw new AdminError("Unknown reference");
    log(row.reference + " " + row.name + " (" + row.seat_limit + " seats)");
    if (op.kind !== "update") {
      if (Boolean(row.revoked_at) !== (op.kind === "restore"))
        throw new AdminError(
          "This action requires " +
            (op.kind === "restore" ? "a revoked" : "an active") +
            " invitation"
        );
      return [
        {
          action: op.kind,
          entry: row,
          fields:
            op.kind === "revoke"
              ? ["revoked_at"]
              : op.kind === "restore"
                ? ["revoked_at", "token"]
                : ["token"]
        }
      ];
    }
    if (row.revoked_at)
      throw new AdminError("Restore the invitation before editing");
    if (
      op.name === undefined &&
      op.seats === undefined &&
      op.language === undefined
    )
      throw new AdminError("Specify --name, --seats or --language");
    const entry = guest(
      row.reference,
      op.name ?? row.name,
      op.seats ?? String(row.seat_limit),
      op.language
    );
    return plan(
      existing,
      { kind: "import", rows: [entry], updateExisting: true },
      log
    );
  }
  const names = new Map(
    existing.map((r) => [r.name.toLowerCase(), r.reference])
  );
  for (const input of op.kind === "add" ? [op.entry] : op.rows) {
    const row = byRef.get(input.reference);
    // A blank or omitted CSV language must never reset an existing invitation.
    const entry: PlannedGuest = {
      ...input,
      default_language: input.default_language ?? row?.default_language ?? "en"
    };
    const key = entry.name.toLowerCase();
    const duplicate = names.get(key);
    if (duplicate && duplicate !== entry.reference)
      log("Shared name: " + entry.reference + " and " + duplicate);
    names.set(key, entry.reference);
    if (!row) {
      changes.push({
        action: "add",
        entry,
        fields: ["name", "seat_limit", "default_language", "token"]
      });
      continue;
    }
    if (op.kind === "add") throw new AdminError("Reference already exists");
    if (row.revoked_at) {
      log("Skipped revoked " + entry.reference);
      continue;
    }
    const fields = (["name", "seat_limit", "default_language"] as const).filter(
      (k) => entry[k] !== row[k]
    );
    if (fields.length) {
      log(
        entry.reference +
          " " +
          fields.map((k) => k + " " + row[k] + " → " + entry[k]).join(", ")
      );
      changes.push({ action: "update", entry, fields });
    }
  }
  return changes;
}

async function apply(db: PoolClient, change: Change, links: Invitation[]) {
  const { action, entry, fields } = change;
  const { reference, name, seat_limit, default_language } = entry;
  const issue =
    action === "add" || action === "restore" || action === "rotate-token";
  let digest: Buffer | null = null;
  if (issue) {
    const origin = process.env.INVITATION_ORIGIN;
    if (
      !origin ||
      !URL.canParse(origin) ||
      new URL(origin).origin !== origin ||
      !origin.startsWith("https://")
    )
      throw new AdminError(
        "Set INVITATION_ORIGIN to an HTTPS origin without a trailing slash"
      );
    const token = generateToken();
    digest = hashToken(token);
    links.push({ reference, name, seat_limit, url: origin + "/i/" + token });
  }
  const result =
    action === "add"
      ? await db.query<{ id: string }>(
          "insert into wedding.guests(reference,name,seat_limit,secret_token_hash,default_language) values ($1,$2,$3,$4,$5) returning id",
          [reference, name, seat_limit, digest, default_language]
        )
      : await db.query<{ id: string }>(
          `update wedding.guests set name=$2,seat_limit=$3,default_language=$6,
       secret_token_hash=coalesce($4,secret_token_hash),
       token_rotated_at=case when $4::bytea is null then token_rotated_at else now() end,
       revoked_at=case when $5 then now() else null end, updated_at=now()
       where reference=$1 returning id`,
          [
            reference,
            name,
            seat_limit,
            digest,
            action === "revoke",
            default_language
          ]
        );
  await db.query(
    "insert into wedding.guest_audit(guest_id,action,changed_fields) values($1,$2,$3)",
    [result.rows[0]!.id, action, fields]
  );
}

type Options = {
  dryRun?: boolean;
  output?: string;
  confirm?: string;
  log?: (text: string) => void;
};
export async function manage(pool: Pool, op: Operation, options: Options) {
  const log = options.log ?? console.log;
  const client = await pool.connect();
  let staged: Awaited<ReturnType<typeof stageFile>> | undefined;
  let committing = false;
  try {
    await client.query("begin");
    // Serialize CLI writers without blocking public invitation reads.
    await client.query("select pg_advisory_xact_lock(424243)");
    const changes = plan(await listGuests(client), op, log);
    // A dry run must catch invalid reductions too. The cascading capacity
    // constraint protects against a guest submitting after this check.
    const reductions = changes.filter(
      (c) => c.action === "update" && c.fields.includes("seat_limit")
    );
    if (reductions.length) {
      const { rows } = await client.query<{
        reference: string;
        attendance_count: number;
      }>(
        `select g.reference,r.attendance_count from wedding.guests g
         join wedding.rsvps r on r.guest_id=g.id
         where g.reference=any($1::text[])`,
        [reductions.map((c) => c.entry.reference)]
      );
      const counts = new Map(
        rows.map((r) => [r.reference, r.attendance_count])
      );
      for (const { entry } of reductions) {
        const count = counts.get(entry.reference) ?? 0;
        if (entry.seat_limit < count)
          throw new AdminError(
            entry.reference +
              " has " +
              count +
              " attending. Correct the RSVP before reducing its seat limit."
          );
      }
    }
    const added = changes.filter((c) => c.action === "add").length;
    const updated = changes.filter((c) => c.action === "update").length;
    if (op.kind === "import")
      log(
        `New ${added}, modified ${updated}, unchanged or skipped ${op.rows.length - added - updated}`
      );
    if (options.dryRun) {
      await client.query("rollback");
      return;
    }
    if (op.kind === "import" && updated && !op.updateExisting)
      throw new AdminError("Review changes and use --update-existing to apply");
    if (
      (op.kind === "restore" ||
        op.kind === "revoke" ||
        op.kind === "rotate-token") &&
      op.reference !== options.confirm
    )
      throw new AdminError("Confirm with --confirm " + op.reference);
    const links: Invitation[] = [];
    for (const change of changes) await apply(client, change, links);
    if (links.length) {
      if (!options.output)
        throw new AdminError(
          "A new --output path is required for private links"
        );
      staged = await stageFile(
        options.output,
        csv(links, ["reference", "name", "seat_limit", "url"])
      );
    }
    committing = true;
    await client.query("commit");
    await staged?.publish();
    log(`Applied ${changes.length} change(s). Issued ${links.length} link(s).`);
  } catch (err) {
    await client.query("rollback").catch(() => {});
    if (committing && staged)
      throw new AdminError(
        "Commit or publication interrupted. Keep the .pending file private and verify it with guests recover before sharing."
      );
    await staged?.discard();
    throw err;
  } finally {
    client.release(true);
  }
}
