import { APP_NAME } from "@my-wedding-invitation/shared";
import express from "express";
import type { HealthResponse } from "@my-wedding-invitation/shared";
import pool from "./db/pool.js";

const app = express();

app.get("/api/health", async (_req, res) => {
  try {
    await pool.query("select 1;");
    const healthResponse: HealthResponse = {
      status: "ok",
      db: "connected",
      appName: APP_NAME
    };
    res.status(200).json(healthResponse);
  } catch (error) {
    const healthResponse: HealthResponse = {
      status: "error",
      db: "disconnected",
      appName: APP_NAME
    };
    res.status(503).json(healthResponse);
    console.error("Database health check failed: ", error);
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, (error) => {
  if (error) {
    console.error("Failed to start the API: ", error);
    process.exitCode = 1;
    return;
  }

  console.log(`Server is running on port ${PORT}`);
});
