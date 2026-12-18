import { seedDemoGuests } from "./seedDemoGuests.js";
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

try {
  client = await pool.connect();
  await client.query("select pg_advisory_lock($1);", [SEED_LOCK_ID]);
  // use transaction to avoid the database being partially seeded
  await client.query("begin;");
  const result = await seedDemoGuests(client);
  await client.query("commit;");
  if (result === "skipped") {
    console.warn(
      "Skipped demo seeding because a rotated legacy link may belong to a demo guest. Use a fresh development database for sample data."
    );
  } else {
    console.log("Database seeding completed successfully.");
  }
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
