import { type RsvpDto } from "./rsvps.js";
import { type WishDto } from "./wishes.js";
import { type CharacterDto } from "./characters.js";
import type { GuestLanguage } from "./languages.js";

type GuestDto = {
  defaultLanguage: GuestLanguage;
  name: string;
  seatLimit: number;
  rsvp: RsvpDto | null;
  wish: WishDto | null;
  character: CharacterDto | null;
};

type InvitesRequestParams = {
  token: string;
};

export { type GuestDto, type InvitesRequestParams };
