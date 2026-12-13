import type { Pool } from "pg";
import createPool from "../src/db/pool.js";

const testDbConnectionString = process.env.TEST_DATABASE_URL;
if (!testDbConnectionString) {
  throw new Error("TEST_DATABASE_URL environment variable is not set.");
}

const mainDbConnectionString = process.env.MAIN_DATABASE_URL;
if (mainDbConnectionString === testDbConnectionString) {
  throw new Error(
    "TEST_DATABASE_URL and MAIN_DATABASE_URL must be different to avoid accidental data loss."
  );
}

export const createTestPool = () =>
  createPool(testDbConnectionString, {
    connectionTimeoutMillis: 5_000,
    lock_timeout: 15_000,
    statement_timeout: 120_000,
    query_timeout: 125_000
  });

export const resetDb = async (pool: Pool) => {
  await pool.query(`truncate table wedding.guests restart identity cascade;`);
};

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
        insert into wedding.guests (name, seat_limit, secret_token)
        values ($1, $2, $3)
        returning id;
        `,
    [name, seatLimit, secretToken]
  );

  if (result.rowCount === 0 || !result.rows[0]) {
    throw new Error(`Failed to insert guest: ${name}`);
  }

  return result.rows[0].id;
};
