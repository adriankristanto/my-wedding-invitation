import type Phaser from "phaser";
import type { getStoryTriggers } from "./story";
import { WORLD_HEIGHT } from "./worldConfig";

type Source = ReturnType<typeof getStoryTriggers>[number];

// One graphics layer, independent of map loading and the props' depth sorting.
export class StoryMarkers {
  private readonly layer: Phaser.GameObjects.Graphics;
  private readonly motion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  );
  private flash?: { source: Source; start: number };

  constructor(scene: Phaser.Scene) {
    this.layer = scene.add.graphics().setDepth(WORLD_HEIGHT + 1);
  }

  discover(source: Source, now: number) {
    this.flash = { source, start: now };
  }

  draw(pending: Source[], view: Phaser.Geom.Rectangle, now: number) {
    const layer = this.layer.clear();
    const reduced = this.motion.matches;
    for (const { x, y } of pending) {
      if (y < view.top || y > view.bottom + 90) continue;
      const phase = (now + y) / 500;
      const size = reduced ? 21 : 18 + 6 * Math.sin(phase);
      this.sparkle(x + 31, y - 39, size);
      this.sparkle(x + 56, y - 57, size * 0.52);
    }
    if (!this.flash) return;
    const {
      source: { x, y },
      start
    } = this.flash;
    const progress = (now - start) / 640;
    if (progress >= 1) {
      this.flash = undefined;
      return;
    }
    const alpha = reduced ? 1 : 1 - progress;
    const radius = reduced ? 68 : 48 + 42 * progress;
    layer.fillStyle(0xffcc54, 0.24 * alpha).fillCircle(x, y, radius);
    layer.lineStyle(7, 0xc47917, 0.8 * alpha).strokeCircle(x, y, radius);
    layer.lineStyle(4, 0xffef9f, alpha).strokeCircle(x, y, radius);
    this.sparkle(x + radius * 0.7, y - radius * 0.7, 26 * alpha);
  }

  private sparkle(x: number, y: number, size: number) {
    const layer = this.layer;
    for (const [radius, color] of [
      [size + 5, 0xb46916],
      [size, 0xffeb87],
      [size * 0.6, 0xfffdef]
    ] as const) {
      const core = radius * 0.3;
      layer.fillStyle(color);
      for (const direction of [-1, 1]) {
        layer.fillTriangle(x - core, y, x + core, y, x, y + radius * direction);
        layer.fillTriangle(x, y - core, x, y + core, x + radius * direction, y);
      }
    }
  }
}
