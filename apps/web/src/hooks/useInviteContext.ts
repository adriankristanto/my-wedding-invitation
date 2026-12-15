import type {
  GuestDto,
  UpsertRsvpRequest
} from "@my-wedding-invitation/shared";
import { useOutletContext } from "react-router";

export type InviteOutletContext = {
  guest: GuestDto;
  token: string;
  updateGuest: (updater: (prev: GuestDto) => GuestDto) => void;
  pendingRsvp: UpsertRsvpRequest | null;
  submitRsvp: (payload: UpsertRsvpRequest) => Promise<void>;
};

export const useInviteContext = () => useOutletContext<InviteOutletContext>();
