import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ApiError,
  getCharacters,
  getInvite,
  getWishes,
  upsertCharacter,
  upsertRsvp,
  upsertWish
} from "./client";

describe("Helper functions", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe("getInvite", () => {
    it("returns the guest data if status is 200", async () => {
      const mockGuest = {
        name: "John Doe",
        seatLimit: 2,
        defaultLanguage: "en",
        rsvp: null,
        wish: null,
        character: null
      };

      const mockFetch = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify(mockGuest), {
          status: 200
        })
      );
      vi.stubGlobal("fetch", mockFetch);
      const response = await getInvite("test-token");
      expect(response).toEqual(mockGuest);
      expect(mockFetch).toHaveBeenCalledWith(
        "/api/invites/test-token",
        undefined
      );
    });

    it("throws an ApiError if status is not 200 or if the status is 200 but the JSON response is malformed", async () => {
      // fetch will still resolve on non-2xx status codes
      const mockFetch = vi
        .fn()
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              error: "Guest not found"
            }),
            {
              status: 404
            }
          )
        )
        .mockResolvedValueOnce(new Response("<h1>Hello</h1>", { status: 200 }));
      vi.stubGlobal("fetch", mockFetch);

      const error = await getInvite("invalid-token").catch(
        (err: unknown) => err
      );
      expect(mockFetch).toHaveBeenCalledWith(
        "/api/invites/invalid-token",
        undefined
      );
      expect(error).toMatchObject({
        message: "Guest not found",
        status: 404,
        data: { error: "Guest not found" }
      });
      expect(error).toBeInstanceOf(ApiError);

      const error2 = await getInvite("valid-token").catch(
        (err: unknown) => err
      );
      expect(error2).toMatchObject({
        message: "Invalid JSON response",
        status: 200,
        data: null
      });
      expect(error2).toBeInstanceOf(ApiError);
    });

    it("lets the error propagate if fetch itself fails", async () => {
      const mockFetch = vi
        .fn()
        .mockRejectedValueOnce(new TypeError("Failed to fetch"));
      vi.stubGlobal("fetch", mockFetch);

      const error = await getInvite("any-token").catch((err: unknown) => err);
      expect(mockFetch).toHaveBeenCalledWith(
        "/api/invites/any-token",
        undefined
      );
      expect(error).toBeInstanceOf(TypeError);
      expect(error).toHaveProperty("message", "Failed to fetch");
    });

    it("throws an ApiError if the server returns a non-JSON error", async () => {
      const mockFetch = vi
        .fn()
        .mockResolvedValueOnce(
          new Response("<h1>Internal Server Error</h1>", { status: 500 })
        );
      vi.stubGlobal("fetch", mockFetch);

      const error = await getInvite("any-token").catch((err: unknown) => err);
      expect(mockFetch).toHaveBeenCalledWith(
        "/api/invites/any-token",
        undefined
      );
      expect(error).toBeInstanceOf(ApiError);
      expect(error).toMatchObject({
        message: "Request failed with status 500",
        status: 500,
        data: null
      });
    });

    it("URL-encodes special characters in the guest token", async () => {
      const mockGuest = {
        name: "Jane Doe",
        seatLimit: 1,
        defaultLanguage: "en",
        rsvp: null,
        wish: null,
        character: null
      };

      const mockFetch = vi
        .fn()
        .mockResolvedValueOnce(
          new Response(JSON.stringify(mockGuest), { status: 200 })
        );
      vi.stubGlobal("fetch", mockFetch);

      await getInvite("token/with?special&chars");
      expect(mockFetch).toHaveBeenCalledWith(
        "/api/invites/token%2Fwith%3Fspecial%26chars",
        undefined
      );
    });
  });

  describe("upsertRsvp", () => {
    it("sends PUT /rsvps/mine with JSON body and returns the saved RSVP", async () => {
      const payload = {
        expectedRevision: 0,
        isAttending: true,
        attendanceCount: 1,
        dietaryRestrictions: "Vegetarian"
      };
      const mockRsvp = {
        isAttending: true,
        attendanceCount: 1,
        revision: 1,
        attendanceInferred: false,
        dietaryRestrictions: "Vegetarian",
        updatedAt: "2026-12-14T12:00:00.000Z"
      };

      const mockFetch = vi
        .fn()
        .mockResolvedValueOnce(
          new Response(JSON.stringify(mockRsvp), { status: 200 })
        );
      vi.stubGlobal("fetch", mockFetch);

      const response = await upsertRsvp("test-token", payload);
      expect(response).toEqual(mockRsvp);
      expect(mockFetch).toHaveBeenCalledWith(
        "/api/invites/test-token/rsvps/mine",
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        }
      );
    });
  });

  describe("getWishes", () => {
    it("sends default limit and offset query params and returns paginated wishes", async () => {
      const mockWishes = {
        wishes: [
          {
            name: "Alice",
            message: "Congrats!",
            updatedAt: "2026-12-14T12:00:00.000Z"
          }
        ],
        total: 1,
        limit: 5,
        offset: 0
      };

      const mockFetch = vi
        .fn()
        .mockResolvedValueOnce(
          new Response(JSON.stringify(mockWishes), { status: 200 })
        );
      vi.stubGlobal("fetch", mockFetch);

      const response = await getWishes("test-token");
      expect(response).toEqual(mockWishes);
      expect(mockFetch).toHaveBeenCalledWith(
        "/api/invites/test-token/wishes?limit=5&offset=0",
        undefined
      );
    });

    it("passes custom limit and offset query params", async () => {
      const mockWishes = { wishes: [], total: 10, limit: 10, offset: 5 };
      const mockFetch = vi
        .fn()
        .mockResolvedValueOnce(
          new Response(JSON.stringify(mockWishes), { status: 200 })
        );
      vi.stubGlobal("fetch", mockFetch);

      const response = await getWishes("test-token", 10, 5);
      expect(response).toEqual(mockWishes);
      expect(mockFetch).toHaveBeenCalledWith(
        "/api/invites/test-token/wishes?limit=10&offset=5",
        undefined
      );
    });
  });

  describe("upsertWish", () => {
    it("sends PUT /wishes/mine with JSON body and returns the saved wish", async () => {
      const payload = { message: "Wishing you both a lifetime of happiness!" };
      const mockWish = {
        message: "Wishing you both a lifetime of happiness!",
        updatedAt: "2026-12-14T12:00:00.000Z"
      };

      const mockFetch = vi
        .fn()
        .mockResolvedValueOnce(
          new Response(JSON.stringify(mockWish), { status: 200 })
        );
      vi.stubGlobal("fetch", mockFetch);

      const response = await upsertWish("test-token", payload);
      expect(response).toEqual(mockWish);
      expect(mockFetch).toHaveBeenCalledWith(
        "/api/invites/test-token/wishes/mine",
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        }
      );
    });
  });

  describe("getCharacters", () => {
    it("sends default and custom limit query params and returns characters", async () => {
      const mockCharacters = {
        characters: [
          {
            name: "Alice",
            customisations: { hair: "long", outfit: "dress" },
            wishMessage: "Congrats!"
          },
          {
            name: "Bob",
            customisations: null,
            wishMessage: "Best wishes!"
          }
        ]
      };

      const mockFetch = vi
        .fn()
        .mockResolvedValueOnce(
          new Response(JSON.stringify(mockCharacters), { status: 200 })
        )
        .mockResolvedValueOnce(
          new Response(JSON.stringify(mockCharacters), { status: 200 })
        );
      vi.stubGlobal("fetch", mockFetch);

      const defaultRes = await getCharacters("test-token");
      expect(defaultRes).toEqual(mockCharacters);
      expect(mockFetch).toHaveBeenNthCalledWith(
        1,
        "/api/invites/test-token/characters?limit=5",
        undefined
      );

      const customRes = await getCharacters("test-token", 12);
      expect(customRes).toEqual(mockCharacters);
      expect(mockFetch).toHaveBeenNthCalledWith(
        2,
        "/api/invites/test-token/characters?limit=12",
        undefined
      );
    });

    it("forwards an optional AbortSignal to fetch", async () => {
      const mockCharacters = { characters: [] };
      const mockFetch = vi
        .fn()
        .mockResolvedValueOnce(
          new Response(JSON.stringify(mockCharacters), { status: 200 })
        );
      vi.stubGlobal("fetch", mockFetch);

      const controller = new AbortController();
      const res = await getCharacters("test-token", 25, controller.signal);

      expect(res).toEqual(mockCharacters);
      expect(mockFetch).toHaveBeenCalledWith(
        "/api/invites/test-token/characters?limit=25",
        { signal: controller.signal }
      );
    });
  });

  describe("upsertCharacter", () => {
    it("sends PUT /characters/mine with JSON body and returns the saved character", async () => {
      const payload = {
        customisations: { hair: "short", accessories: "glasses" }
      };

      const mockFetch = vi
        .fn()
        .mockResolvedValueOnce(
          new Response(JSON.stringify(payload), { status: 200 })
        );
      vi.stubGlobal("fetch", mockFetch);

      const response = await upsertCharacter("test-token", payload);
      expect(response).toEqual(payload);
      expect(mockFetch).toHaveBeenCalledWith(
        "/api/invites/test-token/characters/mine",
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        }
      );
    });
  });
});
