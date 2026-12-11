import type { Request, Response, NextFunction } from "express";

const errorHandler = (
  err: unknown,
  _req: Request,
  res: Response,
  next: NextFunction
) => {
  // for example, if there is an error mid-way, e.g., while transferring data that was initially successful, the headers might have already been sent, so we cannot send a response again, and we need to call next(err) to let express handle it
  // will automatically be logged by express
  if (res.headersSent) {
    return next(err);
  }
  // handle user errors: we don't want to log user errors
  if (err instanceof Error && "type" in err) {
    // see error message types here: https://github.com/expressjs/body-parser#errors
    if (err.type === "entity.too.large") {
      return res.status(413).json({ error: "Request body is too large" });
    }

    if (err.type === "entity.parse.failed") {
      return res.status(400).json({ error: "Invalid request body" });
    }
  }
  console.error("Unhandled API error: ", err);
  res.status(500).json({ error: "Internal server error" });
};

export default errorHandler;
