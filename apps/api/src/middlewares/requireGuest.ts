import { hashToken } from "../invitationToken.js";
import type { Request, Response, NextFunction } from "express";
import type { Pool } from "pg";

const createRequireGuest =
  (pool: Pool) => async (req: Request, res: Response, next: NextFunction) => {
    const token = req.params.token;

    if (!token || typeof token !== "string") {
      return res
        .status(400)
        .json({ error: "Missing or malformed guest token." });
    }

    try {
      const result = await pool.query<{ id: string }>(
        `
                select id from wedding.guests where secret_token_hash = $1 and revoked_at is null;
            `,
        [hashToken(token)]
      );

      if (result.rowCount === 0 || !result.rows[0]) {
        // 404 instead of 401 since we aren't using auth header
        return res.status(404).json({ error: "Guest not found" });
      }

      req.guest = { id: result.rows[0].id };
      next();
    } catch (error) {
      next(error);
    }
  };

export default createRequireGuest;
