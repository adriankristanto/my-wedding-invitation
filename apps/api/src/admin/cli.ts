import { guestLanguages } from "@my-wedding-invitation/shared/languages";
import { Command, Option } from "commander";
import { DatabaseError } from "pg";
import { formatWish, listWishes, moderateWish, wishActions } from "./wishes.js";
import { formatRsvpList } from "./rsvpList.js";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { parse } from "csv-parse/sync";
import createPool from "../db/pool.js";
import { hashToken } from "../invitationToken.js";
import {
  exportRsvps,
  getRsvpReport,
  rsvpStatuses,
  summarizeRsvps,
  updateRsvp,
  type RsvpStatus
} from "./rsvps.js";
import { listGuests, manage } from "./guests.js";
import {
  AdminError,
  guest,
  reference,
  readGuests,
  stageFile,
  csv
} from "./csv.js";

const path = (value: string) =>
  resolve(process.env.INIT_CWD ?? process.cwd(), value);
const cli = new Command().name("pnpm admin");
let pool: ReturnType<typeof createPool> | undefined;
function database() {
  if (!process.env.ADMIN_DATABASE_URL)
    throw new AdminError("Set ADMIN_DATABASE_URL for guest administration");
  return (pool ??= createPool(process.env.ADMIN_DATABASE_URL, {
    connectionTimeoutMillis: 5000,
    statement_timeout: 10000,
    idle_in_transaction_session_timeout: 60000
  }));
}
const guests = cli.command("guests");
const languageOption = () =>
  new Option("--language <code>", "Invitation default language").choices(
    guestLanguages
  );
const output = "New private CSV path (never overwritten)";
guests
  .command("import <file>")
  .option("--dry-run")
  .option("--apply")
  .option("--update-existing")
  .option("--output <path>", output, path)
  .action(async (file: string, opts) => {
    if (Boolean(opts.apply) === Boolean(opts.dryRun))
      throw new AdminError("Choose either --dry-run or --apply");
    await manage(
      database(),
      {
        kind: "import",
        rows: await readGuests(path(file)),
        updateExisting: !!opts.updateExisting
      },
      opts
    );
  });
guests
  .command("add <reference>")
  .addOption(languageOption())
  .requiredOption("--name <name>")
  .requiredOption("--seats <count>")
  .requiredOption("--output <path>", output, path)
  .action(async (ref: string, opts) =>
    manage(
      database(),
      { kind: "add", entry: guest(ref, opts.name, opts.seats, opts.language) },
      opts
    )
  );
guests
  .command("update <reference>")
  .addOption(languageOption())
  .option("--name <name>")
  .option("--seats <count>")
  .action(async (ref: string, opts) =>
    manage(
      database(),
      {
        kind: "update",
        reference: reference(ref),
        name: opts.name,
        seats: opts.seats,
        language: opts.language
      },
      opts
    )
  );
for (const kind of ["rotate-token", "restore", "revoke"] as const) {
  const cmd = guests
    .command(kind + " <reference>")
    .option("--confirm <reference>");
  if (kind !== "revoke") cmd.option("--output <path>", output, path);
  cmd.action(async (ref: string, opts) =>
    manage(database(), { kind, reference: reference(ref) }, opts)
  );
}
guests.command("list").action(async () => {
  console.table(await listGuests(database()));
});
guests.command("show <reference>").action(async (ref: string) => {
  const key = reference(ref);
  const row = (await listGuests(database())).find((r) => r.reference === key);
  if (!row) throw new AdminError("Unknown reference");
  console.table([row]);
});
guests.command("search <name>").action(async (name: string) => {
  console.table(
    (await listGuests(database())).filter((r) =>
      r.name.toLowerCase().includes(name.toLowerCase())
    )
  );
});
guests
  .command("export")
  .requiredOption("--output <path>", output, path)
  .action(async (opts) => {
    const rows = (await listGuests(database())).map((row) => ({
      ...row,
      revoked_at: row.revoked_at?.toISOString() ?? ""
    }));
    const file = await stageFile(
      opts.output,
      csv(rows, [
        "reference",
        "name",
        "seat_limit",
        "default_language",
        "revoked_at"
      ])
    );
    await file.publish();
  });
guests
  .command("recover <pendingFile>")
  .description("Verify and republish an interrupted private link export")
  .requiredOption("--output <path>", output, path)
  .action(async (file: string, opts) => {
    const data = await readFile(path(file), "utf8");
    const rows: string[][] = parse(data);
    if (
      rows.shift()?.join(",") !== "reference,name,seat_limit,url" ||
      !rows.length
    )
      throw new AdminError("Invalid link export");
    const verified = [];
    for (const [ref, , , url] of rows) {
      const token = url?.split("/").pop();
      if (
        !token ||
        !process.env.INVITATION_ORIGIN ||
        url !== process.env.INVITATION_ORIGIN + "/i/" + token
      )
        throw new AdminError("Unexpected link origin");
      const result = await database().query(
        "select reference,name,seat_limit from wedding.guests where reference=$1 and secret_token_hash=$2 and revoked_at is null",
        [reference(ref!), hashToken(token)]
      );
      if (!result.rowCount)
        throw new AdminError(
          "Uncommitted, revoked or outdated link. No export created."
        );
      verified.push({ ...result.rows[0], url });
    }
    const recovered = await stageFile(
      opts.output,
      csv(verified, ["reference", "name", "seat_limit", "url"])
    );
    await recovered.publish();
  });

const rsvps = cli
  .command("rsvps")
  .description("Manage responses for active invitations");
const statusOption = () =>
  new Option("--status <status>", "Only include this RSVP status").choices(
    rsvpStatuses
  );

rsvps
  .command("summary")
  .description("Count invitations and seats reserved for attending parties")
  .action(async () => {
    const totals = summarizeRsvps(await getRsvpReport(database()));
    console.table({
      "Total invitations": totals.invitations,
      Attending: totals.attending,
      Declined: totals.declined,
      "Awaiting response": totals.pending,
      "Reserved seats for attending invitations": totals.reservedSeats,
      "Explicitly confirmed guests": totals.confirmedGuests,
      "Inferred guests": totals.inferredGuests,
      "Estimated guests (confirmed + inferred)": totals.estimatedGuests,
      "Invitations needing count confirmation": totals.inferredInvitations
    });
  });

rsvps
  .command("list")
  .description("List invitations and their current RSVP status")
  .addOption(statusOption())
  .option("--inferred", "Only include estimated headcounts")
  .action(async (opts: { inferred?: boolean; status?: RsvpStatus }) => {
    const rows = await getRsvpReport(database(), opts.status, opts.inferred);
    console.log(formatRsvpList(rows, process.stdout.columns));
  });

rsvps
  .command("export")
  .description("Write a CSV for the wedding organiser without invitation links")
  .addOption(statusOption())
  .option("--inferred", "Only include estimated headcounts")
  .requiredOption("--output <path>", output, path)
  .action(
    async (opts: {
      inferred?: boolean;
      status?: RsvpStatus;
      output: string;
    }) => {
      const rows = await getRsvpReport(database(), opts.status, opts.inferred);
      await exportRsvps(rows, opts.output);
      console.log(`Exported ${rows.length} invitation(s).`);
    }
  );

rsvps
  .command("update <reference>")
  .description("Record a response received outside the invitation")
  .option("--attending <count>")
  .option("--declined")
  .action(
    async (value: string, opts: { attending?: string; declined?: boolean }) => {
      const ref = reference(value);
      if ((opts.attending !== undefined) === Boolean(opts.declined))
        throw new AdminError("Choose either --attending <count> or --declined");
      if (
        opts.attending !== undefined &&
        !/^(?:[1-9]|1[0-9]|20)$/.test(opts.attending)
      )
        throw new AdminError("Attendance must be an integer from 1 to 20");
      const count = opts.declined ? 0 : Number(opts.attending);
      await updateRsvp(database(), ref, count);
      console.log(ref + (count ? " attending: " + count : " declined"));
    }
  );

const wishes = cli
  .command("wishes")
  .description("Review and moderate guest wishes");
wishes
  .command("list")
  .option("--unread", "Only show new or edited wishes awaiting review")
  .action(async (opts: { unread?: boolean }) => {
    const rows = await listWishes(database(), opts.unread);
    console.log(
      rows.length ? rows.map(formatWish).join("\n\n") : "No matching wishes."
    );
  });

for (const action of wishActions) {
  const command = wishes.command(action + " <reference>");
  if (action !== "hide") {
    command.requiredOption(
      "--revision <number>",
      "Message revision shown by wishes list"
    );
  }
  command.action(async (value: string, opts: { revision?: string }) => {
    const ref = reference(value);
    const revision =
      opts.revision === undefined ? undefined : Number(opts.revision);
    const changed = await moderateWish(database(), ref, action, revision);
    console.log(
      changed
        ? `Applied ${action} to wish ${ref}.`
        : `No change for wish ${ref}.`
    );
  });
}

try {
  await cli.parseAsync();
} catch (e) {
  if (e instanceof AdminError) {
    console.error(e.message);
  } else if (
    e instanceof DatabaseError &&
    e.constraint === "rsvp_attendance_valid"
  ) {
    console.error(
      "Seat limit below current attendance. Correct the RSVP first."
    );
  } else if (e instanceof DatabaseError && e.code === "42501") {
    console.error(
      "Database permission denied. Check ADMIN_DATABASE_URL and have the schema owner reapply apps/api/admin/grants.sql."
    );
  } else {
    console.error(
      "Administration failed. Check database access, CSV format and output permissions. Use a fresh output path."
    );
  }
  process.exitCode = 1;
} finally {
  await pool?.end();
}
