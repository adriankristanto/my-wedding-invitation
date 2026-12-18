import type { Pool } from "pg";
import { csv, stageFile, type Guest } from "./csv.js";

export const rsvpStatuses = ["pending", "attending", "declined"] as const;
export type RsvpStatus = (typeof rsvpStatuses)[number];
export type RsvpRow = Guest & {
  status: RsvpStatus;
  dietary_restrictions: string | null;
};

// One snapshot per command. Start from invitations so a missing RSVP is
// distinguishable from an explicit decline.
export async function getRsvpReport(pool: Pool, status?: RsvpStatus) {
  const { rows } = await pool.query<RsvpRow>(`
    select g.reference, g.name, g.seat_limit,
           case when r.is_attending then 'attending'
                when r.is_attending is false then 'declined'
                else 'pending' end as status,
           case when r.is_attending then r.dietary_restrictions end as dietary_restrictions
    from wedding.guests g
    left join wedding.rsvps r on r.guest_id = g.id
    where g.revoked_at is null
    order by g.reference
  `);
  return status ? rows.filter((row) => row.status === status) : rows;
}

export function summarizeRsvps(rows: readonly RsvpRow[]) {
  const totals = {
    invitations: rows.length,
    attending: 0,
    declined: 0,
    pending: 0,
    reservedSeats: 0
  };
  for (const row of rows) {
    totals[row.status]++;
    if (row.status === "attending") totals.reservedSeats += row.seat_limit;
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
    "dietary_restrictions"
  ] satisfies (keyof RsvpRow)[];
  const file = await stageFile(output, csv([...rows], columns));
  try {
    await file.publish();
  } catch (error) {
    // Reports can be regenerated. No one-time links need recovery.
    await file.discard().catch(() => {});
    throw error;
  }
}
