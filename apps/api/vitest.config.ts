import { defineConfig } from "vitest/config";
import { join } from "node:path";
import { existsSync } from "node:fs";

// so that test files can load environment variables from .env file, if it exists
// by default, vitest only loads env variables that start with VITE_
const envPath = join(import.meta.dirname, "..", "..", ".env");
if (existsSync(envPath)) {
  process.loadEnvFile(envPath);
}

export default defineConfig({
  test: {
    environment: "node",
    // make sure that tests cannot run in parallel to avoid race conditions, e.g., since each test run will truncate the database, running two tests in parallel will cause one test to truncate the database while the other test is still running, which will cause the second test to fail
    fileParallelism: false
  }
});
