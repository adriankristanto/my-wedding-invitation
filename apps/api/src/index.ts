import createPool from "./db/pool.js";
import createApp from "./app.js";

const pool = createPool({
  connectionTimeoutMillis: 2_000,
  statement_timeout: 2_000,
  query_timeout: 3_000
});

const app = createApp(pool);

const PORT = process.env.PORT || 3000;
app.listen(PORT, (error) => {
  if (error) {
    console.error("Failed to start the API: ", error);
    process.exitCode = 1;
    return;
  }

  console.log(`Server is running on port ${PORT}`);
});
