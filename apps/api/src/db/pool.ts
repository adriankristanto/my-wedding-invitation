import pg from "pg";

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error("DATABASE_URL environment variable is not set");
}

const pool = new pg.Pool({
  connectionString,
  connectionTimeoutMillis: 5000
});

pool.on("error", (err) => {
  console.error("Unexpected error on idle client", err);
});

export default pool;
