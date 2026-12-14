import {
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  afterAll,
  vi,
  afterEach
} from "vitest";
import request from "supertest";
import createApp from "../src/app.js";
import runMigrations from "../src/db/runMigrations.js";
import { resetDb, createTestPool, assertSafeToRunTests } from "./testDb.js";
import { APP_NAME } from "@my-wedding-invitation/shared";

describe("GET /api/health", () => {
  const testDbPool = createTestPool();
  const app = createApp(testDbPool);

  // create the db structure
  beforeAll(async () => {
    await assertSafeToRunTests(testDbPool);
    await runMigrations(testDbPool);
  });

  beforeEach(async () => {
    await resetDb(testDbPool);
  });

  it("returns 200 status code when the database check is successful", async () => {
    const res = await request(app).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      status: "ok",
      db: "connected",
      appName: APP_NAME
    });
  });

  it("returns 503 when the database check fails", async () => {
    vi.spyOn(testDbPool, "query").mockRejectedValueOnce(
      new Error("Connection refused")
    );

    const res = await request(app).get("/api/health");
    expect(res.status).toBe(503);
    expect(res.body).toEqual({
      status: "error",
      db: "disconnected",
      appName: APP_NAME
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  afterAll(async () => await testDbPool.end());
});
