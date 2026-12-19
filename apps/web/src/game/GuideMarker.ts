import type Phaser from "phaser";
import { WORLD_HEIGHT } from "./worldConfig";

// World-space cues follow the camera without React position updates.
export class GuideMarker {
  private hit?: {
    x: number;
    y: number;
    r: number;
    cx: number;
    cy: number;
    zoom: number;
  };
  private readonly layer: Phaser.GameObjects.Graphics;
  private readonly motion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  );
  constructor(scene: Phaser.Scene) {
    this.layer = scene.add.graphics().setDepth(WORLD_HEIGHT + 2);
  }

  clear() {
    this.layer.clear();
    this.hit = undefined;
  }

  centerAt(point: { x: number; y: number }) {
    if (!this.hit) return;
    const { x, y, r, cx, cy, zoom } = this.hit;
    const onHand =
      Math.abs(point.x - cx - 6 / zoom) <= 24 / zoom &&
      Math.abs(point.y - cy - 16 / zoom) <= 24 / zoom;
    if (onHand || Math.hypot(point.x - x, point.y - y) <= r + 4 / zoom)
      return { x, y };
  }

  tap(
    x: number,
    y: number,
    radius: number,
    zoom: number,
    now: number,
    compact = false
  ) {
    const g = this.layer;
    const pulse = this.motion.matches ? 0 : (1 + Math.cos(now / 210)) / 2;
    const r = radius + (4 * pulse) / zoom;
    g.lineStyle(6 / zoom, 0xffffff).strokeCircle(x, y, r);
    g.lineStyle(3 / zoom, 0xb72c41).strokeCircle(x, y, r);
    // Rounded fingertip and folded fingers, sized in CSS pixels.
    const cx = x + (compact ? r + 12 / zoom : r * 0.55),
      cy = y + (compact ? -12 / zoom : r * 0.65) + (6 * pulse) / zoom;
    this.hit = { x, y, r, cx, cy, zoom };
    for (const [width, color] of [
      [11, 0x332b38],
      [7, 0xffffff]
    ] as const) {
      g.fillStyle(color);
      for (const [dx, dy, h] of [
        [0, 0, 23],
        [7, 10, 16],
        [14, 12, 14],
        [21, 15, 8]
      ] as const) {
        const left = cx + dx / zoom,
          top = cy + dy / zoom;
        g.fillRoundedRect(
          left - width / 2 / zoom,
          top - width / 2 / zoom,
          width / zoom,
          (h + width) / zoom,
          width / 2 / zoom
        );
      }
      g.fillRoundedRect(
        cx - width / 2 / zoom,
        cy + (19 - width / 2) / zoom,
        (21 + width) / zoom,
        (13 + width) / zoom,
        9 / zoom
      );
      g.lineStyle(width / zoom, color).lineBetween(
        cx - 10 / zoom,
        cy + 17 / zoom,
        cx + 2 / zoom,
        cy + 30 / zoom
      );
      g.fillCircle(cx - 10 / zoom, cy + 17 / zoom, width / 2 / zoom);
    }
  }
}
