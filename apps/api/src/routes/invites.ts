import type { Pool } from "pg";
import { hashToken } from "../invitationToken.js";
import express from "express";
import {
  type CharacterCustomisation,
  type GuestDto
} from "@my-wedding-invitation/shared";
import createRequireGuest from "../middlewares/requireGuest.js";
import createRsvpRouter from "./rsvps.js";
import createWishesRouter from "./wishes.js";
import createCharactersRouter from "./characters.js";
import noStoreCache from "../middlewares/noStoreCache.js";

const createInvitesRouter = (pool: Pool) => {
  const router = express.Router();

  const requireGuest = createRequireGuest(pool);

  // for privacy reasons, we don't want to cache the invite data, because if the user logs in on a shared computer, we don't want the next user to see the previous user's invite data
  router.use(noStoreCache);

  router.get("/:token", async (req, res, next) => {
    try {
      const result = await pool.query<{
        name: string;
        seat_limit: number;
        default_language: GuestDto["defaultLanguage"];
        is_attending: boolean | null;
        attendance_count: number | null;
        attendance_inferred: boolean | null;
        dietary_restrictions: string | null;
        rsvp_revision: number | null;
        rsvp_updated_at: Date | null;
        message: string | null;
        wish_updated_at: Date | null;
        customisations: CharacterCustomisation | null;
      }>(
        `
            select 
                name, seat_limit, default_language, is_attending, attendance_count, attendance_inferred, dietary_restrictions, wedding.rsvps.revision AS rsvp_revision, wedding.rsvps.updated_at AS rsvp_updated_at, message, wedding.wishes.updated_at AS wish_updated_at, customisations
            from wedding.guests
            left join wedding.rsvps on wedding.guests.id = wedding.rsvps.guest_id
            left join wedding.wishes on wedding.guests.id = wedding.wishes.guest_id
            left join wedding.characters on wedding.guests.id = wedding.characters.guest_id
            where wedding.guests.secret_token_hash = $1 and wedding.guests.revoked_at is null;
            `,
        [hashToken(req.params.token)]
      );

      if (result.rowCount === 0 || !result.rows[0])
        return res.status(404).json({ error: "Guest not found" });

      const guest: GuestDto = {
        name: result.rows[0].name,
        seatLimit: result.rows[0].seat_limit,
        defaultLanguage: result.rows[0].default_language,
        rsvp:
          // no need to check for dietary_restrictions because it can be null -- only need to check not null columns
          result.rows[0].is_attending !== null &&
          result.rows[0].rsvp_updated_at !== null
            ? {
                isAttending: result.rows[0].is_attending,
                revision: result.rows[0].rsvp_revision!,
                attendanceCount: result.rows[0].attendance_count!,
                attendanceInferred: result.rows[0].attendance_inferred!,
                dietaryRestrictions:
                  result.rows[0].dietary_restrictions ?? null,
                updatedAt: result.rows[0].rsvp_updated_at.toISOString()
              }
            : null,
        wish:
          result.rows[0].message !== null &&
          result.rows[0].wish_updated_at !== null
            ? {
                message: result.rows[0].message,
                updatedAt: result.rows[0].wish_updated_at.toISOString()
              }
            : null,
        character:
          result.rows[0].customisations !== null
            ? {
                customisations: result.rows[0].customisations
              }
            : null
      };
      res.status(200).json(guest);
    } catch (error) {
      next(error);
    }
  });

  router.use("/:token/rsvps", requireGuest, createRsvpRouter(pool));

  router.use("/:token/wishes", requireGuest, createWishesRouter(pool));

  router.use("/:token/characters", requireGuest, createCharactersRouter(pool));

  return router;
};

export default createInvitesRouter;
