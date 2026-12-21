import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import createApp from "../src/app.js";
import {
  assertSafeToRunTests,
  createTestPool,
  insertCharacter,
  insertGuest,
  insertRsvp,
  insertWish,
  resetDb
} from "./testDb.js";
import runMigrations from "../src/db/runMigrations.js";
import request from "supertest";

describe("GET /api/invites/:token", () => {
  const pool = createTestPool();
  const app = createApp(pool);

  beforeAll(async () => {
    await assertSafeToRunTests(pool);
    await runMigrations(pool);
  });

  beforeEach(async () => {
    await resetDb(pool);
  });

  it("sets Cache-Control header to no-store", async () => {
    const res = await request(app).get("/api/invites/test-token");
    expect(res.headers["cache-control"]).toBe("no-store");
  });

  it("returns 404 when the guest is not found", async () => {
    const res = await request(app).get("/api/invites/nonexistent-token");
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: "Guest not found" });
  });

  it("returns the guest data when the guest is found and does not leak id or secretToken", async () => {
    await insertGuest(pool, {
      name: "John Doe",
      seatLimit: 2,
      secretToken: "john-doe-token"
    });
    const res = await request(app).get("/api/invites/john-doe-token");
    expect(res.status).toBe(200);
    expect(res.body).not.toHaveProperty("secretToken");
    expect(res.body).not.toHaveProperty("secret_token");
    expect(res.body).not.toHaveProperty("id");
    expect(res.body).toEqual({
      name: "John Doe",
      seatLimit: 2,
      defaultLanguage: "en",
      rsvp: null,
      wish: null,
      character: null
    });
  });

  it("returns the guest data with RSVP, wish, and character when they exist", async () => {
    const guestId = await insertGuest(pool, {
      name: "Jane Doe",
      seatLimit: 3,
      secretToken: "jane-doe-token"
    });

    await insertRsvp(pool, {
      guestId,
      isAttending: true,
      dietaryRestrictions: "Vegetarian"
    });

    await insertWish(pool, {
      guestId,
      message: "Congratulations!"
    });

    await insertCharacter(pool, {
      guestId,
      customisations: {
        hairColor: "Blonde",
        outfit: "Formal"
      }
    });

    const res = await request(app).get("/api/invites/jane-doe-token");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      name: "Jane Doe",
      seatLimit: 3,
      defaultLanguage: "en",
      rsvp: {
        isAttending: true,
        dietaryRestrictions: "Vegetarian",
        attendanceCount: 3,
        revision: 1,
        attendanceInferred: false,
        updatedAt: expect.any(String)
      },
      wish: {
        message: "Congratulations!",
        updatedAt: expect.any(String)
      },
      character: {
        customisations: {
          hairColor: "Blonde",
          outfit: "Formal"
        }
      }
    });
  });

  it("returns everything correctly even when the dietary restrictions are null", async () => {
    const guestId = await insertGuest(pool, {
      name: "Jane Doe",
      seatLimit: 3,
      secretToken: "jane-doe-token"
    });

    await insertRsvp(pool, {
      guestId,
      isAttending: true,
      dietaryRestrictions: null
    });

    await insertWish(pool, {
      guestId,
      message: "Congratulations!"
    });

    await insertCharacter(pool, {
      guestId,
      customisations: {
        hairColor: "Blonde",
        outfit: "Formal"
      }
    });

    const res = await request(app).get("/api/invites/jane-doe-token");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      name: "Jane Doe",
      seatLimit: 3,
      defaultLanguage: "en",
      rsvp: {
        isAttending: true,
        dietaryRestrictions: null,
        attendanceCount: 3,
        revision: 1,
        attendanceInferred: false,
        updatedAt: expect.any(String)
      },
      wish: {
        message: "Congratulations!",
        updatedAt: expect.any(String)
      },
      character: {
        customisations: {
          hairColor: "Blonde",
          outfit: "Formal"
        }
      }
    });
  });

  afterAll(async () => {
    await pool.end();
  });
});
