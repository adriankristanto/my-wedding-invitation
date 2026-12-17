import type {
  CharacterDto,
  CharactersResponse,
  GuestDto,
  PaginatedWishesResponse,
  RsvpDto,
  UpsertCharacterRequest,
  UpsertRsvpRequest,
  UpsertWishRequest,
  WishDto
} from "@my-wedding-invitation/shared";

export class ApiError extends Error {
  public readonly name: string;
  public readonly status: number;
  public readonly data?: unknown;

  constructor(message: string, status: number, data?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.data = data;
  }
}

const makeInviteRequestUrl = (token: string, endpoint?: string) => {
  const trimmed = token.trim();
  if (!trimmed || trimmed === "." || trimmed === "..") {
    throw new Error("Invalid token");
  }

  const baseUrl = `/api/invites/${encodeURIComponent(trimmed)}`;
  return endpoint ? `${baseUrl}/${endpoint}` : baseUrl;
};

const makeRequest = async <T>(
  url: string,
  options?: RequestInit
): Promise<T> => {
  const response = await fetch(url, options);
  const body: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    const message =
      // typeof null === "object" is true, so we need to check for null explicitly
      typeof body === "object" &&
      body !== null &&
      "error" in body &&
      typeof body.error === "string"
        ? body.error
        : `Request failed with status ${response.status}`;
    throw new ApiError(message, response.status, body);
  }

  if (body === null) {
    throw new ApiError("Invalid JSON response", response.status, body);
  }

  return body as T;
};

export const getInvite = async (token: string) => {
  const url = makeInviteRequestUrl(token);
  return await makeRequest<GuestDto>(url);
};

export const upsertRsvp = async (token: string, rsvp: UpsertRsvpRequest) => {
  const url = makeInviteRequestUrl(token, "rsvps/mine");
  return await makeRequest<RsvpDto>(url, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(rsvp)
  });
};

export const getWishes = async (
  token: string,
  limit: number = 5,
  offset: number = 0
) => {
  const url = makeInviteRequestUrl(token, "wishes");
  const searchParams = new URLSearchParams({
    limit: limit.toString(),
    offset: offset.toString()
  });
  const urlWithQueryParams = `${url}?${searchParams.toString()}`;
  return await makeRequest<PaginatedWishesResponse>(urlWithQueryParams);
};

export const upsertWish = async (token: string, wish: UpsertWishRequest) => {
  const url = makeInviteRequestUrl(token, "wishes/mine");
  return await makeRequest<WishDto>(url, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(wish)
  });
};

export const getCharacters = async (
  token: string,
  limit: number = 5,
  signal?: AbortSignal
) => {
  const url = makeInviteRequestUrl(token, "characters");
  const searchParams = new URLSearchParams({
    limit: limit.toString()
  });
  const urlWithQueryParams = `${url}?${searchParams.toString()}`;
  return await makeRequest<CharactersResponse>(
    urlWithQueryParams,
    signal ? { signal } : undefined
  );
};

export const upsertCharacter = async (
  token: string,
  character: UpsertCharacterRequest
) => {
  const url = makeInviteRequestUrl(token, "characters/mine");
  return await makeRequest<CharacterDto>(url, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(character)
  });
};
