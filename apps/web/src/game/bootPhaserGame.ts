import Phaser from "phaser";
import type { GameInstance, GameMountConfig, MoveVector } from "./types";
import { WORLD_SCENE_KEY, WorldScene } from "./WorldScene";

const ASSET_LOAD_TIMEOUT_MS = 15_000;

export const bootPhaserGame = (
  container: HTMLElement,
  config: GameMountConfig
): GameInstance => {
  let isDestroyed = false;
  const worldScene = new WorldScene(config);

  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: container,
    // InviteLayout owns the shared music and effects context.
    audio: { noAudio: true },
    backgroundColor: "#10111d",
    loader: {
      timeout: ASSET_LOAD_TIMEOUT_MS
    },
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
    guide(action) {
      getScene()?.guideAction(action);
    },
    triggerInteract() {
      getScene()?.triggerInteract();
    },
    setMuted(isMuted: boolean) {
      getScene()?.setMuted(isMuted);
    },
    destroy() {
      if (isDestroyed) return;
      isDestroyed = true;
      game.destroy(true, false);
    }
  };
};
