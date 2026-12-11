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

type RsvpDto = {
  isAttending: boolean;
  dietaryRestrictions: string | null;
  updatedAt: string; // to show on the client: rsvp - updated at ...
};

type WishDto = {
  message: string;
  updatedAt: string;
};

type CharacterCustomisation = {
  hair: string;
  face: string;
  clothesColour: string;
  skinColour: string;
  accessories: string;
};

type CharacterDto = {
  customisations: CharacterCustomisation;
};

type GuestDto = {
  name: string;
  seatLimit: number;
  rsvp: RsvpDto | null;
  wish: WishDto | null;
  character: CharacterDto | null;
};

export {
  upsertRsvpRequestSchema,
  type UpsertRsvpRequest as UpsertRsvpRequestDto,
  type RsvpDto,
  type WishDto,
  type CharacterCustomisation,
  type CharacterDto,
  type GuestDto
};
