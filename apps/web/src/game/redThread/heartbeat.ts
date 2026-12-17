import type { ZoneId } from "../worldConfig";
import { createRoute, tracePath, type Point } from "./threadPath";

export const intervals = { 1: 6000, 2: 5500, 3: 5000, 4: 4000, 5: 3000 };
export const echoDelay = 300;
export const trailLength = 420;
type Beat = { path: ReturnType<typeof tracePath>; age: number };

// Leave a short rest after the strand fades, then retrace on the next beat.
export function meetingFrame(elapsed: number, reducedMotion: boolean) {
  const phase = elapsed % intervals[5];
  return {
    progress: reducedMotion ? 1 : Math.min(1, phase / 1350),
    opacity: Math.min(1, phase / 230, Math.max(0, (2500 - phase) / 700))
  };
}

export class Heartbeat {
  private readonly route = createRoute();
  private remaining = 650;
  private beats: Beat[] = [];

  reset() {
    this.beats = [];
    this.remaining = 650;
  }

  // Scene time only. Pausing a conversation never queues missed beats.
  advance(delta: number, chapter: ZoneId, origin: Point) {
    this.remaining = Math.min(intervals[chapter], this.remaining) - delta;
    for (const beat of this.beats) beat.age += delta;
    while (
      this.beats[0] &&
      this.beats[0].age > this.beats[0].path.length + trailLength + echoDelay
    )
      this.beats.shift();
    if (this.remaining <= 0) {
      this.beats.push({ path: tracePath(origin, this.route), age: 0 });
      this.remaining = intervals[chapter];
    }
    return this.beats;
  }
}
