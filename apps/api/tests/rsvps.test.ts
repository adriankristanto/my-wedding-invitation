import { afterAll, beforeAll, beforeEach, describe, it, expect } from "vitest";
import createApp from "../src/app.js";
import {
  assertSafeToRunTests,
  createTestPool,
  insertGuest,
  insertRsvp,
  resetDb
} from "./testDb.js";
import runMigrations from "../src/db/runMigrations.js";
import request from "supertest";
import { updateRsvp } from "../src/admin/rsvps.js";

describe("PUT /api/invites/:token/rsvps/mine", () => {
  const pool = createTestPool();
  const app = createApp(pool);

  beforeAll(async () => {
    await assertSafeToRunTests(pool);
    await runMigrations(pool);
  });

  beforeEach(async () => {
    await resetDb(pool);
  });

  it("does not accept requests without a valid guest token", async () => {
    const res = await request(app).put(
      "/api/invites/nonexistent-token/rsvps/mine"
    );
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: "Guest not found" });
  });

  it("creates a new RSVP for the guest when none exists", async () => {
    await insertGuest(pool, {
      name: "John Doe",
      seatLimit: 2,
      secretToken: "john-doe-token"
    });
    const res = await request(app)
      .put("/api/invites/john-doe-token/rsvps/mine")
      .set("Content-Type", "application/json")
      .send({
        isAttending: true,
        dietaryRestrictions: "Vegetarian"
      });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      isAttending: true,
      dietaryRestrictions: "Vegetarian",
      attendanceCount: 2,
      revision: 1,
      attendanceInferred: true,
      updatedAt: expect.any(String)
    });
  });

  it("updates the existing RSVP for the guest when one exists", async () => {
    const guestId = await insertGuest(pool, {
      name: "Jane Doe",
      seatLimit: 3,
      secretToken: "jane-doe-token"
    });

    await insertRsvp(pool, {
      guestId,
      isAttending: false,
      dietaryRestrictions: "Nuts"
    });

    const res1 = await request(app)
      .put("/api/invites/jane-doe-token/rsvps/mine")
      .set("Content-Type", "application/json")
      .send({
        isAttending: true,
        attendanceCount: 3,
        expectedRevision: 1,
        dietaryRestrictions: "Vegetarian"
      });

    const res2 = await request(app).get("/api/invites/jane-doe-token");

    expect(res1.status).toBe(200);
    expect(res1.body).toEqual({
      isAttending: true,
      dietaryRestrictions: "Vegetarian",
      attendanceCount: 3,
      revision: 2,
      attendanceInferred: false,
      updatedAt: expect.any(String)
    });
    expect(res2.body).toEqual({
      name: "Jane Doe",
      seatLimit: 3,
      defaultLanguage: "en",
      rsvp: {
        isAttending: true,
        dietaryRestrictions: "Vegetarian",
        attendanceCount: 3,
        revision: 2,
        attendanceInferred: false,
        updatedAt: expect.any(String)
      },
      wish: null,
      character: null
    });
  });

  it("works correctly when dietaryRestrictions is null", async () => {
    await insertGuest(pool, {
      name: "Jane Doe",
      seatLimit: 3,
      secretToken: "jane-doe-token"
    });

    const res1 = await request(app)
      .put("/api/invites/jane-doe-token/rsvps/mine")
      .set("Content-Type", "application/json")
      .send({
        isAttending: true,
        dietaryRestrictions: null
      });

    const res2 = await request(app).get("/api/invites/jane-doe-token");

    expect(res1.status).toBe(200);
    expect(res1.body).toEqual({
      isAttending: true,
      dietaryRestrictions: null,
      attendanceCount: 3,
      revision: 1,
      attendanceInferred: true,
      updatedAt: expect.any(String)
    });
    expect(res2.body).toEqual({
      name: "Jane Doe",
      seatLimit: 3,
      defaultLanguage: "en",
      rsvp: {
        isAttending: true,
        dietaryRestrictions: null,
        attendanceCount: 3,
        revision: 1,
        attendanceInferred: true,
        updatedAt: expect.any(String)
      },
      wish: null,
      character: null
    });
  });

  it("makes spaces-only dietary restrictions null", async () => {
    await insertGuest(pool, {
      name: "Jane Doe",
      seatLimit: 3,
      secretToken: "jane-doe-token"
    });

    const res1 = await request(app)
      .put("/api/invites/jane-doe-token/rsvps/mine")
      .set("Content-Type", "application/json")
      .send({
        isAttending: true,
        dietaryRestrictions: "   "
      });

    const res2 = await request(app).get("/api/invites/jane-doe-token");

    expect(res1.status).toBe(200);
    expect(res1.body).toEqual({
      isAttending: true,
      dietaryRestrictions: null,
      attendanceCount: 3,
      revision: 1,
      attendanceInferred: true,
      updatedAt: expect.any(String)
    });
    expect(res2.body).toEqual({
      name: "Jane Doe",
      seatLimit: 3,
      defaultLanguage: "en",
      rsvp: {
        isAttending: true,
        dietaryRestrictions: null,
        attendanceCount: 3,
        revision: 1,
        attendanceInferred: true,
        updatedAt: expect.any(String)
      },
      wish: null,
      character: null
    });
  });

  it("stores 500 visible characters and rejects longer or oversized Unicode input", async () => {
    await insertGuest(pool, {
      name: "Lin",
      seatLimit: 1,
      secretToken: "unicode-token"
    });
    const put = (text: string) =>
      request(app)
        .put("/api/invites/unicode-token/rsvps/mine")
        .send({ isAttending: true, dietaryRestrictions: text });
    const text = "👨‍👩‍👧‍👦".repeat(500);
    const saved = await put(text);
    expect(saved.status).toBe(200);
    expect(saved.body.dietaryRestrictions).toBe(text);
    expect((await put(text + "愛")).status).toBe(400);
    expect((await put("a" + "\u0301".repeat(17000))).status).toBe(400);
  });

  it("returns 400 for invalid/missing RSVP data, such as missing isAttending, and dietary restrictions that are too long (501 characters)", async () => {
    await insertGuest(pool, {
      name: "Jane Doe",
      seatLimit: 3,
      secretToken: "jane-doe-token"
    });

    const res = await request(app)
      .put("/api/invites/jane-doe-token/rsvps/mine")
      .set("Content-Type", "application/json")
      .send({
        isAttending: true,
        dietaryRestrictions: "a".repeat(501)
      });

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: "Invalid RSVP data" });

    const res2 = await request(app)
      .put("/api/invites/jane-doe-token/rsvps/mine")
      .set("Content-Type", "application/json")
      .send({
        dietaryRestrictions: "Vegetarian"
      });

    expect(res2.status).toBe(400);
    expect(res2.body).toEqual({ error: "Invalid RSVP data" });
  });

  it("confirms an inferred response, protects it from older tabs and clears declines", async () => {
    await insertGuest(pool, {
      name: "Family",
      seatLimit: 4,
      secretToken: "family"
    });
    const put = (body: object) =>
      request(app).put("/api/invites/family/rsvps/mine").send(body);
    expect((await put({ isAttending: true })).body).toMatchObject({
      attendanceCount: 4,
      attendanceInferred: true
    });
    const yes = {
      isAttending: true,
      attendanceCount: 2,
      dietaryRestrictions: "No nuts"
    };
    expect((await put({ ...yes, expectedRevision: 1 })).body).toMatchObject({
      revision: 2,
      ...yes,
      attendanceInferred: false
    });
    expect((await put({ isAttending: true })).status).toBe(409);
    expect((await put({ isAttending: false })).status).toBe(409);
    expect(
      (await put({ ...yes, expectedRevision: 2, attendanceCount: 5 })).status
    ).toBe(409);
    expect(
      (await request(app).get("/api/invites/family")).body.rsvp
    ).toMatchObject(yes);
    expect(
      (await put({ ...yes, expectedRevision: 2, attendanceCount: 3 })).body
        .attendanceCount
    ).toBe(3);
    expect(
      (
        await put({
          ...yes,
          expectedRevision: 3,
          isAttending: false,
          attendanceCount: 0
        })
      ).body
    ).toMatchObject({
      isAttending: false,
      attendanceCount: 0,
      revision: 4,
      attendanceInferred: false,
      dietaryRestrictions: null
    });
  });

  it("rejects invalid counts instead of falling back to a legacy estimate", async () => {
    await insertGuest(pool, {
      name: "Test",
      seatLimit: 2,
      secretToken: "counts"
    });
    for (const value of [null, "", 0, -1, 1.5, "2", true, 21]) {
      const res = await request(app)
        .put("/api/invites/counts/rsvps/mine")
        .send({
          isAttending: true,
          expectedRevision: 0,
          attendanceCount: value
        });
      expect(res.status).toBe(400);
    }
    const decline = await request(app)
      .put("/api/invites/counts/rsvps/mine")
      .send({ isAttending: false, expectedRevision: 0, attendanceCount: 1 });
    expect(decline.status).toBe(400);
    expect(
      (await request(app).get("/api/invites/counts")).body.rsvp
    ).toBeNull();
  });

  it("rejects missing and malformed revisions before creating a counted response", async () => {
    await insertGuest(pool, {
      name: "Guest",
      seatLimit: 2,
      secretToken: "revision"
    });
    for (const expectedRevision of [
      undefined,
      null,
      -1,
      0.5,
      "0",
      true,
      2147483648
    ]) {
      const response = await request(app)
        .put("/api/invites/revision/rsvps/mine")
        .send({ isAttending: true, attendanceCount: 2, expectedRevision });
      expect(response.status).toBe(400);
    }
    expect(
      (await request(app).get("/api/invites/revision")).body.rsvp
    ).toBeNull();
  });

  it("only accepts one writer per revision, including concurrent first replies", async () => {
    await insertGuest(pool, {
      name: "Couple",
      seatLimit: 4,
      secretToken: "pair"
    });
    const put = (expectedRevision: number, attendanceCount: number) =>
      request(app)
        .put("/api/invites/pair/rsvps/mine")
        .send({ isAttending: true, expectedRevision, attendanceCount });
    expect((await put(1, 2)).status).toBe(409);
    for (const revision of [0, 1]) {
      const replies = await Promise.all([put(revision, 2), put(revision, 3)]);
      expect(replies.map((r) => r.status).sort()).toEqual([200, 409]);
      const winner = replies.find((r) => r.status === 200)!.body;
      expect(winner.revision).toBe(revision + 1);
      expect((await request(app).get("/api/invites/pair")).body.rsvp).toEqual(
        winner
      );
    }
  });

  it("protects admin corrections from stale dietary edits and unversioned replies", async () => {
    await insertGuest(pool, {
      name: "Family",
      seatLimit: 4,
      secretToken: "admin-edit"
    });
    const put = (body: object) =>
      request(app).put("/api/invites/admin-edit/rsvps/mine").send(body);
    const yes = { isAttending: true, attendanceCount: 4 };
    expect((await put({ ...yes, expectedRevision: 0 })).status).toBe(200);
    const { reference } = (
      await pool.query("select reference from wedding.guests")
    ).rows[0];
    await updateRsvp(pool, reference, 2);
    expect(
      (
        await put({
          ...yes,
          expectedRevision: 1,
          dietaryRestrictions: "No nuts"
        })
      ).status
    ).toBe(409);
    expect((await put({ isAttending: false })).status).toBe(409);
    expect((await put(yes)).status).toBe(400);
    expect(
      (await request(app).get("/api/invites/admin-edit")).body.rsvp
    ).toMatchObject({
      revision: 2,
      attendanceCount: 2,
      dietaryRestrictions: null
    });
    expect(
      (
        await put({
          ...yes,
          expectedRevision: 2,
          attendanceCount: 2,
          dietaryRestrictions: "No nuts"
        })
      ).body
    ).toMatchObject({
      revision: 3,
      attendanceCount: 2,
      dietaryRestrictions: "No nuts"
    });
  });

  afterAll(async () => {
    await pool.end();
  });
});
