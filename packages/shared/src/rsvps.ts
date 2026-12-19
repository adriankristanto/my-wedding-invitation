import * as z from "zod";
import { measureGuestText, dietaryLimit } from "./guestText.js";

// validate untrusted rsvp request from the client
const upsertRsvpRequestSchema = z.object({
  isAttending: z.boolean(),
  dietaryRestrictions: z
    .string()
    .trim()
    .refine((value) => measureGuestText(value, dietaryLimit).valid, {
      message: `Dietary restrictions must fit within ${dietaryLimit.characters} characters and ${dietaryLimit.bytes} UTF-8 bytes.`
    })
    .nullish() // allows null and undefined, shorthand for .optional().nullable() -- nullable allows null, optional allows undefined
    .transform((value) => (value ? value : null))
});

// since dietaryRestrictions can be null, the type must accept an object with just { "isAttending": true }, with no dietaryRestrictions
// the api's behaviour is correct, i.e., it will accept a request with only isAttending
// infer = output, it forces the type to include the transform result (forcing dietaryRestrictions to be included)
// input: before transformation applied, so only isAttending is required
type UpsertRsvpRequest = z.input<typeof upsertRsvpRequestSchema>;

type RsvpDto = {
  isAttending: boolean;
  dietaryRestrictions: string | null;
  updatedAt: string; // to show on the client: rsvp - updated at ...
};

export { upsertRsvpRequestSchema, type UpsertRsvpRequest, type RsvpDto };
