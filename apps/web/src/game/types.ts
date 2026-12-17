import type { PublicCharacterDto } from "@my-wedding-invitation/shared";

export type StoryPov = "adrian" | "josephine";

export type GameLoadError = "engine" | "assets" | "unsupported";

export type Direction = "up" | "down" | "left" | "right";

export type MoveVector = {
  x: number;
  y: number;
};

export type InteractionKind = "collectible" | "npc" | "video-call" | "proposal";

export type InteractionTarget = {
  id: string;
  kind: InteractionKind;
  label: string;
};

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
  triggerInteract(): void;
  setMuted(isMuted: boolean): void;
  destroy(): void;
};

/**
 * Game -> React coarse UI events (ADR 0003).
 * Fired only on meaningful state transitions (chapter change, prompt change, interaction).
 * Lets the game communicate with React, e.g., telling React when the chapter has changed.
 */
export type GameCallbacks = {
  onReady?: () => void;
  onLoadFailed?: (reason: GameLoadError) => void;
  onChapterChanged?: (chapter: number) => void;
  onLoreUnlocked?: (loreId: string) => void;
  onInteractionChanged?: (target: InteractionTarget | null) => void;
  onInteract?: (target: InteractionTarget) => void;
  onProposalReached?: () => void;
};

export type GameMountConfig = {
  pov: StoryPov;
  guestName: string; // phaser is just a local game engine, no reason for it to hold a secret token
  guestNpcs: readonly PublicCharacterDto[];
  isMuted: boolean;
  callbacks: GameCallbacks;
};
