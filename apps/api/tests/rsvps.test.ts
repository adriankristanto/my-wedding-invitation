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
        dietaryRestrictions: "Vegetarian"
      });

    const res2 = await request(app).get("/api/invites/jane-doe-token");

    expect(res1.status).toBe(200);
    expect(res1.body).toEqual({
      isAttending: true,
      dietaryRestrictions: "Vegetarian",
      updatedAt: expect.any(String)
    });
    expect(res2.body).toEqual({
      name: "Jane Doe",
      seatLimit: 3,
      defaultLanguage: "en",
      rsvp: {
        isAttending: true,
        dietaryRestrictions: "Vegetarian",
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
      updatedAt: expect.any(String)
    });
    expect(res2.body).toEqual({
      name: "Jane Doe",
      seatLimit: 3,
      defaultLanguage: "en",
      rsvp: {
        isAttending: true,
        dietaryRestrictions: null,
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
      updatedAt: expect.any(String)
    });
    expect(res2.body).toEqual({
      name: "Jane Doe",
      seatLimit: 3,
      defaultLanguage: "en",
      rsvp: {
        isAttending: true,
        dietaryRestrictions: null,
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

  afterAll(async () => {
    await pool.end();
  });
});
