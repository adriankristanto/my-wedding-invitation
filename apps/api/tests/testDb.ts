import { hashToken } from "../src/invitationToken.js";
import type { Pool } from "pg";
import createPool from "../src/db/pool.js";
import type { CharacterCustomisation } from "@my-wedding-invitation/shared";

const testDbConnectionString = process.env.TEST_DATABASE_URL;
if (!testDbConnectionString) {
  throw new Error("TEST_DATABASE_URL environment variable is not set.");
}

const testDbName = new URL(testDbConnectionString).pathname.slice(1);
if (!(testDbName === "test" || testDbName.endsWith("_test"))) {
  throw new Error(
    `Refusing to run tests against non-test database "${testDbName}". Test database name must be "test" or end with "_test".`
  );
}

export const createTestPool = () =>
  createPool(testDbConnectionString, {
    connectionTimeoutMillis: 5_000,
    lock_timeout: 15_000,
    statement_timeout: 120_000,
    query_timeout: 125_000
  });

export const assertSafeToRunTests = async (pool: Pool) => {
  const { rows } = await pool.query<{
    session_user: string;
    current_database: string;
  }>("select session_user, current_database();");
  const info = rows[0];
  if (!info) {
    throw new Error("Failed to get database info");
  }

  const { session_user, current_database } = info;
  if (
    session_user !== process.env.POSTGRES_TEST_USER ||
    current_database !== process.env.POSTGRES_TEST_DB
  ) {
    throw new Error(
      `Refusing to run tests against non-test database "${current_database}" with user "${session_user}".`
    );
  }
};

export const resetDb = async (pool: Pool) => {
  await pool.query(`truncate table wedding.guests restart identity cascade;`);
};

let nextReference = 1;
export const insertGuest = async (
  pool: Pool,
  guest: {
    name: string;
    seatLimit: number;
    secretToken: string;
  }
) => {
  const { name, seatLimit, secretToken } = guest;
  const result = await pool.query<{ id: string }>(
    `
        insert into wedding.guests (name, seat_limit, secret_token_hash, reference)
        values ($1, $2, $3, $4)
        returning id;
        `,
    [name, seatLimit, hashToken(secretToken), "G800" + nextReference++]
  );

  if (result.rowCount === 0 || !result.rows[0]) {
    throw new Error(`Failed to insert guest: ${name}`);
  }

  return result.rows[0].id;
};

export const insertRsvp = async (
  pool: Pool,
  rsvp: {
    guestId: string;
    isAttending: boolean;
    attendanceCount?: number;
    attendanceInferred?: boolean;
    dietaryRestrictions: string | null;
  }
) => {
  const { guestId, isAttending, dietaryRestrictions } = rsvp;

  await pool.query(
    `
        insert into wedding.rsvps (guest_id, is_attending, dietary_restrictions, attendance_limit, attendance_count, attendance_inferred)
        select id, $2, $3, seat_limit, coalesce($4, case when $2 then seat_limit else 0 end), $5
        from wedding.guests where id = $1
        `,
    [
      guestId,
      isAttending,
      dietaryRestrictions,
      rsvp.attendanceCount,
      rsvp.attendanceInferred ?? false
    ]
  );
};

export const insertWish = async (
  pool: Pool,
  wish: { guestId: string; message: string }
) => {
  const { guestId, message } = wish;

  await pool.query(
    `
          insert into wedding.wishes (guest_id, message, updated_at)
          values ($1, $2, now())
          `,
    [guestId, message]
  );
};

export const insertCharacter = async (
  pool: Pool,
  character: { guestId: string; customisations: CharacterCustomisation }
) => {
  const { guestId, customisations } = character;

  await pool.query(
    `
            insert into wedding.characters (guest_id, customisations, updated_at)
            values ($1, $2, now())
            `,
    [guestId, customisations]
  );
};
