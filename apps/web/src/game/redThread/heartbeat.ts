import {
  PLAYER_DISPLAY_HEIGHT,
  PLAYER_SPEED,
  type ZoneId
} from "../worldConfig";
import { createRoute, tracePath, type Point } from "./threadPath";

export const intervals = { 1: 6000, 2: 5500, 3: 5000, 4: 4000, 5: 3000 };
export const echoDelay = 300;
export const trailLength = 420;
type Beat = { path: ReturnType<typeof tracePath>; age: number; speed: number };
const logoMargin = 40;
const headClearance = PLAYER_DISPLAY_HEIGHT / 2 + logoMargin;

// Leave a short rest after the strand fades, then retrace on the next beat.
export function meetingFrame(elapsed: number, reducedMotion: boolean) {
  const phase = elapsed % intervals[5];
  return {
    progress: reducedMotion ? 1 : Math.min(1, phase / 1350),
    opacity: Math.min(1, phase / 230, Math.max(0, (2500 - phase) / 700))
  };
}

export class Heartbeat {
  private readonly route: ReturnType<typeof createRoute>;
  private readonly logoY: number | undefined;
  private logoShown = false;
  private remaining = 650;
  private beats: Beat[] = [];

  constructor(route = createRoute()) {
    this.route = route;
    this.logoY = route.find((section) => section.logoY !== undefined)?.logoY;
  }

  private launch(chapter: ZoneId, origin: Point) {
    const beat = { path: tracePath(origin, this.route), age: 0, speed: 1 };
    this.beats.push(beat);
    this.remaining = intervals[chapter];
    return beat;
  }

  // An earlier beat can trace both loops above the camera. Watch for the
  // complete mark in the clear space between the chapter label and the player.
  private showLogo(chapter: ZoneId, origin: Point, viewTop: number) {
    if (
      this.logoShown ||
      this.logoY === undefined ||
      this.logoY < viewTop + logoMargin
    )
      return;
    const gap = origin.y - this.logoY;
    if (gap <= headClearance) return;

    let incoming: Beat | undefined;
    for (const beat of this.beats) {
      const logo = beat.path.logo;
      if (!logo) continue;
      const coversLogo = (age: number) =>
        age >= logo.to && age - trailLength <= logo.from;
      if (coversLogo(beat.age) || coversLogo(beat.age - echoDelay)) {
        this.logoShown = true;
        return;
      }
      if (beat.age < logo.to) {
        incoming = beat;
        break;
      }
      if (beat.age < logo.to + echoDelay) return;
    }
    if (gap > 500) return;
    const beat = incoming ?? this.launch(chapter, origin);
    // On short screens, let this pulse reach the crossing before the player
    // can walk over it. Keep the full trail and the following beats intact.
    if (!beat.path.logo) return;
    const timeToPlayer = ((gap - headClearance) * 1000) / PLAYER_SPEED;
    const timeLeft = Math.max(16, timeToPlayer - 100);
    beat.speed = Math.max(1, (beat.path.logo.to - beat.age) / timeLeft);
  }

  reset() {
    this.beats = [];
    this.remaining = 650;
  }

  // Scene time only. Pausing a conversation never queues missed beats.
  advance(delta: number, chapter: ZoneId, origin: Point, viewTop?: number) {
    this.remaining = Math.min(intervals[chapter], this.remaining) - delta;
    for (const beat of this.beats) {
      beat.age += delta * beat.speed;
      if (beat.speed > 1 && beat.path.logo && beat.age >= beat.path.logo.to) {
        beat.age = beat.path.logo.to;
        beat.speed = 1;
      }
    }
    while (
      this.beats[0] &&
      this.beats[0].age > this.beats[0].path.length + trailLength + echoDelay
    )
      this.beats.shift();
    if (this.remaining <= 0) this.launch(chapter, origin);
    if (viewTop !== undefined) this.showLogo(chapter, origin, viewTop);
    return this.beats;
  }
}
