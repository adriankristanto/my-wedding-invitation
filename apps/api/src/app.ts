import type { Pool } from "pg";
import express from "express";
import createHealthRouter from "./routes/health.js";
import createInvitesRouter from "./routes/invites.js";
import errorHandler from "./middlewares/errorHandler.js";
import createRateLimiter from "./middlewares/rateLimiter.js";
import type { RateLimiterOptions } from "./middlewares/rateLimiter.js";

type AppConfig = {
  rateLimiterOptions?: RateLimiterOptions;
  // 0 for testing/development (directly facing the client), 1 for behind a proxy (like nginx), 2 for behind two proxies, etc.
  // no true or false since it is possible for someone to use fake IPs in the X-Forwarded-For header, so we need to specify how many proxies are in front of the app to trust the header
  trustProxy?: number;
};

const createApp = (pool: Pool, appConfig: AppConfig = {}) => {
  const app = express();

  const { rateLimiterOptions, trustProxy = 0 } = appConfig;

  app.use(express.json());

  app.set("trust proxy", trustProxy);

  // no rate limit on health check endpoint, because we want to be able to monitor the health of the app even if it is under heavy load
  app.use("/api/health", createHealthRouter(pool));

  const rateLimiter = createRateLimiter(rateLimiterOptions);

  app.use("/api/invites", rateLimiter, createInvitesRouter(pool));

  app.use(errorHandler);

  return app;
};

export default createApp;
