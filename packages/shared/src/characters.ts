import * as z from "zod";

// flexible definition of the character customisation object, allowing any string keys and values, but limiting the number of keys to 10 to avoid large objects being sent to the server, which could be a potential attack vector
// also limit the key and values length
const characterCustomisationSchema = z
  .record(
    z
      .string()
      .trim()
      .min(1, { message: "Character customisation keys must not be empty" })
      .max(25, {
        message:
          "Character customisation keys must be at most 25 characters long."
      }),
    z
      .string()
      .trim()
      .min(1, { message: "Character customisation values must not be empty" })
      .max(25, {
        message:
          "Character customisation values must be at most 25 characters long."
      })
  )
  .refine(
    (record) => {
      return Object.keys(record).length <= 10;
    },
    {
      message: "Maximum 10 keys allowed in the character customisation object."
    }
  );

type CharacterCustomisation = z.infer<typeof characterCustomisationSchema>;

const upsertCharacterRequestSchema = z.object({
  customisations: characterCustomisationSchema
});

type UpsertCharacterRequest = z.infer<typeof upsertCharacterRequestSchema>;

const characterQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(25).default(10)
});

type CharacterQuery = z.infer<typeof characterQuerySchema>;

type CharacterDto = UpsertCharacterRequest;

type PublicCharacterDto = {
  name: string;
  customisations: CharacterCustomisation | null;
  wishMessage: string | null;
};

type CharactersResponse = {
  characters: PublicCharacterDto[];
};

export {
  upsertCharacterRequestSchema,
  characterQuerySchema,
  type UpsertCharacterRequest,
  type CharacterCustomisation,
  type CharacterDto,
  type CharacterQuery,
  type PublicCharacterDto,
  type CharactersResponse
};
