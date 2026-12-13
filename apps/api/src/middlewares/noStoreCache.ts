import type { Request, Response, NextFunction } from "express";

const noStoreCache = (_req: Request, res: Response, next: NextFunction) => {
  res.setHeader("Cache-Control", "no-store");
  next();
};

export default noStoreCache;
