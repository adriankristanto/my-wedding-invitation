import { rateLimit, type Options } from "express-rate-limit";

export type RateLimiterOptions = Partial<Options>;

const createRateLimiter = (rateLimiterOptions: RateLimiterOptions = {}) => {
  const rateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    limit: 100, // Allow 100 requests per window per IP
    standardHeaders: "draft-8", // Return rate limit info in the `RateLimit` header
    legacyHeaders: false, // Disable the older `X-RateLimit-*` headers
    message: { error: "Too many requests, please try again later." },
    ...rateLimiterOptions
  });
  return rateLimiter;
};

export default createRateLimiter;
