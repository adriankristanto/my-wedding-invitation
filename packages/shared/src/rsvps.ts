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

export { upsertRsvpRequestSchema, type UpsertRsvpRequest, type RsvpDto };
