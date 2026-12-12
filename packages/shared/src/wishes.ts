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

const wishesQuerySchema = z.object({
  // since request query parameters are always strings, we need to coerce it to a number
  limit: z.coerce.number().int().min(1).max(25).default(10),
  offset: z.coerce.number().int().min(0).default(0)
});

type WishesQuery = z.infer<typeof wishesQuerySchema>;

type WishDto = UpsertWishRequest & {
  updatedAt: string;
};

type PublicWishDto = { name: string } & WishDto;

type PaginatedWishesResponse = {
  wishes: PublicWishDto[];
  total: number;
  limit: number;
  offset: number;
};

export {
  upsertWishRequestSchema,
  wishesQuerySchema,
  type UpsertWishRequest,
  type WishDto,
  type PublicWishDto,
  type WishesQuery,
  type PaginatedWishesResponse
};
