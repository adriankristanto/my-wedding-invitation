import type {
  GuestDto,
  UpsertCharacterRequest,
  UpsertRsvpRequest,
  UpsertWishRequest
} from "@my-wedding-invitation/shared";
import type { createInvitePaths } from "../invitePaths";
import { useOutletContext } from "react-router";

export type SubmissionState<T> =
  | { status: "idle" }
  | { status: "submitting"; payload: T }
  | { status: "error"; payload: T };

export type InviteOutletContext = {
  guest: GuestDto;
  token: string;
  paths: ReturnType<typeof createInvitePaths>;
  isIntroActive: boolean;
  updateGuest: (updater: (prev: GuestDto) => GuestDto) => void;
  rsvpSubmission: SubmissionState<UpsertRsvpRequest>;
  submitRsvp: (payload: UpsertRsvpRequest) => Promise<boolean>;
  clearRsvpError: () => void;
  wishSubmission: SubmissionState<UpsertWishRequest>;
  submitWish: (payload: UpsertWishRequest) => Promise<boolean>;
  clearWishError: () => void;
  characterSubmission: SubmissionState<UpsertCharacterRequest>;
  submitCharacter: (payload: UpsertCharacterRequest) => Promise<boolean>;
  clearCharacterError: () => void;
};

export const useInviteContext = () => useOutletContext<InviteOutletContext>();
