import type {
  GuestDto,
  UpsertRsvpRequest
} from "@my-wedding-invitation/shared";
import { useOutletContext } from "react-router";

export type RsvpSubmissionState =
  | { status: "idle" }
  | { status: "submitting"; payload: UpsertRsvpRequest }
  | { status: "error"; payload: UpsertRsvpRequest };

export type InviteOutletContext = {
  guest: GuestDto;
  token: string;
  updateGuest: (updater: (prev: GuestDto) => GuestDto) => void;
  rsvpSubmission: RsvpSubmissionState;
  submitRsvp: (payload: UpsertRsvpRequest) => Promise<boolean>;
  clearRsvpError: () => void;
};

export const useInviteContext = () => useOutletContext<InviteOutletContext>();
