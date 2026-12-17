import type { GameInstance, GameMountConfig, MoveVector } from "./types";

const hasCanvasSupport = (): boolean => {
  try {
    const probe = document.createElement("canvas");
    return probe.getContext("2d") !== null;
  } catch {
    return false;
  }
};

/**
 * Mounts the playable 2D Phaser world inside `container` (ADR 0003).
 *
 * Dynamically imports the Phaser runtime only after confirming Canvas support
 * so:
 *  1. Headless DOM environments (e.g. jsdom tests) never execute Phaser's
 *     top-level canvas feature detection.
 *  2. The POV selection screen does not download Phaser until the guest starts
 *     the story.
 */
export const mountGame = (
  container: HTMLElement,
  config: GameMountConfig
): GameInstance => {
  let isDestroyed = false;
  let activeInstance: GameInstance | null = null;
  let pendingPaused = false;
  let pendingMuted = config.isMuted;
  let pendingMoveVector: MoveVector = { x: 0, y: 0 };

  container.dataset.gameMounted = "true";
  container.dataset.gamePov = config.pov;

  if (hasCanvasSupport()) {
    void import("./bootPhaserGame")
      .then(({ bootPhaserGame }) => {
        if (isDestroyed) return;

        const instance = bootPhaserGame(container, {
          ...config,
          isMuted: pendingMuted
        });
        activeInstance = instance;

        if (pendingPaused) {
          instance.pause();
        }
        if (pendingMoveVector.x !== 0 || pendingMoveVector.y !== 0) {
          instance.setMoveVector(pendingMoveVector);
        }
      })
      .catch(() => {
        if (!isDestroyed) {
          config.callbacks.onLoadFailed?.("engine");
        }
      });
  } else {
    void Promise.resolve().then(() => {
      if (!isDestroyed) {
        config.callbacks.onLoadFailed?.("unsupported");
      }
    });
  }

  return {
    pause() {
      pendingPaused = true;
      activeInstance?.pause();
    },
    resume() {
      pendingPaused = false;
      activeInstance?.resume();
    },
    setMoveVector(vector: MoveVector) {
      pendingMoveVector = vector;
      activeInstance?.setMoveVector(vector);
    },
    triggerInteract() {
      activeInstance?.triggerInteract();
    },
    setMuted(isMuted: boolean) {
      pendingMuted = isMuted;
      activeInstance?.setMuted(isMuted);
    },
    destroy() {
      if (isDestroyed) return;
      isDestroyed = true;
      activeInstance?.destroy();
      activeInstance = null;
      delete container.dataset.gameMounted;
      delete container.dataset.gamePov;
    }
  };
};
