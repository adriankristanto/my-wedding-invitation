import type { Pool } from "pg";
import express from "express";
import {
  characterQuerySchema,
  upsertCharacterRequestSchema,
  type CharacterCustomisation,
  type CharacterDto,
  type CharactersResponse,
  type PublicCharacterDto
} from "@my-wedding-invitation/shared";

const createCharactersRouter = (pool: Pool) => {
  const router = express.Router({ mergeParams: true });

  router.get("/", async (req, res, next) => {
    const parsed = characterQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      return res.status(400).json({ error: "Invalid query parameters" });
    }
    const { guest } = req;
    const { limit } = parsed.data;
    if (!guest) {
      return res.status(500).json({
        error: "Something went wrong when getting the guest details."
      });
    }
    try {
      const result = await pool.query<PublicCharacterDto>(
        `
          select
            wedding.guests.name,
            wedding.characters.customisations,
            wedding.wishes.message as "wishMessage"
          from wedding.guests
          left join wedding.characters
            on wedding.guests.id = wedding.characters.guest_id
          left join wedding.wishes
            on wedding.guests.id = wedding.wishes.guest_id and wedding.wishes.hidden_at is null
          where wedding.guests.id != $1 and wedding.guests.revoked_at is null
            and (
              wedding.characters.guest_id is not null
              or wedding.wishes.guest_id is not null
            )
          order by random() limit $2;
        `,
        [guest.id, limit]
      );

      const charactersResponse: CharactersResponse = {
        characters: result.rows
      };

      res.status(200).json(charactersResponse);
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
      const parsed = upsertCharacterRequestSchema.safeParse(body);
      if (!parsed.success) {
        return res.status(400).json({
          error: "Invalid character data."
        });
      }

      const { customisations } = parsed.data;
      const characterResult = await pool.query<{
        customisations: CharacterCustomisation;
      }>(
        `
          insert into wedding.characters (guest_id, customisations)
          values ($1, $2)
          on conflict (guest_id) do update
          set customisations = excluded.customisations,
          updated_at = now()
          returning customisations;
        `,
        [guest.id, customisations]
      );
      if (characterResult.rowCount === 0 || !characterResult.rows[0]) {
        return res
          .status(500)
          .json({ error: "Failed to upsert character customisations." });
      }

      const characterDto: CharacterDto = {
        customisations: characterResult.rows[0].customisations
      };

      res.status(200).json(characterDto);
    } catch (error) {
      next(error);
    }
  });

  return router;
};

export default createCharactersRouter;
