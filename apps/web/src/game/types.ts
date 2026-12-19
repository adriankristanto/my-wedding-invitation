import type { GuideAction, GuideState } from "./guide";
import type { MapMemory, Memory, Note } from "./story";

export type StoryPov = "adrian" | "josephine";

export type GameLoadError = "engine" | "assets" | "unsupported";

export type Direction = "up" | "down" | "left" | "right";

export type MoveVector = {
  x: number;
  y: number;
};

export type InteractionTarget =
  | { kind: "collectible"; id: MapMemory }
  | { kind: "npc"; index: number }
  | { kind: "video-call"; onReceive: () => void }
  | { kind: "proposal" };

/**
 * React -> Game commands (ADR 0003).
 * React never reads per-frame positions or mutates engine internals directly.
 * For example, setMuted will be called when the guest toggles the mute button, and the game will handle the actual audio engine state internally.
 * Lets React communicate with the game by calling these methods, e.g., telling the game to mute.
 */
export type GameInstance = {
  pause(): void;
  resume(): void;
  setMoveVector(vector: MoveVector): void;
  guide(action: GuideAction): void;
  triggerInteract(): void;
  setMuted(isMuted: boolean): void;
  destroy(): void;
};

export type MapNotice =
  { status: "loading" } | { status: "failed"; retry: () => void };

/**
 * Game -> React coarse UI events (ADR 0003).
 * Fired only on meaningful state transitions (chapter change, prompt change, interaction).
 * Lets the game communicate with React, e.g., telling React when the chapter has changed.
 */
export type GameCallbacks = {
  onMapNotice?: (notice: MapNotice | null) => void;
  onGuide?: (state: GuideState) => void;
  onReady?: () => void;
  onLoadFailed?: (reason: GameLoadError) => void;
  onFootstep?: (chapter: number) => void;
  onChapterChanged?: (chapter: number) => void;
  onLoreUnlocked?: (
    ids: readonly Note[],
    origin: { x: number; y: number }
  ) => void;
  onInteractionChanged?: (target: InteractionTarget | null) => void;
  onInteract?: (target: InteractionTarget) => void;
};

export type GameMountConfig = {
  pov: StoryPov;
  guestNpcs: readonly string[]; // Avatar image URLs only. Names and wishes stay in React.
  watchDiscoveries: (
    update: (ids: readonly (Memory | Note)[]) => void
  ) => () => void;
  isMuted: boolean;
  callbacks: GameCallbacks;
};
