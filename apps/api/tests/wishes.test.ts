import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import createApp from "../src/app.js";
import runMigrations from "../src/db/runMigrations.js";
import {
  assertSafeToRunTests,
  createTestPool,
  insertGuest,
  insertWish,
  resetDb
} from "./testDb.js";

describe("Wishes routes", () => {
  const pool = createTestPool();
  const app = createApp(pool);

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

  describe("GET /api/invites/:token/wishes", () => {
    it("returns 404 when the guest token is invalid", async () => {
      const res = await request(app).get(
        "/api/invites/nonexistent-token/wishes"
      );

      expect(res.status).toBe(404);
      expect(res.body).toEqual({ error: "Guest not found" });
      expect(res.body).not.toHaveProperty("wishes");
    });

    it("returns empty wishes with default pagination when no wishes exist", async () => {
      await insertGuest(pool, {
        name: "Guest 1",
        seatLimit: 1,
        secretToken: "guest-1-token"
      });

      const res = await request(app).get("/api/invites/guest-1-token/wishes");

      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        wishes: [],
        total: 0,
        limit: 10,
        offset: 0
      });
    });

    it("returns 400 for invalid limit or offset query parameters", async () => {
      await insertGuest(pool, {
        name: "Guest 1",
        seatLimit: 1,
        secretToken: "guest-1-token"
      });

      const invalidQueries = [
        "?limit=0",
        "?limit=26",
        "?limit=abc",
        "?offset=-1",
        "?offset=1.5"
      ];

      for (const query of invalidQueries) {
        const res = await request(app).get(
          `/api/invites/guest-1-token/wishes${query}`
        );

        expect(res.status).toBe(400);
        expect(res.body).toEqual({ error: "Invalid query parameters" });
      }
    });

    it("paginates wishes newest-first with limit and offset", async () => {
      for (let i = 1; i <= 5; i++) {
        const guestId = await insertGuest(pool, {
          name: `Guest ${i}`,
          seatLimit: 1,
          secretToken: `guest-${i}-token`
        });
        await insertWish(pool, {
          guestId,
          message: `Wish number ${i}`
        });
      }

      // Page 1 (offset 0, limit 1) -> newest wish (Guest 5)
      const firstPage = await request(app).get(
        "/api/invites/guest-1-token/wishes?limit=1&offset=0"
      );
      expect(firstPage.status).toBe(200);
      expect(firstPage.body).toEqual({
        wishes: [
          {
            name: "Guest 5",
            message: "Wish number 5",
            updatedAt: expect.any(String)
          }
        ],
        total: 5,
        limit: 1,
        offset: 0
      });

      // Page 2 (offset 1, limit 1) -> second newest wish (Guest 4)
      const secondPage = await request(app).get(
        "/api/invites/guest-1-token/wishes?limit=1&offset=1"
      );
      expect(secondPage.status).toBe(200);
      expect(secondPage.body).toEqual({
        wishes: [
          {
            name: "Guest 4",
            message: "Wish number 4",
            updatedAt: expect.any(String)
          }
        ],
        total: 5,
        limit: 1,
        offset: 1
      });

      // All 5 wishes in newest-first order
      const allWishes = await request(app).get(
        "/api/invites/guest-1-token/wishes?limit=5&offset=0"
      );
      expect(allWishes.status).toBe(200);
      expect(allWishes.body).toEqual({
        wishes: [5, 4, 3, 2, 1].map((i) => ({
          name: `Guest ${i}`,
          message: `Wish number ${i}`,
          updatedAt: expect.any(String)
        })),
        total: 5,
        limit: 5,
        offset: 0
      });

      const beyondTotal = await request(app).get(
        "/api/invites/guest-1-token/wishes?limit=5&offset=10"
      );
      expect(beyondTotal.status).toBe(200);
      expect(beyondTotal.body).toEqual({
        wishes: [],
        total: 5,
        limit: 5,
        offset: 10
      });

      const bigLimit = await request(app).get(
        "/api/invites/guest-1-token/wishes?limit=20&offset=0"
      );
      expect(bigLimit.status).toBe(200);
      expect(bigLimit.body).toEqual({
        wishes: [5, 4, 3, 2, 1].map((i) => ({
          name: `Guest ${i}`,
          message: `Wish number ${i}`,
          updatedAt: expect.any(String)
        })),
        total: 5,
        limit: 20,
        offset: 0
      });
    });

    it("moves an edited older wish to the top of page 1", async () => {
      const olderGuestId = await insertGuest(pool, {
        name: "Older Guest",
        seatLimit: 1,
        secretToken: "older-guest-token"
      });
      await insertWish(pool, {
        guestId: olderGuestId,
        message: "Initial older wish"
      });
      await pool.query(
        `
          update wedding.wishes
          set created_at = now() - interval '1 hour',
              updated_at = now() - interval '1 hour'
          where guest_id = $1;
        `,
        [olderGuestId]
      );

      const newerGuestId = await insertGuest(pool, {
        name: "Newer Guest",
        seatLimit: 1,
        secretToken: "newer-guest-token"
      });
      await insertWish(pool, {
        guestId: newerGuestId,
        message: "Newer wish"
      });

      const beforeEdit = await request(app).get(
        "/api/invites/older-guest-token/wishes?limit=2&offset=0"
      );
      expect(beforeEdit.status).toBe(200);
      expect(
        beforeEdit.body.wishes.map((w: { name: string }) => w.name)
      ).toEqual(["Newer Guest", "Older Guest"]);

      const editRes = await request(app)
        .put("/api/invites/older-guest-token/wishes/mine")
        .set("Content-Type", "application/json")
        .send({ message: "Edited older wish" });
      expect(editRes.status).toBe(200);

      const afterEdit = await request(app).get(
        "/api/invites/older-guest-token/wishes?limit=2&offset=0"
      );
      expect(afterEdit.status).toBe(200);
      expect(afterEdit.body.wishes).toEqual([
        {
          name: "Older Guest",
          message: "Edited older wish",
          updatedAt: expect.any(String)
        },
        {
          name: "Newer Guest",
          message: "Newer wish",
          updatedAt: expect.any(String)
        }
      ]);
    });
  });

  describe("PUT /api/invites/:token/wishes/mine", () => {
    it("returns 404 when the guest token is invalid", async () => {
      const res = await request(app)
        .put("/api/invites/nonexistent-token/wishes/mine")
        .set("Content-Type", "application/json")
        .send({ message: "Congratulations!" });

      expect(res.status).toBe(404);
      expect(res.body).toEqual({ error: "Guest not found" });
    });

    it("stores 1000 visible characters and rejects longer or oversized Unicode input", async () => {
      await insertGuest(pool, {
        name: "Lin",
        seatLimit: 1,
        secretToken: "unicode-token"
      });
      const put = (text: string) =>
        request(app)
          .put("/api/invites/unicode-token/wishes/mine")
          .send({ message: text });
      const text = "👨‍👩‍👧‍👦".repeat(1000);
      const saved = await put(text);
      expect(saved.status).toBe(200);
      expect(saved.body.message).toBe(text);
      expect((await put(text + "愛")).status).toBe(400);
      expect((await put("a" + "\u0301".repeat(17000))).status).toBe(400);
    });

    it("returns 400 when message is missing, empty, spaces-only, or exceeds 1000 chars", async () => {
      await insertGuest(pool, {
        name: "Jane Doe",
        seatLimit: 2,
        secretToken: "jane-doe-token"
      });

      const invalidBodies = [
        {},
        { message: "" },
        { message: "    " },
        { message: "a".repeat(1001) }
      ];

      for (const body of invalidBodies) {
        const res = await request(app)
          .put("/api/invites/jane-doe-token/wishes/mine")
          .set("Content-Type", "application/json")
          .send(body);

        expect(res.status).toBe(400);
        expect(res.body).toEqual({ error: "Invalid wish data" });
      }
    });

    it("creates a wish when none exists and updates it on subsequent PUT", async () => {
      await insertGuest(pool, {
        name: "Jane Doe",
        seatLimit: 2,
        secretToken: "jane-doe-token"
      });

      const created = await request(app)
        .put("/api/invites/jane-doe-token/wishes/mine")
        .set("Content-Type", "application/json")
        .send({ message: "  So happy for you two!  " });

      expect(created.status).toBe(200);
      expect(created.body).toEqual({
        message: "So happy for you two!",
        updatedAt: expect.any(String)
      });

      const updated = await request(app)
        .put("/api/invites/jane-doe-token/wishes/mine")
        .set("Content-Type", "application/json")
        .send({ message: "Updated wish message!" });

      expect(updated.status).toBe(200);
      expect(updated.body).toEqual({
        message: "Updated wish message!",
        updatedAt: expect.any(String)
      });

      const inviteRes = await request(app).get("/api/invites/jane-doe-token");
      expect(inviteRes.body.wish).toEqual({
        message: "Updated wish message!",
        updatedAt: expect.any(String)
      });

      const wishesList = await request(app).get(
        "/api/invites/jane-doe-token/wishes"
      );
      expect(wishesList.body.total).toBe(1);
    });
  });
});
