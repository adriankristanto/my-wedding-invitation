import { afterAll, beforeAll, describe, expect, it } from "vitest";
import createApp from "../src/app.js";
import {
  assertSafeToRunTests,
  createTestPool,
  insertGuest,
  resetDb
} from "./testDb.js";
import request from "supertest";
import runMigrations from "../src/db/runMigrations.js";
import { beforeEach } from "vitest";

describe("Rate limiter", () => {
  const pool = createTestPool();

  beforeAll(async () => {
    await assertSafeToRunTests(pool);
    await runMigrations(pool);
  });

  beforeEach(async () => {
    await resetDb(pool);
  });

  it("limits the invites route, but excludes the health route", async () => {
    const app = createApp(pool, {
      rateLimiterOptions: {
        limit: 2
      }
    });

    await insertGuest(pool, {
      name: "Test Guest",
      seatLimit: 1,
      secretToken: "test"
    });

    for (let i = 0; i < 2; i++) {
      const res = await request(app).get("/api/invites/test");
      expect(res.status).toBe(200);
    }

    const res1 = await request(app).get("/api/invites/test");
    expect(res1.status).toBe(429);
    expect(res1.body).toEqual({
      error: "Too many requests, please try again later."
    });

    for (let i = 0; i < 5; i++) {
      const res = await request(app).get("/api/health");
      expect(res.status).toBe(200);
    }
  });

  it("limits different IP correctly behind a proxy", async () => {
    const app = createApp(pool, {
      trustProxy: 1,
      rateLimiterOptions: {
        limit: 2
      }
    });

    await insertGuest(pool, {
      name: "Test Guest",
      seatLimit: 1,
      secretToken: "test"
    });

    for (let i = 0; i < 3; i++) {
      const res = await request(app)
        .get("/api/invites/test")
        .set("X-Forwarded-For", "203.0.113.10");

      if (i === 2) {
        expect(res.status).toBe(429);
        expect(res.body).toEqual({
          error: "Too many requests, please try again later."
        });
      }
    }

    const res = await request(app)
      .get("/api/invites/test")
      .set("X-Forwarded-For", "203.0.113.20");

    expect(res.status).toBe(200);
  });

  afterAll(async () => {
    await pool.end();
  });
});
