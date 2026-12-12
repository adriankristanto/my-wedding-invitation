import { type RsvpDto } from "./rsvps.js";
import { type WishDto } from "./wishes.js";
import { type CharacterDto } from "./characters.js";

type GuestDto = {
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
