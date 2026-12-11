import type { Pool } from "pg";
import express from "express";
import {
  upsertRsvpRequestSchema,
  type CharacterCustomisation,
  type GuestDto,
  type RsvpDto
} from "@my-wedding-invitation/shared";

const createInvitesRouter = (pool: Pool) => {
  const router = express.Router();

  // for privacy reasons, we don't want to cache the invite data, because if the user logs in on a shared computer, we don't want the next user to see the previous user's invite data
  router.use((req, res, next) => {
    res.setHeader("Cache-Control", "no-store");
    next();
  });

  router.get("/:token", async (req, res, next) => {
    try {
      const result = await pool.query<{
        name: string;
        seat_limit: number;
        is_attending: boolean | null;
        dietary_restrictions: string | null;
        rsvp_updated_at: Date | null;
        message: string | null;
        wish_updated_at: Date | null;
        customisations: CharacterCustomisation | null;
      }>(
        `
            select 
                name, seat_limit, is_attending, dietary_restrictions, wedding.rsvps.updated_at AS rsvp_updated_at, message, wedding.wishes.updated_at AS wish_updated_at, customisations
            from wedding.guests
            left join wedding.rsvps on wedding.guests.id = wedding.rsvps.guest_id
            left join wedding.wishes on wedding.guests.id = wedding.wishes.guest_id
            left join wedding.characters on wedding.guests.id = wedding.characters.guest_id
            where secret_token = $1;
            `,
        [req.params.token]
      );

      if (result.rowCount === 0 || !result.rows[0])
        return res.status(404).json({ error: "Guest not found" });

      const guest: GuestDto = {
        name: result.rows[0].name,
        seatLimit: result.rows[0].seat_limit,
        rsvp:
          // no need to check for dietary_restrictions because it can be null -- only need to check not null columns
          result.rows[0].is_attending !== null &&
          result.rows[0].rsvp_updated_at !== null
            ? {
                isAttending: result.rows[0].is_attending,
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
                customisations: {
                  hair: result.rows[0].customisations.hair,
                  face: result.rows[0].customisations.face,
                  clothesColour: result.rows[0].customisations.clothesColour,
                  skinColour: result.rows[0].customisations.skinColour,
                  accessories: result.rows[0].customisations.accessories
                }
              }
            : null
      };
      res.status(200).json(guest);
    } catch (error) {
      next(error);
    }
  });

  // put because this endpoint is idempotent, i.e., we won't create a new rsvp entry if the user submits the same rsvp multiple times, we will just update the existing entry
  router.put("/:token/rsvp", async (req, res, next) => {
    const { body } = req;
    try {
      const parsed = upsertRsvpRequestSchema.safeParse(body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Invalid RSVP data" });
      }
      const guestResult = await pool.query<{ id: string }>(
        `
            select id from wedding.guests where secret_token = $1;
            `,
        [req.params.token]
      );
      if (guestResult.rowCount === 0 || !guestResult.rows[0]) {
        return res.status(404).json({ error: "Guest not found" });
      }
      const { isAttending, dietaryRestrictions } = parsed.data;
      const rsvpResult = await pool.query<{
        is_attending: boolean;
        dietary_restrictions: string | null;
        updated_at: Date;
      }>(
        `
            insert into wedding.rsvps (guest_id, is_attending, dietary_restrictions)
            values ($1, $2, $3)
            on conflict (guest_id)
            do update
            set is_attending = excluded.is_attending, dietary_restrictions = excluded.dietary_restrictions, updated_at = now()
            returning is_attending, dietary_restrictions, updated_at;
            `,
        [guestResult.rows[0].id, isAttending, dietaryRestrictions]
      );
      if (rsvpResult.rowCount === 0 || !rsvpResult.rows[0]) {
        return res.status(500).json({ error: "Failed to upsert RSVP" });
      }
      const rsvpDto: RsvpDto = {
        isAttending: rsvpResult.rows[0].is_attending,
        dietaryRestrictions: rsvpResult.rows[0].dietary_restrictions,
        updatedAt: rsvpResult.rows[0].updated_at.toISOString()
      };
      res.status(200).json(rsvpDto);
    } catch (error) {
      next(error);
    }
  });

  return router;
};

export default createInvitesRouter;
