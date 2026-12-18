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
  const args = process.argv.slice(2);
  if (args.length > 1 || (args.length === 1 && args[0] !== "--check")) {
    throw new Error("Usage: migrate [--check]");
  }
  await runMigrations(pool, args[0] === "--check" ? "check" : "apply");
} catch (error) {
  console.error("Error during migration:", error);
  process.exitCode = 1;
} finally {
  await pool.end().catch(() => {});
}
