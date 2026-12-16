import type { PoolClient } from "pg";
import createPool from "./pool.js";

const connectionString = process.env.MAIN_DATABASE_URL;

const SEED_LOCK_ID = 414141;
const pool = createPool(connectionString, {
  connectionTimeoutMillis: 2_000,
  query_timeout: 3_000,
  statement_timeout: 3_000
});

let client: PoolClient | undefined;

// on conflict -- added to make the seed script idempotent

try {
  client = await pool.connect();
  await client.query("select pg_advisory_lock($1);", [SEED_LOCK_ID]);
  // use transaction to avoid the database being partially seeded
  await client.query("begin;");
  // create dummy guests
  const result = await client.query<{ id: string; secret_token: string }>(
    `
    insert into wedding.guests (name, seat_limit, secret_token) 
    values 
        ('Alice & Bob', 2, 'alice-bob-secret-token-demo'),
        ('Charlie', 1, 'charlie-secret-token-demo'),
        ('David & Eve', 3, 'david-eve-secret-token-demo')
    on conflict (secret_token)
    do update set name = excluded.name, seat_limit = excluded.seat_limit
    returning id, secret_token;
    `
  );
  // sql return doesn't guarantee the order of the rows, so we need to map the secret_token to the id
  const guestTokenMap = new Map(
    result.rows.map((row) => [row.secret_token, row.id])
  );
  const alice = guestTokenMap.get("alice-bob-secret-token-demo");
  const charlie = guestTokenMap.get("charlie-secret-token-demo");
  const david = guestTokenMap.get("david-eve-secret-token-demo");
  if (!alice || !charlie || !david) {
    throw new Error(
      "Failed to seed guests. One or more guest IDs are missing after insertion."
    );
  }
  // create dummy rsvps
  await client.query(
    `
    insert into wedding.rsvps (guest_id, is_attending, dietary_restrictions)
    values
        ($1, true, 'No dietary restrictions'),
        ($2, false, null)
    on conflict (guest_id) do nothing;`,
    [alice, charlie]
  );
  // create dummy wishes
  await client.query(
    `
    insert into wedding.wishes (guest_id, message)
    values
        ($1, 'Hope to see you there!'),
        ($2, 'Wishing you both a lifetime of happiness.')
    on conflict (guest_id) do nothing;`,
    [alice, charlie]
  );
  // create dummy characters
  await client.query(
    `
    insert into wedding.characters (guest_id, customisations)
    values
        ($1, '{"skinTone": "peach", "hairStyle": "bob", "hairColor": "charcoal", "topColor": "gold", "bottomType": "skirt", "bottomColor": "ivory", "shoeColor": "teal", "accessories": "sc,gl"}'),
        ($2, '{"skinTone": "brown", "hairStyle": "curly", "hairColor": "brown", "topColor": "red", "bottomType": "trousers", "bottomColor": "charcoal", "shoeColor": "ivory", "accessories": "bd,ms"}')
    on conflict (guest_id) do nothing;`,
    [alice, charlie]
  );
  await client.query("commit;");
  console.log("Database seeding completed successfully.");
} catch (error) {
  // log the error first before rolling back, because if the rollback fails, we want to know the original error
  console.error("Database seeding failed: ", error);
  process.exitCode = 1;
  // log the rollback error if it fails, but don't throw it, because we want to exit with the original error
  await client?.query("rollback;").catch((rollbackError) => {
    console.error("Rollback failed: ", rollbackError);
  });
} finally {
  client?.release(true);
  await pool.end();
}
