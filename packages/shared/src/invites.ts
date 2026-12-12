import * as z from "zod";

// validate untrusted rsvp request from the client
const upsertRsvpRequestSchema = z.object({
  isAttending: z.boolean(),
  dietaryRestrictions: z
    .string()
    .trim()
    .max(500, {
      message: "Dietary restrictions must be at most 500 characters long."
    })
    .nullish() // allows null and undefined, shorthand for .optional().nullable() -- nullable allows null, optional allows undefined
    .transform((value) => (value ? value : null))
});

type UpsertRsvpRequest = z.infer<typeof upsertRsvpRequestSchema>;

const upsertWishRequestSchema = z.object({
  message: z
    .string()
    .trim()
    .min(1, {
      message: "Wish message must be at least 1 character long."
    })
    .max(1000, {
      message: "Wish message must be at most 1000 characters long."
    })
});

type UpsertWishRequest = z.infer<typeof upsertWishRequestSchema>;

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

type RsvpDto = {
  isAttending: boolean;
  dietaryRestrictions: string | null;
  updatedAt: string; // to show on the client: rsvp - updated at ...
};

type WishDto = UpsertWishRequest & {
  updatedAt: string;
};

type PublicWishDto = { name: string } & WishDto;

type CharacterDto = UpsertCharacterRequest;

type PublicCharacterDto = { name: string } & CharacterDto;

type GuestDto = {
  name: string;
  seatLimit: number;
  rsvp: RsvpDto | null;
  wish: WishDto | null;
  character: CharacterDto | null;
};

export {
  upsertRsvpRequestSchema,
  type UpsertRsvpRequest,
  upsertWishRequestSchema,
  type UpsertWishRequest,
  upsertCharacterRequestSchema,
  type UpsertCharacterRequest,
  type RsvpDto,
  type WishDto,
  type PublicWishDto,
  type CharacterCustomisation,
  type CharacterDto,
  type PublicCharacterDto,
  type GuestDto
};
