import { describe, it, expect } from "vitest";
import { partner, proposalEncounter } from "../story";
import {
  PLAYER_DISPLAY_HEIGHT,
  getPlayerWorldFootprint,
  PLAYER_SPAWN,
  getZoneTopY,
  WORLD_WIDTH
} from "../worldConfig";
import {
  meetingPath,
  createRoute,
  tracePath,
  pointAt,
  destination
} from "./threadPath";
import { Heartbeat, intervals, meetingFrame } from "./heartbeat";

describe("red thread", () => {
  it("mixes the four sketches with ordinary bends and keeps them within the aisle", () => {
    const route = createRoute(() => 0.25);
    const motifs = route.flatMap((section) =>
      section.motif ? [section.motif] : []
    );
    expect(motifs).toHaveLength(5);
    expect(motifs.slice(0, 4).sort()).toEqual([
      "heart",
      "heartbeat",
      "loops",
      "pair"
    ]);
    for (const section of route) {
      if (!section.motif) continue;
      const start = { x: WORLD_WIDTH / 2, y: section.y + 400 };
      const { samples } = tracePath(start, [section]);
      const offsets = samples.map((p) => Math.abs(p.x - start.x));
      expect(Math.max(...offsets)).toBeGreaterThan(50);
      expect(Math.max(...offsets)).toBeLessThan(105);
      expect(
        samples.every(
          (p, i) => i === 0 || p.distance > samples[i - 1]!.distance
        )
      ).toBe(true);
    }
  });

  it.each([0, 0.4, 0.99])(
    "connects the player's heart to the partner through each doorway (sample %s)",
    (random) => {
      const start = { x: 850, y: PLAYER_SPAWN.y };
      const path = tracePath(
        start,
        createRoute(() => random)
      );
      expect(pointAt(path, 0)).toMatchObject(start);
      expect(pointAt(path, path.length)).toMatchObject(destination);
      expect(path.samples.at(-1)).toMatchObject(destination);
      for (const zone of [1, 2] as const) {
        const doorway = path.samples.filter(
          (p) => p.y >= getZoneTopY(zone) && p.y <= getZoneTopY(zone) + 500
        );
        expect(doorway.length).toBeGreaterThan(0);
        expect(doorway.every((p) => Math.abs(p.x - WORLD_WIDTH / 2) < 2)).toBe(
          true
        );
      }
    }
  );
  it.each([0.1, 0.4, 0.95])(
    "keeps a smooth tangent across route sections (sample %s)",
    (random) => {
      const route = createRoute(() => random);
      const path = tracePath(PLAYER_SPAWN, route);
      for (const { y } of route) {
        const join = path.samples.find(
          (p) => p.x === WORLD_WIDTH / 2 && p.y === y
        );
        if (!join) continue;
        const before = pointAt(path, join.distance - 3);
        const after = pointAt(path, join.distance + 3);
        expect(after.y).toBeLessThan(before.y);
        expect(Math.abs(before.x + after.x - 2 * join.x)).toBeLessThan(0.45);
      }
    }
  );

  it("retraces the wedding strand on every Chapter 5 beat with a rest in between", () => {
    for (const cycle of [0, 1, 2, 1000]) {
      const start = cycle * intervals[5];
      expect(meetingFrame(start + 675, false).progress).toBe(0.5);
      expect(meetingFrame(start + 1500, false)).toEqual({
        progress: 1,
        opacity: 1
      });
      expect(meetingFrame(start + 2600, false).opacity).toBe(0);
      expect(meetingFrame(start + 675, true).progress).toBe(1);
    }
  });

  it("draws the two lobes of the final knot in a single pass between hearts", () => {
    const start = { x: destination.x, y: destination.y + 400 };
    const { samples } = meetingPath(start);
    expect(samples[0]).toMatchObject(start);
    expect(samples.at(-1)).toMatchObject(destination);
    const left = samples.findIndex((p) => p.x < destination.x - 85);
    const right = samples.findIndex((p) => p.x > destination.x + 85);
    expect(right).toBeGreaterThan(0);
    expect(left).toBeGreaterThan(right);
    expect(
      samples.every((p, i) => i === 0 || p.distance > samples[i - 1]!.distance)
    ).toBe(true);
  });

  const reach = proposalEncounter.horizontalReach ?? proposalEncounter.radius;
  it.each([-reach, 0, reach])(
    "fits both loops between the sprites at the closest approach (offset %i)",
    (offset) => {
      const shoes = getPlayerWorldFootprint(0, 0);
      const start = {
        x: partner.x + offset,
        y: proposalEncounter.y - shoes.y - shoes.height
      };
      const head = start.y - PLAYER_DISPLAY_HEIGHT / 2;
      const { samples } = meetingPath(start);
      // The top and bottom turns of each loop must stay clear of both sprites.
      const turns = samples.filter((p, i) => {
        const prev = samples[i - 1];
        const next = samples[i + 1];
        return prev && next && (p.y - prev.y) * (next.y - p.y) < 0;
      });
      expect(turns).toHaveLength(4);
      const ys = turns.map((p) => p.y);
      expect(Math.min(...ys)).toBeGreaterThan(partner.y);
      expect(Math.max(...ys)).toBeLessThan(head);
      expect(Math.max(...ys) - Math.min(...ys)).toBeCloseTo(39, 0);
      const xs = samples
        .filter((p) => p.y > partner.y && p.y < head)
        .map((p) => p.x);
      expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(135, 0);
      expect(samples.at(-1)).toMatchObject(destination);
    }
  );

  it("rounds the outside turns without tight corners", () => {
    const path = meetingPath({ x: destination.x, y: destination.y + 400 });
    // Check the bend over a fixed length of thread regardless of sample density.
    let maxDeviation = 0;
    for (let d = 7; d < path.length - 7; d++) {
      const a = pointAt(path, d - 7),
        b = pointAt(path, d),
        c = pointAt(path, d + 7);
      maxDeviation = Math.max(
        maxDeviation,
        Math.hypot((a.x + c.x) / 2 - b.x, (a.y + c.y) / 2 - b.y)
      );
    }
    expect(maxDeviation).toBeLessThan(1.5);
  });

  it("travels the full length of a loop even when it crosses itself", () => {
    const route = createRoute(() => 0.1);
    const path = tracePath(PLAYER_SPAWN, route);
    const straight = tracePath(PLAYER_SPAWN, []);
    expect(path.length).toBeGreaterThan(straight.length);
    expect(
      path.samples.some((p, i) => i > 0 && p.y > path.samples[i - 1]!.y)
    ).toBe(true);
    expect(
      path.samples.every(
        (p, i) => i === 0 || p.distance > path.samples[i - 1]!.distance
      )
    ).toBe(true);
    for (let d = 0; d < path.length; d += 10) {
      const a = pointAt(path, d),
        b = pointAt(path, d + 10);
      expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThanOrEqual(10.001);
    }
  });
  it.each([1, 2, 3, 4, 5] as const)(
    "launches a new pair on the chapter %i interval without moving previous paths",
    (chapter) => {
      const clock = new Heartbeat();
      const first = clock.advance(650, chapter, PLAYER_SPAWN)[0]!;
      const moved = { x: 400, y: 8000 };
      expect(
        clock.advance(intervals[chapter] - 1, chapter, moved)
      ).toHaveLength(1);
      const beats = clock.advance(1, chapter, moved);
      expect(beats).toHaveLength(2);
      expect(first.age).toBe(intervals[chapter]);
      expect(first.path.samples[0]).toMatchObject(PLAYER_SPAWN);
      expect(beats[1]?.path.samples[0]).toMatchObject(moved);
    }
  );
  it("retires completed pulses", () => {
    const clock = new Heartbeat();
    clock.advance(650, 5, { x: 540, y: 1100 });
    expect(clock.advance(1500, 5, { x: 540, y: 1100 })).toHaveLength(0);
  });
});
