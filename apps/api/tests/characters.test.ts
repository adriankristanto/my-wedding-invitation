import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import createApp from "../src/app.js";
import runMigrations from "../src/db/runMigrations.js";
import {
  assertSafeToRunTests,
  createTestPool,
  insertCharacter,
  insertGuest,
  insertWish,
  resetDb
} from "./testDb.js";

describe("Characters routes", () => {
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

  describe("GET /api/invites/:token/characters", () => {
    it("returns 404 when the guest token is invalid", async () => {
      const res = await request(app).get(
        "/api/invites/nonexistent-token/characters"
      );

      expect(res.status).toBe(404);
      expect(res.body).toEqual({ error: "Guest not found" });
      expect(res.body).not.toHaveProperty("characters");
    });

    it("returns 400 for invalid limit query parameters", async () => {
      await insertGuest(pool, {
        name: "Guest 1",
        seatLimit: 1,
        secretToken: "guest-1-token"
      });

      const invalidQueries = ["?limit=0", "?limit=26", "?limit=abc"];

      for (const query of invalidQueries) {
        const res = await request(app).get(
          `/api/invites/guest-1-token/characters${query}`
        );

        expect(res.status).toBe(400);
        expect(res.body).toEqual({ error: "Invalid query parameters" });
      }
    });

    it("returns up to limit random characters and excludes the requesting guest", async () => {
      for (let i = 1; i <= 5; i++) {
        const guestId = await insertGuest(pool, {
          name: `Guest ${i}`,
          seatLimit: 1,
          secretToken: `guest-${i}-token`
        });
        await insertCharacter(pool, {
          guestId,
          customisations: {
            hair: `hair-${i}`,
            outfit: `outfit-${i}`
          }
        });
      }

      // Limit 3 out of 4 other guests
      const limitedRes = await request(app).get(
        "/api/invites/guest-1-token/characters?limit=3"
      );
      expect(limitedRes.status).toBe(200);
      expect(limitedRes.body.characters).toHaveLength(3);
      for (const character of limitedRes.body.characters) {
        expect(character).toEqual({
          name: expect.any(String),
          customisations: expect.any(Object),
          wishMessage: null
        });
        expect(character.name).not.toBe("Guest 1");
      }

      // Requesting more than total other guests returns all 4 others and never self
      const allOthersRes = await request(app).get(
        "/api/invites/guest-1-token/characters?limit=10"
      );
      expect(allOthersRes.status).toBe(200);
      expect(allOthersRes.body.characters).toHaveLength(4);
      const returnedNames = allOthersRes.body.characters.map(
        (c: { name: string }) => c.name
      );
      expect(returnedNames).not.toContain("Guest 1");
    });

    it("returns guests who have a character, a wish, or both, and excludes guests with neither", async () => {
      // guest POV, remember that the characters api will exclude the requesting guest from the results
      // so, we add this guest to test whether the guest itself is correctly excluded from the results
      await insertGuest(pool, {
        name: "Requester",
        seatLimit: 1,
        secretToken: "requester-token"
      });

      const bothId = await insertGuest(pool, {
        name: "Both Guest",
        seatLimit: 1,
        secretToken: "both-token"
      });
      await insertCharacter(pool, {
        guestId: bothId,
        customisations: { skinTone: "peach" }
      });
      await insertWish(pool, {
        guestId: bothId,
        message: "Happy wedding!"
      });

      const wishOnlyId = await insertGuest(pool, {
        name: "Wish Only Guest",
        seatLimit: 1,
        secretToken: "wish-only-token"
      });
      await insertWish(pool, {
        guestId: wishOnlyId,
        message: "Best wishes to you both!"
      });

      const charOnlyId = await insertGuest(pool, {
        name: "Character Only Guest",
        seatLimit: 1,
        secretToken: "char-only-token"
      });
      await insertCharacter(pool, {
        guestId: charOnlyId,
        customisations: { skinTone: "brown" }
      });

      await insertGuest(pool, {
        name: "Neither Guest",
        seatLimit: 1,
        secretToken: "neither-token"
      });

      const res = await request(app).get(
        "/api/invites/requester-token/characters?limit=10"
      );

      expect(res.status).toBe(200);
      expect(res.body.characters).toHaveLength(3);
      expect(res.body.characters).toEqual(
        expect.arrayContaining([
          {
            name: "Both Guest",
            customisations: { skinTone: "peach" },
            wishMessage: "Happy wedding!"
          },
          {
            name: "Wish Only Guest",
            customisations: null,
            wishMessage: "Best wishes to you both!"
          },
          {
            name: "Character Only Guest",
            customisations: { skinTone: "brown" },
            wishMessage: null
          }
        ])
      );
    });
  });

  describe("PUT /api/invites/:token/characters/mine", () => {
    it("returns 404 when the guest token is invalid", async () => {
      const res = await request(app)
        .put("/api/invites/nonexistent-token/characters/mine")
        .set("Content-Type", "application/json")
        .send({ customisations: { hair: "short" } });

      expect(res.status).toBe(404);
      expect(res.body).toEqual({ error: "Guest not found" });
    });

    it("returns 400 for missing customisations, >10 keys, or invalid key/value lengths", async () => {
      await insertGuest(pool, {
        name: "Jane Doe",
        seatLimit: 2,
        secretToken: "jane-doe-token"
      });

      const tooManyKeys: Record<string, string> = {};
      for (let i = 1; i <= 11; i++) {
        tooManyKeys[`key${i}`] = `val${i}`;
      }

      const invalidBodies = [
        {},
        { customisations: tooManyKeys },
        { customisations: { "": "short" } },
        { customisations: { "   ": "short" } },
        { customisations: { ["k".repeat(26)]: "short" } },
        { customisations: { hair: "" } },
        { customisations: { hair: "   " } },
        { customisations: { hair: "v".repeat(26) } }
      ];

      for (const body of invalidBodies) {
        const res = await request(app)
          .put("/api/invites/jane-doe-token/characters/mine")
          .set("Content-Type", "application/json")
          .send(body);

        expect(res.status).toBe(400);
        expect(res.body).toEqual({ error: "Invalid character data." });
      }
    });

    it("creates a character when none exists and updates it on subsequent PUT", async () => {
      await insertGuest(pool, {
        name: "Jane Doe",
        seatLimit: 2,
        secretToken: "jane-doe-token"
      });

      const created = await request(app)
        .put("/api/invites/jane-doe-token/characters/mine")
        .set("Content-Type", "application/json")
        .send({
          customisations: {
            hair: "long",
            outfit: "dress",
            colour: "red"
          }
        });

      expect(created.status).toBe(200);
      expect(created.body).toEqual({
        customisations: {
          hair: "long",
          outfit: "dress",
          colour: "red"
        }
      });

      const updated = await request(app)
        .put("/api/invites/jane-doe-token/characters/mine")
        .set("Content-Type", "application/json")
        .send({
          customisations: {
            hair: "short",
            accessories: "glasses"
          }
        });

      expect(updated.status).toBe(200);
      expect(updated.body).toEqual({
        customisations: {
          hair: "short",
          accessories: "glasses"
        }
      });

      const inviteRes = await request(app).get("/api/invites/jane-doe-token");
      expect(inviteRes.body.character).toEqual({
        customisations: {
          hair: "short",
          accessories: "glasses"
        }
      });
    });
  });
});
