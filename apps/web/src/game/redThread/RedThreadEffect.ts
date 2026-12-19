import type Phaser from "phaser";
import { partner } from "../story";
import { WORLD_HEIGHT, type ZoneId } from "../worldConfig";
import { Heartbeat, meetingFrame, echoDelay, trailLength } from "./heartbeat";
import {
  destination,
  directionCue,
  meetingPath,
  pointAt,
  type Point,
  type ThreadPath
} from "./threadPath";

const floorDepth = 1;
const red = 0xd93448;

export class RedThreadEffect {
  private readonly graphics: Phaser.GameObjects.Graphics;
  private readonly heartbeat = new Heartbeat();
  private readonly reduced = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  );
  private finale:
    | undefined
    | {
        elapsed: number;
        path: ReturnType<typeof meetingPath>;
      };
  private readonly scene: Phaser.Scene;
  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    // Above the floor (0), behind the shoe-sorted characters and props.
    this.graphics = scene.add.graphics().setDepth(floorDepth);
  }

  prompt() {
    if (!this.finale) this.heartbeat.reset();
  }

  update(
    delta: number,
    origin: Point,
    chapter: ZoneId,
    meeting: boolean,
    guiding = false
  ) {
    this.graphics.clear();
    if (meeting) {
      // Pass behind the portrait when approaching from above the partner.
      const depth = partner.y + (origin.y < destination.y ? -0.5 : 0.5);
      if (this.graphics.depth !== depth) this.graphics.setDepth(depth);
      this.finish(delta, origin);
      return;
    }
    if (this.finale) {
      this.finale = undefined;
      this.heartbeat.reset();
    }
    // The stationary arrow is a UI cue. Keep it above the restaurant counter
    // and restore floor depth if the guest turns Reduce Motion off mid-game.
    const depth = this.reduced.matches ? WORLD_HEIGHT + 1 : floorDepth;
    if (this.graphics.depth !== depth) this.graphics.setDepth(depth);
    const camera = this.scene.cameras.main;
    // Leave room for the chapter label above the two loops.
    const viewTop = camera.worldView.top + 48 / camera.zoom;
    const beats = this.heartbeat.advance(
      delta,
      chapter,
      origin,
      this.reduced.matches ? undefined : viewTop
    );
    if (this.reduced.matches) {
      const latest = beats.at(-1);
      if (!guiding && (!latest || latest.age > 1400)) return;
      // A short stationary cue, without a moving trail or a flash.
      const alpha = guiding ? 1 : Math.sin((Math.PI * latest!.age) / 1400);
      const triangle = directionCue(origin, chapter);
      this.graphics
        .lineStyle(4, 0xffffff, 0.85 * alpha)
        .strokeTriangle(...triangle)
        .fillStyle(red, 0.92 * alpha)
        .fillTriangle(...triangle);
      return;
    }
    for (const { path, age } of beats) {
      // Both strokes follow the same snapshot.
      this.pulse(path, age, 1);
      this.pulse(path, age - echoDelay, 0.65);
    }
  }

  private pulse(path: ThreadPath, distance: number, strength: number) {
    if (distance < 0 || distance >= path.length + trailLength) return;
    const head = pointAt(path, distance);
    const view = this.scene.cameras.main.worldView;
    if (head.y + trailLength < view.top || head.y - trailLength > view.bottom)
      return;
    const end = Math.min(distance, path.length);
    const from = Math.max(0, distance - trailLength);
    const fade = Math.min(
      1,
      (path.length + trailLength - distance) / trailLength
    );
    this.stroke(path, from, end, strength * fade, false);
  }

  // Feather the leading edge along the strand. A narrow warm highlight
  // follows the curve instead of placing a circular marker at the tip.
  private stroke(
    path: ThreadPath,
    from: number,
    end: number,
    opacity: number,
    final: boolean
  ) {
    // Keep the drawn part of the meeting strand fixed as its tip advances.
    const steps = Math.ceil((end - from) / (final ? 5 : 7));
    if (!steps) return;
    const spacing = final ? 5 : (end - from) / steps;
    let previous = pointAt(path, from);
    for (let i = 1; i <= steps; i++) {
      const distance = i === steps ? end : from + spacing * i;
      const p = pointAt(path, distance);
      const behind = end - distance;
      const taper = final
        ? Math.min(1, distance / Math.min(120, path.length / 2))
        : Math.min(1, (distance - from) / trailLength);
      const light = Math.exp(-((behind / 39) ** 2));
      const alpha = opacity * taper;
      const g = this.graphics;
      g.lineStyle(14, 0xffdab1, alpha * (0.17 + 0.19 * light)).lineBetween(
        previous.x,
        previous.y,
        p.x,
        p.y
      );
      g.lineStyle(4.8, red, alpha * (0.94 - 0.35 * light)).lineBetween(
        previous.x,
        previous.y,
        p.x,
        p.y
      );
      if (light > 0.02)
        g.lineStyle(2.7, 0xffeee0, alpha * light * 0.9).lineBetween(
          previous.x,
          previous.y,
          p.x,
          p.y
        );
      previous = p;
    }
  }

  private finish(delta: number, origin: Point) {
    this.finale ??= { elapsed: 0, path: meetingPath(origin) };
    const finale = this.finale;
    finale.elapsed += delta;
    const { progress, opacity } = meetingFrame(
      finale.elapsed,
      this.reduced.matches
    );
    if (!opacity) return;
    const start = finale.path.samples[0]!;
    if (Math.hypot(start.x - origin.x, start.y - origin.y) > 1)
      finale.path = meetingPath(origin);
    this.stroke(finale.path, 0, finale.path.length * progress, opacity, true);
  }
}
