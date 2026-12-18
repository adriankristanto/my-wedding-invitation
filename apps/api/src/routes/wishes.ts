import {
  upsertWishRequestSchema,
  wishesQuerySchema,
  type PaginatedWishesResponse,
  type WishDto
} from "@my-wedding-invitation/shared";
import express from "express";
import type { Pool } from "pg";

const createWishesRouter = (pool: Pool) => {
  const router = express.Router({ mergeParams: true });

  router.get("/", async (req, res, next) => {
    const parsed = wishesQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      return res.status(400).json({ error: "Invalid query parameters" });
    }
    const { limit, offset } = parsed.data;
    try {
      const result = await pool.query<{
        name: string;
        message: string;
        updated_at: Date;
      }>(
        `
          select 
            wedding.guests.name, wedding.wishes.message, wedding.wishes.updated_at
          from wedding.guests
          inner join wedding.wishes 
          on wedding.guests.id = wedding.wishes.guest_id
          where wedding.guests.revoked_at is null and wedding.wishes.hidden_at is null
          order by wedding.wishes.updated_at desc, wedding.wishes.id desc
          limit $1 offset $2
        `,
        [limit, offset]
      );

      const totalCount = await pool.query<{
        total: number;
      }>(`
          select count(*)::int as total from wedding.wishes
          join wedding.guests on wedding.guests.id = wedding.wishes.guest_id
          where wedding.guests.revoked_at is null and wedding.wishes.hidden_at is null;
          `);

      // check if empty on the client side, and render a custom message
      const paginatedWishResponse: PaginatedWishesResponse = {
        wishes: result.rows.map((row) => {
          return {
            name: row.name,
            message: row.message,
            updatedAt: row.updated_at.toISOString()
          };
        }),
        total: totalCount.rows[0]?.total ?? 0,
        limit,
        offset
      };

      res.status(200).json(paginatedWishResponse);
    } catch (error) {
      next(error);
    }
  });

  router.put("/mine", async (req, res, next) => {
    const { body, guest } = req;

    if (!guest) {
      return res.status(500).json({
        error: "Something went wrong when getting the guest details."
      });
    }

    try {
      const parsed = upsertWishRequestSchema.safeParse(body);
      if (!parsed.success) {
        return res.status(400).json({
          error: "Invalid wish data"
        });
      }

      const { message } = parsed.data;
      const wishResult = await pool.query<{
        message: string;
        updated_at: Date;
      }>(
        `
        insert into wedding.wishes as current_wish (guest_id, message)
        values
          ($1, $2)
        on conflict (guest_id) do update 
        set 
          message = excluded.message,
          revision = current_wish.revision + case when current_wish.message = excluded.message then 0 else 1 end,
          read_at = case when current_wish.message = excluded.message then current_wish.read_at end,
          updated_at = case when current_wish.message = excluded.message then current_wish.updated_at else now() end
        returning message, updated_at;
        `,
        [guest.id, message]
      );
      if (wishResult.rowCount === 0 || !wishResult.rows[0]) {
        return res
          .status(500)
          .json({ error: "Failed to upsert wish message." });
      }

      const wishDto: WishDto = {
        message: wishResult.rows[0].message,
        updatedAt: wishResult.rows[0].updated_at.toISOString()
      };

      res.status(200).json(wishDto);
    } catch (error) {
      next(error);
    }
  });

  return router;
};

export default createWishesRouter;
