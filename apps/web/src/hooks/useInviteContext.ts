import type { GuestDto } from "@my-wedding-invitation/shared";
import { useOutletContext } from "react-router";

export type InviteOutletContext = {
  guest: GuestDto;
  token: string;
  updateGuest: (updater: (prev: GuestDto) => GuestDto) => void;
};

export const useInviteContext = () => useOutletContext<InviteOutletContext>();
