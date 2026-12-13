import createPool from "./db/pool.js";
import createApp from "./app.js";

const connectionString = process.env.MAIN_DATABASE_URL;

const pool = createPool(connectionString, {
  connectionTimeoutMillis: 2_000,
  statement_timeout: 2_000,
  query_timeout: 3_000
});

const trustProxy = Number(process.env.TRUST_PROXY ?? 0);
if (!Number.isInteger(trustProxy) || trustProxy < 0) {
  throw new Error(
    `Invalid TRUST_PROXY value: ${process.env.TRUST_PROXY}. It must be a non-negative integer.`
  );
}

const app = createApp(pool, { trustProxy });

const PORT = process.env.PORT || 3000;
app.listen(PORT, (error) => {
  if (error) {
    console.error("Failed to start the API: ", error);
    process.exitCode = 1;
    return;
  }

  console.log(`Server is running on port ${PORT}`);
});
