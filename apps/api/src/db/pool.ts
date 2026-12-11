import pg from "pg";
import type { PoolConfig } from "pg";

const createPool = (config?: Omit<PoolConfig, "connectionString">) => {
  const connectionString = process.env.DATABASE_URL;

  if (!connectionString) {
    throw new Error("DATABASE_URL environment variable is not set");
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
