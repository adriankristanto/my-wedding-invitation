import request from "supertest";
import { afterAll, beforeAll, beforeEach, expect, it } from "vitest";
import createApp from "../src/app.js";
import { formatWish, listWishes, moderateWish } from "../src/admin/wishes.js";
import runMigrations from "../src/db/runMigrations.js";
import {
  assertSafeToRunTests,
  createTestPool,
  insertCharacter,
  insertGuest,
  resetDb
} from "./testDb.js";

const pool = createTestPool();
const app = createApp(pool);
const author = "/api/invites/author";
const viewer = "/api/invites/viewer";
const submit = (message: string) =>
  request(app)
    .put(author + "/wishes/mine")
    .send({ message })
    .expect(200);
const feed = () =>
  request(app)
    .get(viewer + "/wishes")
    .expect(200);
const game = () =>
  request(app)
    .get(viewer + "/characters")
    .expect(200);
let guestId: string;
let ref: string;

beforeAll(async () => {
  await assertSafeToRunTests(pool);
  await runMigrations(pool);
});
beforeEach(async () => {
  await resetDb(pool);
  guestId = await insertGuest(pool, {
    name: "Alex",
    seatLimit: 1,
    secretToken: "author"
  });
  await insertGuest(pool, {
    name: "Alex",
    seatLimit: 1,
    secretToken: "viewer"
  });
  ref = (
    await pool.query("select reference from wedding.guests where id=$1", [
      guestId
    ])
  ).rows[0].reference;
});
afterAll(async () => {
  await pool.end();
});

it("publishes immediately, keeps hidden edits private, and restores the latest text", async () => {
  await submit("Original");
  expect((await feed()).body).toMatchObject({
    total: 1,
    wishes: [{ message: "Original" }]
  });
  expect((await game()).body.characters).toMatchObject([
    { wishMessage: "Original" }
  ]);
  await moderateWish(pool, ref, "hide");
  await moderateWish(pool, ref, "mark-read", 1);
  expect((await game()).body.characters).toEqual([]);
  await insertCharacter(pool, {
    guestId,
    customisations: { hair: "hair-1", outfit: "outfit-1" }
  });
  await submit("Edited");
  expect((await feed()).body).toMatchObject({ total: 0, wishes: [] });
  expect((await game()).body.characters).toMatchObject([
    { wishMessage: null, customisations: { hair: "hair-1" } }
  ]);
  const own = await request(app).get(author).expect(200);
  expect(own.body.wish.message).toBe("Edited");
  expect(await listWishes(pool, true)).toMatchObject([
    { hidden: true, unread: true, message: "Edited" }
  ]);
  await moderateWish(pool, ref, "restore", 2);
  expect((await feed()).body).toMatchObject({
    total: 1,
    wishes: [own.body.wish]
  });
  expect((await game()).body.characters).toMatchObject([
    { wishMessage: "Edited" }
  ]);
  expect(await listWishes(pool, true)).toMatchObject([{ hidden: false }]);
});

it("rejects stale review and restore without publishing or logging changes", async () => {
  await submit("Original");
  await moderateWish(pool, ref, "hide");
  const [reviewed] = await listWishes(pool);
  expect(reviewed!.revision).toBe(1);
  await submit("Replacement");
  for (const action of ["mark-read", "restore"] as const) {
    await expect(
      moderateWish(pool, ref, action, reviewed!.revision)
    ).rejects.toThrow("Wish changed");
    await expect(moderateWish(pool, ref, action)).rejects.toThrow("--revision");
  }
  expect(await listWishes(pool, true)).toMatchObject([
    { hidden: true, revision: 2 }
  ]);
  expect((await feed()).body.total).toBe(0);
  expect(
    (await pool.query("select action from wedding.guest_audit")).rows
  ).toEqual([{ action: "wish-hide" }]);
  await moderateWish(pool, ref, "mark-read", 2);
  expect(await listWishes(pool, true)).toEqual([]);
});

it("only resets review status when the message actually changes", async () => {
  const original = await submit("Best wishes");
  expect(await listWishes(pool, true)).toHaveLength(1);
  expect(await moderateWish(pool, ref, "mark-read", 1)).toBe(true);
  expect(await moderateWish(pool, ref, "mark-read", 1)).toBe(false);
  expect((await submit(" Best wishes ")).body).toEqual(original.body);
  expect(await listWishes(pool, true)).toEqual([]);
  expect(await listWishes(pool)).toMatchObject([
    { unread: false, revision: 1 }
  ]);
  await submit("New wish");
  expect(await listWishes(pool, true)).toMatchObject([{ message: "New wish" }]);
  expect((await feed()).body.wishes).toMatchObject([{ message: "New wish" }]);
});

it("audits only state changes and never restores a revoked invitation", async () => {
  await expect(moderateWish(pool, ref, "hide")).rejects.toThrow("No wish");
  await submit("Private");
  await pool.query("update wedding.guests set revoked_at=now() where id=$1", [
    guestId
  ]);
  for (const action of [
    "hide",
    "hide",
    "restore",
    "restore",
    "mark-read"
  ] as const) {
    await moderateWish(pool, ref, action, 1);
  }
  expect((await feed()).body.total).toBe(0);
  expect((await game()).body.characters).toEqual([]);
  expect(await listWishes(pool)).toMatchObject([
    { revoked: true, hidden: false, unread: false }
  ]);
  expect(
    (
      await pool.query(
        "select action, changed_fields from wedding.guest_audit order by id"
      )
    ).rows
  ).toEqual([
    { action: "wish-hide", changed_fields: ["hidden_at"] },
    { action: "wish-restore", changed_fields: ["hidden_at"] },
    { action: "wish-mark-read", changed_fields: ["read_at"] }
  ]);
});

it("keeps control characters and line breaks out of the terminal preview", async () => {
  await submit("Hello\nG000\u001b[31m");
  const [wish] = await listWishes(pool, true);
  expect(formatWish(wish!)).toContain("\n  Hello G000 [31m");
});
