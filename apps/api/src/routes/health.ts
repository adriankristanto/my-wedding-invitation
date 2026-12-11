import type { Pool } from "pg";
import express from "express";
import { APP_NAME, type HealthResponse } from "@my-wedding-invitation/shared";

const createHealthRouter = (pool: Pool) => {
  const router = express.Router();

  router.get("/", async (_req, res) => {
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

  return router;
};

export default createHealthRouter;
