import pg from "pg";
import type { PoolConfig } from "pg";

const createPool = (
  connectionString: string | undefined,
  config: Omit<PoolConfig, "connectionString"> = {}
) => {
  if (!connectionString) {
    throw new Error("Database connection string is not set");
  }

  const pool = new pg.Pool({
    ...config,
    connectionString
  });

  pool.on("error", (err) => {
    console.error("Unexpected error on idle client", err);
  });

  return pool;
};

export default createPool;
