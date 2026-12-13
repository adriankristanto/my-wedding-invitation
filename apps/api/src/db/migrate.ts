import createPool from "./pool.js";
import runMigrations from "./runMigrations.js";

const connectionString = process.env.MAIN_DATABASE_URL;

const pool = createPool(connectionString, {
  max: 1,
  connectionTimeoutMillis: 5_000,
  lock_timeout: 15_000,
  statement_timeout: 120_000,
  query_timeout: 125_000
});

try {
  await runMigrations(pool);
} catch (error) {
  console.error("Error during migration:", error);
  process.exitCode = 1;
} finally {
  await pool.end().catch(() => {});
}
