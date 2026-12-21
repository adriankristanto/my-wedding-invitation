import { DatabaseError, type Pool } from "pg";
import express from "express";
import {
  legacyRsvpRequestSchema,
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
      // Older tabs omit the field entirely. Validate their other fields with
      // the same schema, then derive the estimate from the database, never input.
      const parsed = upsertRsvpRequestSchema
        .or(legacyRsvpRequestSchema)
        .safeParse(body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Invalid RSVP data" });
      }
      const { isAttending, dietaryRestrictions } = parsed.data;
      const attendanceCount =
        "attendanceCount" in parsed.data ? parsed.data.attendanceCount : null;
      const legacy = attendanceCount === null;
      const result = await pool.query<{
        is_attending: boolean;
        attendance_count: number;
        attendance_inferred: boolean;
        dietary_restrictions: string | null;
        updated_at: Date;
      }>(
        `insert into wedding.rsvps as r
           (guest_id, is_attending, dietary_restrictions, attendance_limit,
            attendance_count, attendance_inferred)
         select id, $2, $3, seat_limit, case when $5 and $2 then seat_limit else coalesce($4,0) end,
                $5 and $2
         from wedding.guests where id = $1 and revoked_at is null
         on conflict (guest_id) do update set
           is_attending = excluded.is_attending,
           dietary_restrictions = excluded.dietary_restrictions,
           attendance_limit = excluded.attendance_limit,
           attendance_count = excluded.attendance_count,
           attendance_inferred = excluded.attendance_inferred,
           updated_at = now()
         -- A legacy tab cannot replace an explicitly confirmed headcount.
         where not $5 or r.attendance_inferred or (not r.is_attending and not $2)
         returning is_attending, attendance_count, attendance_inferred,
                   dietary_restrictions, updated_at`,
        [
          guest.id,
          isAttending,
          isAttending ? dietaryRestrictions : null,
          attendanceCount,
          legacy
        ]
      );

      const row = result.rows[0];
      if (!row) {
        return res
          .status(409)
          .json({ error: "Please refresh the invitation before submitting." });
      }
      const rsvpDto: RsvpDto = {
        isAttending: row.is_attending,
        attendanceCount: row.attendance_count,
        attendanceInferred: row.attendance_inferred,
        dietaryRestrictions: row.dietary_restrictions,
        updatedAt: row.updated_at.toISOString()
      };
      res.status(200).json(rsvpDto);
    } catch (error) {
      if (
        error instanceof DatabaseError &&
        (error.constraint === "rsvp_capacity" ||
          error.constraint === "rsvp_attendance_valid")
      ) {
        return res.status(409).json({
          error:
            "Attendance exceeds the current seat limit. Refresh the invitation."
        });
      }
      next(error);
    }
  });
  return router;
};

export default createRsvpRouter;
