import { seedDemoGuests } from "../src/db/seedDemoGuests.js";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  expect,
  it,
  vi
} from "vitest";
import { mkdtemp, rm, readFile, writeFile, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import request from "supertest";
import { parse } from "csv-parse/sync";
import { manage, listGuests } from "../src/admin/guests.js";
import { readGuests, guest, csv } from "../src/admin/csv.js";
import { hashToken } from "../src/invitationToken.js";
import createApp from "../src/app.js";
import runMigrations from "../src/db/runMigrations.js";
import {
  createTestPool,
  assertSafeToRunTests,
  resetDb,
  insertGuest,
  insertWish
} from "./testDb.js";

const pool = createTestPool(),
  app = createApp(pool);
const entry = guest("G001", "Alice & Bob", "2");
let dir: string, output: string;
const log = vi.fn();
beforeAll(async () => {
  await assertSafeToRunTests(pool);
  await runMigrations(pool);
});
beforeEach(async () => {
  await resetDb(pool);
  dir = await mkdtemp(join(tmpdir(), "guest-test-"));
  output = join(dir, "private.csv");
  vi.stubEnv("INVITATION_ORIGIN", "https://invite.example.org");
  log.mockClear();
});
afterEach(async () => {
  vi.unstubAllEnvs();
  await rm(dir, { recursive: true, force: true });
});
afterAll(async () => {
  await pool.end();
});
async function invite(file: string) {
  const data = await readFile(file, "utf8");
  const [row] = parse(data, { columns: true }) as { url: string }[];
  expect(row?.url).toMatch(/^https:\/\/invite\.example\.org\/i\/[\w-]{43}$/);
  const token = row!.url.split("/").pop()!;
  expect(JSON.stringify(log.mock.calls)).not.toContain(token);
  return "/api/invites/" + token;
}
it("validates CSV, handles commas and BOM, and rejects duplicate references", async () => {
  const file = join(dir, "in.csv");
  const input = '\uFEFFreference,name,seat_limit\nG001,"Alice, Bob",2\n';
  await writeFile(file, input);
  expect(await readGuests(file)).toEqual([{ ...entry, name: "Alice, Bob" }]);
  await writeFile(file, input + "G001,Jane,1");
  await expect(readGuests(file)).rejects.toThrow(/Duplicate/);
  expect(csv([{ name: "=1+1" }], ["name"])).toContain("'=1+1");
});
it("validates the optional language column and defaults new blank entries to English", async () => {
  const file = join(dir, "input.csv");
  const header = "reference,name,seat_limit,default_language\n";
  await writeFile(
    file,
    header + "G001,Alice,1,\nG002,Budi,2,id\nG003,王先生,1,zh-Hant"
  );
  const rows = await readGuests(file);
  await manage(
    pool,
    { kind: "import", rows, updateExisting: false },
    { output, log }
  );
  expect((await listGuests(pool)).map((row) => row.default_language)).toEqual([
    "en",
    "id",
    "zh-Hant"
  ]);
  await writeFile(file, header + "G004,Alice,1,en\nG005,Budi,2,fr");
  await expect(readGuests(file)).rejects.toThrow(
    /Record 3: Expected default_language/
  );
  await expect(
    pool.query("update wedding.guests set default_language='fr'")
  ).rejects.toMatchObject({ code: "23514" });
});

it("previews and audits language changes without replacing links or resetting omitted values", async () => {
  await manage(pool, { kind: "add", entry }, { output, log });
  const path = await invite(output);
  const change = {
    kind: "import" as const,
    rows: [guest("G001", entry.name, "2", "id")],
    updateExisting: false
  };
  await manage(pool, change, { dryRun: true, log });
  expect(log).toHaveBeenCalledWith("G001 default_language en → id");
  await expect(manage(pool, change, { log })).rejects.toThrow(
    /update-existing/
  );
  expect((await request(app).get(path)).body.defaultLanguage).toBe("en");
  await manage(pool, { ...change, updateExisting: true }, { log });
  expect(
    (
      await pool.query(
        "select changed_fields from wedding.guest_audit where action='update'"
      )
    ).rows
  ).toEqual([{ changed_fields: ["default_language"] }]);
  for (const row of [
    guest("G001", entry.name, "3"),
    guest("G001", "New name", "3", " ")
  ]) {
    await manage(
      pool,
      { kind: "import", rows: [row], updateExisting: true },
      { log }
    );
    expect((await request(app).get(path)).body.defaultLanguage).toBe("id");
  }
  await manage(
    pool,
    { kind: "update", reference: "G001", language: "zh-Hant" },
    { log }
  );
  expect((await request(app).get(path)).body.defaultLanguage).toBe("zh-Hant");
});

it("enforces Unicode and seat limits in both CLI and PostgreSQL", async () => {
  const name = "𠮷".repeat(200);
  expect(guest("G002", name, "20").name).toBe(name);
  await insertGuest(pool, { name, seatLimit: 20, secretToken: "valid" });
  for (const [name, seats] of [
    [" ", 1],
    ["A".repeat(201), 1],
    ["A", 21],
    ["A", 0]
  ] as const) {
    expect(() => guest("G003", name, String(seats))).toThrow();
    await expect(
      insertGuest(pool, { name, seatLimit: seats, secretToken: "invalid" })
    ).rejects.toMatchObject({ code: "23514" });
  }
});
it("previews, imports once and requires opt-in for edits", async () => {
  const op = { kind: "import", rows: [entry], updateExisting: false } as const;
  await manage(pool, { ...op, rows: [entry] }, { dryRun: true, log });
  expect(await listGuests(pool)).toHaveLength(0);
  await manage(pool, { ...op, rows: [entry] }, { output, log });
  const path = await invite(output);
  expect((await stat(output)).mode & 0o077).toBe(0);
  const { rows } = await pool.query("select * from wedding.guests");
  expect(rows[0]).not.toHaveProperty("secret_token");
  expect(rows[0].secret_token_hash).toEqual(hashToken(path.split("/").pop()!));
  await manage(pool, { ...op, rows: [entry] }, { output, log });
  const rowsToUpdate = [{ ...entry, seat_limit: 4 }];
  await expect(
    manage(pool, { ...op, rows: rowsToUpdate }, { log })
  ).rejects.toThrow(/update-existing/);
  await manage(
    pool,
    { ...op, rows: rowsToUpdate, updateExisting: true },
    { log }
  );
  expect((await request(app).get(path)).body.seatLimit).toBe(4);
  expect(
    (await pool.query("select * from wedding.guest_audit")).rows
  ).toHaveLength(2);
});
it("rolls back the whole batch when a private file already exists", async () => {
  await writeFile(output, "untouched");
  await expect(
    manage(
      pool,
      {
        kind: "import",
        rows: [entry, { ...entry, reference: "G002" }],
        updateExisting: false
      },
      { output, log }
    )
  ).rejects.toThrow(/already exists/);
  expect(await listGuests(pool)).toHaveLength(0);
  expect(await readFile(output, "utf8")).toBe("untouched");
});
it("rotates, revokes and restores without losing wishes or exposing revoked guests", async () => {
  const reference = entry.reference,
    options = { log, confirm: reference };
  await manage(pool, { kind: "add", entry }, { output, log });
  const original = await invite(output);
  const id = (await pool.query("select id from wedding.guests")).rows[0].id;
  await insertWish(pool, { guestId: id, message: "Hello!" });
  await insertGuest(pool, {
    name: "Other",
    seatLimit: 1,
    secretToken: "other"
  });
  const next = join(dir, "next.csv");
  await manage(
    pool,
    { kind: "rotate-token", reference },
    { ...options, output: next }
  );
  const rotated = await invite(next);
  await request(app).get(original).expect(404);
  await request(app).get(rotated).expect(200);
  await expect(
    manage(pool, { kind: "revoke", reference }, { log })
  ).rejects.toThrow(/confirm/);
  await manage(pool, { kind: "revoke", reference }, options);
  await manage(
    pool,
    { kind: "import", rows: [entry], updateExisting: true },
    { log }
  );
  await request(app).get(rotated).expect(404);
  await request(app)
    .put(rotated + "/wishes/mine")
    .send({ message: "edit" })
    .expect(404);
  expect(
    (await request(app).get("/api/invites/other/characters")).body.characters
  ).toEqual([]);
  expect(
    (await request(app).get("/api/invites/other/wishes")).body.wishes
  ).toEqual([]);
  const restored = join(dir, "restore.csv");
  await manage(
    pool,
    { kind: "restore", reference },
    { ...options, output: restored }
  );
  await request(app).get(rotated).expect(404);
  expect(
    (await request(app).get(await invite(restored))).body.wish.message
  ).toBe("Hello!");
});

async function seed() {
  const client = await pool.connect();
  try {
    await client.query("begin");
    await seedDemoGuests(client);
    await client.query("commit");
  } finally {
    client.release(true);
  }
}

it("does not reissue a rotated demo link when migration 004 assigned another reference", async () => {
  const originalToken = "alice-bob-secret-token-demo";
  // Model the migrated row after IDs 1–3 were removed from the old database.
  await pool.query("alter table wedding.guests alter column id restart with 4");
  await pool.query(
    "insert into wedding.guests (reference, name, seat_limit, secret_token_hash) values ('G9004', 'Alice & Bob', 2, $1)",
    [hashToken(originalToken)]
  );
  await manage(
    pool,
    { kind: "rotate-token", reference: "G9004" },
    { confirm: "G9004", output, log }
  );
  await manage(
    pool,
    { kind: "update", reference: "G9004", name: "Renamed" },
    { log }
  );
  await seed();
  await request(app)
    .get("/api/invites/" + originalToken)
    .expect(404);
  const current = await request(app)
    .get(await invite(output))
    .expect(200);
  expect(current.body.name).toBe("Renamed");
  expect((await listGuests(pool)).map((row) => row.reference)).toEqual([
    "G9004"
  ]);
});

it("reseeds after rotation without restoring old links or adding demo data to a real guest", async () => {
  await manage(
    pool,
    { kind: "add", entry: guest("G9002", "Real Guest", "5") },
    { output, log }
  );
  const real = await invite(output);
  await seed();
  const original = "/api/invites/alice-bob-secret-token-demo";
  await request(app).get(original).expect(200);
  const rotated = join(dir, "rotated.csv");
  await manage(
    pool,
    { kind: "rotate-token", reference: "G9001" },
    { confirm: "G9001", output: rotated, log }
  );
  await seed();
  expect(await listGuests(pool)).toHaveLength(3);
  await request(app).get(original).expect(404);
  expect(
    (await request(app).get(await invite(rotated))).body.wish.message
  ).toBe("Hope to see you there!");
  expect((await request(app).get(real)).body).toMatchObject({
    name: "Real Guest",
    seatLimit: 5,
    rsvp: null,
    wish: null,
    character: null
  });
});

it("blocks seat reductions below attendance in previews, applies and SQL", async () => {
  await manage(pool, { kind: "add", entry }, { output, log });
  const path = await invite(output);
  const put = (attendanceCount: number, expectedRevision = 0) =>
    request(app)
      .put(path + "/rsvps/mine")
      .send({ isAttending: true, attendanceCount, expectedRevision });
  expect((await put(2)).status).toBe(200);
  for (const dryRun of [true, false]) {
    await expect(
      manage(
        pool,
        {
          kind: "import",
          rows: [{ ...entry, seat_limit: 1 }],
          updateExisting: true
        },
        { dryRun, log }
      )
    ).rejects.toThrow("Correct the RSVP");
    await expect(
      manage(
        pool,
        { kind: "update", reference: entry.reference, seats: "1" },
        { dryRun, log }
      )
    ).rejects.toThrow("Correct the RSVP");
  }
  await expect(
    pool.query("update wedding.guests set seat_limit=1")
  ).rejects.toMatchObject({ constraint: "rsvp_attendance_valid" });
  await expect(
    pool.query("update wedding.rsvps set attendance_limit=3")
  ).rejects.toMatchObject({ constraint: "rsvp_capacity" });
  expect((await put(1, 1)).status).toBe(200);
  await manage(
    pool,
    { kind: "update", reference: entry.reference, seats: "1" },
    { log }
  );
  expect((await put(2, 2)).status).toBe(409);
  expect((await request(app).get(path)).body).toMatchObject({
    seatLimit: 1,
    rsvp: { attendanceCount: 1 }
  });
});
