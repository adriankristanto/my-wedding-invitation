import Phaser from "phaser";
import type { GameInstance, GameMountConfig, MoveVector } from "./types";
import { WORLD_SCENE_KEY, WorldScene } from "./WorldScene";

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
 * Returns a narrow command interface (`GameInstance`) so React never accesses
 * Phaser internals directly, and cleans up idempotently on `destroy()` for
 * React StrictMode compatibility.
 */
export const mountGame = (
  container: HTMLElement,
  config: GameMountConfig
): GameInstance => {
  let isDestroyed = false;

  container.dataset.gameMounted = "true";
  container.dataset.gamePov = config.pov;

  // Gracefully no-op the WebGL/Canvas boot in headless test DOMs (e.g. jsdom)
  if (!hasCanvasSupport()) {
    return {
      pause() {},
      resume() {},
      setMoveVector(_vector: MoveVector) {},
      triggerInteract() {},
      setMuted(_isMuted: boolean) {},
      destroy() {
        if (isDestroyed) return;
        isDestroyed = true;
        delete container.dataset.gameMounted;
        delete container.dataset.gamePov;
      }
    };
  }

  const worldScene = new WorldScene(config);

  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: container,
    backgroundColor: "#10111d",
    scale: {
      mode: Phaser.Scale.RESIZE,
      width: "100%",
      height: "100%"
    },
    physics: {
      default: "arcade",
      arcade: {
        gravity: { x: 0, y: 0 },
        debug: false
      }
    },
    scene: [worldScene]
  });

  const getScene = (): WorldScene | null => {
    if (isDestroyed) return null;
    const active = game.scene.getScene(WORLD_SCENE_KEY);
    return active instanceof WorldScene ? active : worldScene;
  };

  return {
    pause() {
      getScene()?.setPaused(true);
    },
    resume() {
      getScene()?.setPaused(false);
    },
    setMoveVector(vector: MoveVector) {
      getScene()?.setMoveVector(vector);
    },
    triggerInteract() {
      // Wired to nearby collectibles / NPCs / partner in Slice 4.3
    },
    setMuted(isMuted: boolean) {
      getScene()?.setMuted(isMuted);
    },
    destroy() {
      if (isDestroyed) return;
      isDestroyed = true;
      delete container.dataset.gameMounted;
      delete container.dataset.gamePov;
      game.destroy(true, false);
    }
  };
};
