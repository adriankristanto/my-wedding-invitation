import type { Request, Response, NextFunction } from "express";

const errorHandler = (
  err: unknown,
  _req: Request,
  res: Response,
  next: NextFunction
) => {
  console.error("Error middleware called with error: ", err);
  // for example, if there is an error mid-way, e.g., while transfering data that was initially successful, the headers might have already been sent, so we cannot send a response again, and we need to call next(err) to let express handle it
  if (res.headersSent) {
    return next(err);
  }
  // handle express.json() error when the request body is invalid JSON, e.g., missing closing brace
  if (
    err instanceof SyntaxError &&
    "status" in err &&
    err.status === 400 &&
    "body" in err
  ) {
    return res.status(400).json({ error: "Invalid request body" });
  }
  res.status(500).json({ error: "Internal server error" });
};

export default errorHandler;
