import { hashToken } from "../invitationToken.js";
import type { PoolClient } from "pg";
import createPool from "./pool.js";

if (
  process.env.NODE_ENV === "production" ||
  process.env.ALLOW_DEMO_SEED !== "true"
) {
  throw new Error(
    "Demo seeding requires ALLOW_DEMO_SEED=true outside production"
  );
}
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
  const result = await client.query<{ id: string; name: string }>(
    `
    insert into wedding.guests (reference,name,seat_limit,secret_token_hash)
    values ('G9001','Alice & Bob',2,$1), ('G9002','Charlie',1,$2), ('G9003','David & Eve',3,$3)
    on conflict (secret_token_hash) do update set name=excluded.name,seat_limit=excluded.seat_limit
    returning id,name`,
    [
      "alice-bob-secret-token-demo",
      "charlie-secret-token-demo",
      "david-eve-secret-token-demo"
    ].map(hashToken)
  );
  const ids = new Map(result.rows.map((row) => [row.name, row.id]));
  const alice = ids.get("Alice & Bob"),
    charlie = ids.get("Charlie"),
    david = ids.get("David & Eve");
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
