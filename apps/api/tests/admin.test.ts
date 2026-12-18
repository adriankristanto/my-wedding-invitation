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
