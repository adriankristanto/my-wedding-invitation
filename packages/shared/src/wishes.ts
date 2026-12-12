import * as z from "zod";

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

type WishDto = UpsertWishRequest & {
  updatedAt: string;
};

type PublicWishDto = { name: string } & WishDto;

export {
  upsertWishRequestSchema,
  type UpsertWishRequest,
  type WishDto,
  type PublicWishDto
};
