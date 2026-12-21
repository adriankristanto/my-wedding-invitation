import * as z from "zod";
import { measureGuestText, dietaryLimit } from "./guestText.js";

// Tabs opened before attendance counts were introduced send this exact shape.
export const legacyRsvpRequestSchema = z.strictObject({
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

const upsertRsvpRequestSchema = legacyRsvpRequestSchema
  .extend({
    attendanceCount: z.int().min(0).max(20),
    expectedRevision: z.int().min(0).max(2147483647)
  })
  .refine(
    ({ isAttending, attendanceCount }) =>
      isAttending ? attendanceCount > 0 : attendanceCount === 0,
    {
      path: ["attendanceCount"],
      message: "Attendance count must match the response."
    }
  );

type UpsertRsvpRequest = z.input<typeof upsertRsvpRequestSchema>;

type RsvpDto = {
  revision: number;
  isAttending: boolean;
  attendanceCount: number;
  attendanceInferred: boolean;
  dietaryRestrictions: string | null;
  updatedAt: string;
};

export { upsertRsvpRequestSchema, type UpsertRsvpRequest, type RsvpDto };
