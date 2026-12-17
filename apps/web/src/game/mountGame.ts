import type { GameInstance, GameMountConfig } from "./types";

/**
 * Temporary ADR 0003 mount stub for Slice 4.1.
 * Slice 4.2 replaces the body with the Phaser 2D world while preserving the exact same contract.
 */
export const mountGame = (
  container: HTMLElement,
  config: GameMountConfig
): GameInstance => {
  let isDestroyed = false;

  // creates data-* attributes
  container.dataset.gameMounted = "true";
  container.dataset.gamePov = config.pov;
  config.callbacks.onChapterChanged?.(1);

  return {
    pause() {},
    resume() {},
    setDirection() {},
    triggerInteract() {},
    setMuted() {},
    destroy() {
      if (isDestroyed) return;
      isDestroyed = true;
      delete container.dataset.gameMounted;
      delete container.dataset.gamePov;
    }
  };
};
