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
      // Unversioned pre-release clients can only create a first reply.
      // Separate creation from updates so even two simultaneous first
      // submissions cannot replace one another.
      const expected =
        "expectedRevision" in parsed.data ? parsed.data.expectedRevision : 0;
      const values = [
        guest.id,
        isAttending,
        isAttending ? dietaryRestrictions : null,
        attendanceCount
      ];
      const returning = `returning is_attending, attendance_count, attendance_inferred,
                                   dietary_restrictions, updated_at, revision`;
      const result = await pool.query<{
        is_attending: boolean;
        attendance_count: number;
        attendance_inferred: boolean;
        dietary_restrictions: string | null;
        updated_at: Date;
        revision: number;
      }>(
        expected === 0
          ? `insert into wedding.rsvps
               (guest_id, is_attending, dietary_restrictions, attendance_limit,
                attendance_count, attendance_inferred)
             select id, $2, $3, seat_limit,
                    case when $2 then coalesce($4::integer, seat_limit) else 0 end,
                    $2 and $4::integer is null
             from wedding.guests where id = $1 and revoked_at is null
             on conflict (guest_id) do nothing
             ${returning}`
          : `update wedding.rsvps set
               is_attending = $2, dietary_restrictions = $3, attendance_count = $4,
               attendance_inferred = false, revision = revision + 1, updated_at = now()
             where guest_id = $1 and revision = $5
               and exists (select 1 from wedding.guests where id = $1 and revoked_at is null)
             ${returning}`,
        expected === 0 ? values : [...values, expected]
      );

      const row = result.rows[0];
      if (!row) {
        return res
          .status(409)
          .json({ error: "Please refresh the invitation before submitting." });
      }
      const rsvpDto: RsvpDto = {
        revision: row.revision,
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
