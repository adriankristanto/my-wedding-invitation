import pg from "pg";

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error("DATABASE_URL environment variable is not set");
}

const pool = new pg.Pool({
  connectionString,
  connectionTimeoutMillis: 5000,
  statement_timeout: 5000, // tell pg to stop working on a query
  query_timeout: 5000 // tell node to stop waiting for a query
});

pool.on("error", (err) => {
  console.error("Unexpected error on idle client", err);
});

export default pool;
