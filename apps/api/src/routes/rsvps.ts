import type { Pool } from "pg";
import express from "express";
import {
  upsertRsvpRequestSchema,
  type RsvpDto
} from "@my-wedding-invitation/shared";

const createRsvpRouter = (pool: Pool) => {
  // mergeParams: true allows this router to access the request params from the parent router
  const router = express.Router({ mergeParams: true });

  // put because this endpoint is idempotent, i.e., we won't create a new rsvp entry if the user submits the same rsvp multiple times, we will just update the existing entry
  router.put("/mine", async (req, res, next) => {
    const { body, guest } = req;

    if (!guest) {
      return res.status(500).json({
        error: "Something went wrong when getting the guest details."
      });
    }

    try {
      const parsed = upsertRsvpRequestSchema.safeParse(body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Invalid RSVP data" });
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
        [guest.id, isAttending, dietaryRestrictions]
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

export default createRsvpRouter;
