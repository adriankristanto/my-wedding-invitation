import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { parse } from "csv-parse/sync";
import stringWidth from "string-width";
import { afterAll, beforeAll, beforeEach, expect, it } from "vitest";
import { getRsvpReport, summarizeRsvps } from "../src/admin/rsvps.js";
import runMigrations from "../src/db/runMigrations.js";
import {
  assertSafeToRunTests,
  createTestPool,
  insertGuest,
  insertRsvp,
  insertWish,
  resetDb
} from "./testDb.js";

const pool = createTestPool();
beforeAll(async () => {
  await assertSafeToRunTests(pool);
  await runMigrations(pool);
});
beforeEach(async () => {
  await resetDb(pool);
});
afterAll(async () => {
  await pool.end();
});

const cli = (...args: string[]) =>
  promisify(execFile)(
    process.execPath,
    ["--import", "tsx", "src/admin/cli.ts", "rsvps", ...args],
    {
      cwd: join(import.meta.dirname, ".."),
      env: { ...process.env, ADMIN_DATABASE_URL: process.env.TEST_DATABASE_URL }
    }
  );

it("reports zero counts with no invitations and rejects invalid status filters", async () => {
  expect(summarizeRsvps(await getRsvpReport(pool))).toEqual({
    invitations: 0,
    pending: 0,
    attending: 0,
    declined: 0,
    reservedSeats: 0,
    confirmedGuests: 0,
    inferredGuests: 0,
    estimatedGuests: 0,
    inferredInvitations: 0
  });
  await expect(cli("list", "--status", "unknown")).rejects.toMatchObject({
    code: 1,
    stderr: expect.stringContaining("unknown")
  });
});

it("counts invitations separately from reserved seats and excludes revoked guests", async () => {
  const alice = await insertGuest(pool, {
    name: "Alice",
    seatLimit: 3,
    secretToken: "first"
  });
  const second = await insertGuest(pool, {
    name: "Alice",
    seatLimit: 2,
    secretToken: "second"
  });
  const declined = await insertGuest(pool, {
    name: "Bob",
    seatLimit: 4,
    secretToken: "third"
  });
  await insertGuest(pool, {
    name: "Pending",
    seatLimit: 6,
    secretToken: "fourth"
  });
  const revoked = await insertGuest(pool, {
    name: "Revoked",
    seatLimit: 12,
    secretToken: "fifth"
  });
  for (const guestId of [alice, second, revoked]) {
    await insertRsvp(pool, {
      guestId,
      attendanceCount: guestId === second ? 1 : 3,
      attendanceInferred: guestId === alice,
      isAttending: true,
      dietaryRestrictions: null
    });
  }
  await insertRsvp(pool, {
    guestId: declined,
    isAttending: false,
    dietaryRestrictions: "Stale note"
  });
  await pool.query("update wedding.guests set revoked_at=now() where id=$1", [
    revoked
  ]);
  const rows = await getRsvpReport(pool);
  expect(summarizeRsvps(rows)).toEqual({
    invitations: 4,
    attending: 2,
    declined: 1,
    pending: 1,
    reservedSeats: 5,
    confirmedGuests: 1,
    inferredGuests: 3,
    estimatedGuests: 4,
    inferredInvitations: 1
  });
  expect(
    (await getRsvpReport(pool, "attending")).map((row) => row.name)
  ).toEqual(["Alice", "Alice"]);
  expect(await getRsvpReport(pool, "declined")).toMatchObject([
    { name: "Bob", dietary_restrictions: null }
  ]);
  expect(await getRsvpReport(pool, "pending")).toMatchObject([
    { name: "Pending", dietary_restrictions: null }
  ]);
  const { stdout: pending } = await cli("list", "--status", "pending");
  expect(pending).toContain("Pending");
  expect(pending).not.toMatch(/Alice|Bob|Revoked/);
  const { stdout: summary } = await cli("summary");
  expect(summary).toMatch(/Reserved seats for attending invitations.*5/);
  expect(summary).not.toContain("Alice");
  // A guest changes their response and the admin adjusts another invitation.
  await pool.query(
    "update wedding.rsvps set is_attending=false,attendance_count=0,attendance_inferred=false where guest_id=$1",
    [alice]
  );
  await pool.query("update wedding.guests set seat_limit=1 where id=$1", [
    second
  ]);
  expect(summarizeRsvps(await getRsvpReport(pool))).toEqual({
    invitations: 4,
    attending: 1,
    declined: 2,
    pending: 1,
    reservedSeats: 1,
    confirmedGuests: 1,
    inferredGuests: 0,
    estimatedGuests: 1,
    inferredInvitations: 0
  });
});

it("previews long names and notes on one line without shortening the CSV", async () => {
  const name = "陳家" + "👩🏽‍🍳" + "親友".repeat(90);
  const dietaryRestrictions = "No nuts\n or milk " + "C".repeat(480);
  const guestId = await insertGuest(pool, {
    name,
    seatLimit: 2,
    secretToken: "preview"
  });
  await insertRsvp(pool, { guestId, isAttending: true, dietaryRestrictions });

  const { stdout } = await cli("list");
  expect(stdout).toMatch(/陳家👩🏽‍🍳[親友]+…/);
  expect(stdout).toMatch(/No nuts or milk C+…/);
  for (const line of stdout.split("\n")) {
    expect(stringWidth(line)).toBeLessThanOrEqual(80);
  }

  const dir = await mkdtemp(join(tmpdir(), "rsvp-preview-"));
  try {
    const output = join(dir, "report.csv");
    await cli("export", "--output", output);
    expect(
      parse(await readFile(output, "utf8"), { columns: true })
    ).toMatchObject([{ name, dietary_restrictions: dietaryRestrictions }]);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

it("exports a private, spreadsheet-safe snapshot with only organiser fields", async () => {
  const guestId = await insertGuest(pool, {
    name: '=Alice, "B" & 張',
    seatLimit: 2,
    secretToken: "private-token"
  });
  await insertWish(pool, { guestId, message: "private wish" });
  await insertRsvp(pool, {
    guestId,
    isAttending: true,
    dietaryRestrictions: "+No nuts, please\nNo milk"
  });
  await insertGuest(pool, {
    name: "Awaiting reply",
    seatLimit: 1,
    secretToken: "pending-token"
  });
  const dir = await mkdtemp(join(tmpdir(), "rsvp-report-"));
  try {
    const output = join(dir, "attending.csv");
    await cli("export", "--status", "attending", "--output", output);
    const data = await readFile(output, "utf8");
    expect((await stat(output)).mode & 0o077).toBe(0);
    expect(parse(data)).toEqual([
      [
        "reference",
        "name",
        "seat_limit",
        "status",
        "attendance_count",
        "attendance_inferred",
        "dietary_restrictions"
      ],
      [
        expect.stringMatching(/^G\d+$/),
        '\'=Alice, "B" & 張',
        "2",
        "attending",
        "2",
        "false",
        "'+No nuts, please\nNo milk"
      ]
    ]);
    await expect(cli("export", "--output", output)).rejects.toMatchObject({
      code: 1,
      stderr: expect.stringContaining("already exists")
    });
    expect(await readFile(output, "utf8")).toBe(data);
    const all = join(dir, "all.csv");
    await cli("export", "--output", all);
    expect(parse(await readFile(all, "utf8"), { columns: true })).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ status: "attending" }),
        expect.objectContaining({ name: "Awaiting reply", status: "pending" })
      ])
    );
    const empty = join(dir, "empty.csv");
    await cli("export", "--status", "declined", "--output", empty);
    expect(parse(await readFile(empty, "utf8"))).toEqual([parse(data)[0]]);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

it("records phone RSVPs, preserves dietary notes, tracks inferred responses and audits updates", async () => {
  const guestId = await insertGuest(pool, {
    name: "Family",
    seatLimit: 4,
    secretToken: "token"
  });
  const ref = (await getRsvpReport(pool))[0]!.reference;
  await insertRsvp(pool, {
    guestId,
    isAttending: true,
    attendanceInferred: true,
    dietaryRestrictions: "No nuts"
  });
  expect((await cli("list", "--inferred")).stdout).toContain("~4/4");
  const dir = await mkdtemp(join(tmpdir(), "inferred-"));
  try {
    const output = join(dir, "report.csv");
    await cli("export", "--inferred", "--output", output);
    expect(
      parse(await readFile(output, "utf8"), { columns: true })
    ).toMatchObject([
      { reference: ref, attendance_count: "4", attendance_inferred: "true" }
    ]);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
  for (const args of [
    [],
    ["--attending", "0"],
    ["--attending", "2.5"],
    ["--attending", "5"],
    ["--attending", "1", "--declined"]
  ]) {
    await expect(cli("update", ref, ...args)).rejects.toMatchObject({
      code: 1
    });
  }
  await cli("update", ref, "--attending", "2");
  expect(await getRsvpReport(pool)).toMatchObject([
    {
      attendance_count: 2,
      attendance_inferred: false,
      dietary_restrictions: "No nuts"
    }
  ]);
  expect((await cli("list", "--inferred")).stdout).toContain("No matching");
  await cli("update", ref, "--declined");
  expect(await getRsvpReport(pool)).toMatchObject([
    { attendance_count: 0, status: "declined" }
  ]);
  await cli("update", ref, "--attending", "1");
  expect(await getRsvpReport(pool)).toMatchObject([
    { attendance_count: 1, dietary_restrictions: null }
  ]);
  await pool.query("update wedding.guests set revoked_at=now()");
  await expect(cli("update", ref, "--declined")).rejects.toMatchObject({
    code: 1
  });
  const audit = await pool.query(
    "select changed_fields from wedding.guest_audit where action='update-rsvp' order by id"
  );
  expect(audit.rows).toEqual([
    { changed_fields: ["attendance_count", "attendance_inferred"] },
    {
      changed_fields: [
        "is_attending",
        "attendance_count",
        "dietary_restrictions"
      ]
    },
    { changed_fields: ["is_attending", "attendance_count"] }
  ]);
}, 20000);

it("accepts an administrative response for a pending invitation", async () => {
  await insertGuest(pool, {
    name: "Guest",
    seatLimit: 1,
    secretToken: "pending"
  });
  const ref = (await getRsvpReport(pool))[0]!.reference;
  await cli("update", ref, "--attending", "1");
  expect(await getRsvpReport(pool)).toMatchObject([
    { status: "attending", attendance_count: 1, attendance_inferred: false }
  ]);
});
