import type {
  GameInstance,
  GameLoadError,
  GameMountConfig,
  MoveVector
} from "./types";

export const GAME_STARTUP_TIMEOUT_MS = 15_000;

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
 * and guards both the dynamic import and asset startup with a bounded timeout
 * so hanging requests can never leave guests stuck on the loading screen.
 */
export const mountGame = (
  container: HTMLElement,
  config: GameMountConfig
): GameInstance => {
  let isDestroyed = false;
  let outcome: "pending" | "ready" | "failed" = "pending";
  let hasEngineLoaded = false;
  let activeInstance: GameInstance | null = null;
  let pendingPaused = false;
  let pendingMuted = config.isMuted;
  let pendingMoveVector: MoveVector = { x: 0, y: 0 };
  let startupTimeoutId: number | null = null;

  const clearStartupTimeout = () => {
    if (startupTimeoutId !== null) {
      window.clearTimeout(startupTimeoutId);
      startupTimeoutId = null;
    }
  };

  const hasFailed = () => outcome === "failed";

  const settleReady = () => {
    if (isDestroyed || outcome !== "pending") return;
    outcome = "ready";
    clearStartupTimeout();
    config.callbacks.onReady?.();
  };

  const settleFailed = (reason: GameLoadError) => {
    if (isDestroyed || outcome !== "pending") return;
    outcome = "failed";
    clearStartupTimeout();
    activeInstance?.destroy();
    activeInstance = null;
    config.callbacks.onLoadFailed?.(reason);
  };

  container.dataset.gameMounted = "true";
  container.dataset.gamePov = config.pov;

  if (hasCanvasSupport()) {
    startupTimeoutId = window.setTimeout(() => {
      settleFailed(hasEngineLoaded ? "assets" : "engine");
    }, GAME_STARTUP_TIMEOUT_MS);

    void import("./bootPhaserGame")
      .then(({ bootPhaserGame }) => {
        if (isDestroyed || outcome !== "pending") return;
        hasEngineLoaded = true;

        const instance = bootPhaserGame(container, {
          ...config,
          isMuted: pendingMuted,
          callbacks: {
            ...config.callbacks,
            onReady: settleReady,
            onLoadFailed: settleFailed
          }
        });

        if (isDestroyed || hasFailed()) {
          instance.destroy();
          return;
        }
        activeInstance = instance;

        if (pendingPaused) {
          instance.pause();
        }
        if (pendingMoveVector.x !== 0 || pendingMoveVector.y !== 0) {
          instance.setMoveVector(pendingMoveVector);
        }
      })
      .catch(() => {
        settleFailed("engine");
      });
  } else {
    void Promise.resolve().then(() => {
      settleFailed("unsupported");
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
      clearStartupTimeout();
      activeInstance?.destroy();
      activeInstance = null;
      delete container.dataset.gameMounted;
      delete container.dataset.gamePov;
    }
  };
};
