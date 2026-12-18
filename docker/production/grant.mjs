import { readFile } from "node:fs/promises";
import { env } from "node:process";
import { URL } from "node:url";
import { Client } from "pg";

// Reapply role grants after migrations, including on an existing database.
// A single query keeps both sets of grants in one implicit transaction.
const client = new Client({
  connectionString: env.MAIN_DATABASE_URL,
  connectionTimeoutMillis: 5000,
  statement_timeout: 15000
});
await client.connect();
try {
  const grants = await Promise.all(
    ["api-grants.sql", "grants.sql"].map((file) =>
      readFile(new URL(file, import.meta.url), "utf8")
    )
  );
  await client.query(grants.join("\n"));
} finally {
  await client.end();
}
