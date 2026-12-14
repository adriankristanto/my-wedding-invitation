import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  assertSafeToRunTests,
  createTestPool,
  insertGuest,
  resetDb
} from "./testDb.js";
import createApp from "../src/app.js";
import runMigrations from "../src/db/runMigrations.js";
import request from "supertest";

describe("Error handler middleware", () => {
  const pool = createTestPool();
  const app = createApp(pool);

  beforeAll(async () => {
    await assertSafeToRunTests(pool);
    await runMigrations(pool);
  });

  beforeEach(async () => {
    await resetDb(pool);
  });

  it("returns 400 for malformed JSON", async () => {
    await insertGuest(pool, {
      name: "Jane Doe",
      seatLimit: 3,
      secretToken: "jane-doe-token"
    });

    const res = await request(app)
      .put("/api/invites/jane-doe-token/rsvps/mine")
      .set("Content-Type", "application/json")
      .send('{"isAttending": true, "dietaryRestrictions": "Vegetarian"'); // missing closing brace

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: "Invalid request body" });
  });

  it("returns 413 for request body that is too large", async () => {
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
        dietaryRestrictions: "a".repeat(200_000)
      });

    expect(res.status).toBe(413);
    expect(res.body).toEqual({ error: "Request body is too large" });
  });

  afterAll(async () => {
    await pool.end();
  });
});
