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
  | { status: "draft"; payload: T }
  | { status: "submitting"; payload: T }
  | { status: "error"; payload: T };

export type InviteOutletContext = {
  guest: GuestDto;
  token: string;
  paths: ReturnType<typeof createInvitePaths>;
  isIntroActive: boolean;
  setGameNoticeHost: (host: HTMLDivElement | null) => void;
  updateGuest: (updater: (prev: GuestDto) => GuestDto) => void;
  rsvpSubmission: SubmissionState<UpsertRsvpRequest>;
  submitRsvp: (payload: UpsertRsvpRequest) => Promise<boolean>;
  editRsvp: (payload: UpsertRsvpRequest) => void;
  wishSubmission: SubmissionState<UpsertWishRequest>;
  submitWish: (payload: UpsertWishRequest) => Promise<boolean>;
  editWish: (payload: UpsertWishRequest) => void;
  characterSubmission: SubmissionState<UpsertCharacterRequest>;
  submitCharacter: (payload: UpsertCharacterRequest) => Promise<boolean>;
  editCharacter: (payload: UpsertCharacterRequest) => void;
};

export const useInviteContext = () => useOutletContext<InviteOutletContext>();
