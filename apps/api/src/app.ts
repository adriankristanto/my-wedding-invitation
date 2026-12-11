import type { Pool } from "pg";
import express from "express";
import createHealthRouter from "./routes/health.js";
import createInvitesRouter from "./routes/invites.js";
import errorHandler from "./middlewares/errorHandler.js";

const createApp = (pool: Pool) => {
  const app = express();

  app.use(express.json());

  app.use("/api/health", createHealthRouter(pool));

  app.use("/api/invites", createInvitesRouter(pool));

  app.use(errorHandler);

  return app;
};

export default createApp;
