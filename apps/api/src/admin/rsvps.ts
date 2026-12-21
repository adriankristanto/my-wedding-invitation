import type { Pool } from "pg";
import { AdminError, csv, stageFile, type Guest } from "./csv.js";

export const rsvpStatuses = ["pending", "attending", "declined"] as const;
export type RsvpStatus = (typeof rsvpStatuses)[number];
export type RsvpRow = Guest & {
  status: RsvpStatus;
  attendance_count: number | null;
  attendance_inferred: boolean | null;
  dietary_restrictions: string | null;
};

// One snapshot per command. Start from invitations so a missing RSVP is
// distinguishable from an explicit decline.
export async function getRsvpReport(
  pool: Pool,
  status?: RsvpStatus,
  inferred = false
) {
  const { rows } = await pool.query<RsvpRow>(`
    select g.reference, g.name, g.seat_limit, r.attendance_count, r.attendance_inferred,
           case when r.is_attending then 'attending'
                when r.is_attending is false then 'declined'
                else 'pending' end as status,
           case when r.is_attending then r.dietary_restrictions end as dietary_restrictions
    from wedding.guests g
    left join wedding.rsvps r on r.guest_id = g.id
    where g.revoked_at is null
    order by g.reference
  `);
  return rows.filter(
    (row) =>
      (!status || row.status === status) &&
      (!inferred || row.attendance_inferred)
  );
}

export function summarizeRsvps(rows: readonly RsvpRow[]) {
  const totals = {
    invitations: rows.length,
    attending: 0,
    declined: 0,
    pending: 0,
    reservedSeats: 0,
    confirmedGuests: 0,
    inferredGuests: 0,
    estimatedGuests: 0,
    inferredInvitations: 0
  };
  for (const row of rows) {
    totals[row.status]++;
    if (row.status !== "attending" || row.attendance_count === null) continue;
    totals.reservedSeats += row.seat_limit;
    totals.estimatedGuests += row.attendance_count;
    if (row.attendance_inferred) {
      totals.inferredInvitations++;
      totals.inferredGuests += row.attendance_count;
    } else totals.confirmedGuests += row.attendance_count;
  }
  return totals;
}

export async function exportRsvps(rows: readonly RsvpRow[], output: string) {
  // Keep this allowlist explicit even if we add internal report fields later.
  const columns = [
    "reference",
    "name",
    "seat_limit",
    "status",
    "attendance_count",
    "attendance_inferred",
    "dietary_restrictions"
  ] satisfies (keyof RsvpRow)[];
  const file = await stageFile(
    output,
    csv(
      rows.map((row) => ({
        ...row,
        attendance_inferred: row.attendance_inferred?.toString() ?? ""
      })),
      columns
    )
  );
  try {
    await file.publish();
  } catch (error) {
    // Reports can be regenerated. No one-time links need recovery.
    await file.discard().catch(() => {});
    throw error;
  }
}

// A single statement commits the response and its audit record together.
// Lock the active invitation first, so a simultaneous revocation or seat
// edit cannot invalidate the lookup between checking and writing.
export async function updateRsvp(pool: Pool, ref: string, count: number) {
  if (!Number.isInteger(count) || count < 0 || count > 20)
    throw new AdminError("Invalid attendance count");
  const result = await pool.query(
    `with target as (
       select id, seat_limit from wedding.guests
       where reference=$1 and revoked_at is null and seat_limit >= $2
       for no key update
     ), saved as (
       insert into wedding.rsvps as r(guest_id, is_attending, attendance_count, attendance_limit)
       select id, $2 > 0, $2, seat_limit from target
       on conflict (guest_id) do update set
         is_attending = excluded.is_attending,
         attendance_count = excluded.attendance_count,
         attendance_inferred = false,
         revision = r.revision + 1,
         dietary_restrictions = case when excluded.is_attending and r.is_attending then r.dietary_restrictions end,
         updated_at = now()
       returning guest_id, array_remove(array[
         case when old.is_attending is distinct from new.is_attending then 'is_attending' end,
         case when old.attendance_count is distinct from new.attendance_count then 'attendance_count' end,
         case when old.attendance_inferred is distinct from new.attendance_inferred then 'attendance_inferred' end,
         case when old.dietary_restrictions is distinct from new.dietary_restrictions then 'dietary_restrictions' end
       ], null) as changed_fields
     )
     insert into wedding.guest_audit(guest_id,action,changed_fields)
     select guest_id,'update-rsvp',changed_fields from saved`,
    [ref, count]
  );
  if (!result.rowCount)
    throw new AdminError(
      "Check the active invitation reference and seat limit"
    );
}
