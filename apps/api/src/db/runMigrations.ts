import type { Pool, PoolClient } from "pg";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

const runMigrations = async (pool: Pool, mode: "apply" | "check" = "apply") => {
  // put this here since runMigrations might be run concurrently
  // so we want to make sure that the lock ID is the same regardless of the number of calls
  // giving this as an input will make it possible for two calls to have different lock IDs, which will defeat the purpose of the lock
  const MIGRATION_LOCK_ID = 424242; // arbitrary number, but should be unique to this application

  let client: PoolClient | undefined;

  try {
    client = await pool.connect();
    // acquire an advisory lock to prevent concurrent migrations
    await client.query("select pg_advisory_lock($1);", [MIGRATION_LOCK_ID]);

    // An upgrade check must fail closed if the migration history is missing.
    if (mode === "apply") {
      await client.query(
        `create table if not exists schema_migrations (
          filename text primary key,
          applied_at timestamp with time zone default now() not null
        );`
      );
    }

    const dirPath = join(import.meta.dirname, "..", "..", "migrations");

    const dirEntries = await readdir(dirPath, { withFileTypes: true });

    // we want the sql files to run in order, so sort them by filename
    const sqlFiles = dirEntries
      .filter(
        (entry) => entry.isFile() && entry.name.toLowerCase().endsWith(".sql")
      )
      .toSorted((file1, file2) => file1.name.localeCompare(file2.name, "en"));

    const result = await client.query<{ filename: string }>(
      "select filename from schema_migrations;"
    );

    // Check the whole history under the migration lock before applying any SQL.
    // An older API could otherwise serve data that newer migrations made private.
    const available = new Set(sqlFiles.map((file) => file.name));
    const unknown = result.rows.filter((row) => !available.has(row.filename));
    if (unknown.length > 0) {
      throw new Error(
        `Database has migrations missing from this build: ${unknown.map((row) => row.filename).join(", ")}. Deploy a compatible build.`
      );
    }
    if (mode === "check") return;
    const existingFilenames = new Set(result.rows.map((row) => row.filename));

    // forEach will not wait for the async function to complete, so we use a for...of loop instead
    for (const file of sqlFiles) {
      if (existingFilenames.has(file.name)) continue;

      const filePath = join(dirPath, file.name);
      const sql = await readFile(filePath, "utf-8");

      try {
        await client.query("begin;");
        await client.query(sql);
        await client.query(
          "insert into schema_migrations (filename) values ($1);",
          [file.name]
        );
        await client.query("commit;");
        console.log(`Applied migration: ${file.name}`);
      } catch (error) {
        // rollback in the inner try/catch
        // if rollback is executed in the outer try/catch, it is possible that the error is caused by readdir or readFile (before any transactions are started), which, in turn, will cause a different error because there is no transaction to rollback
        await client.query("rollback;").catch((rollbackError) => {
          console.error("Rollback failed: ", rollbackError);
        });
        throw error;
      }
    }
  } finally {
    client?.release(true);
  }
};

export default runMigrations;
