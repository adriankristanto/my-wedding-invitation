import { describe, it, expect } from "vitest";
import { PLAYER_SPAWN, getZoneTopY, WORLD_WIDTH } from "../worldConfig";
import {
  meetingPath,
  createRoute,
  tracePath,
  pointAt,
  destination
} from "./threadPath";
import { Heartbeat, intervals, meetingFrame } from "./heartbeat";

describe("red thread", () => {
  it("mixes the five sketches with ordinary bends and keeps them within the aisle", () => {
    const route = createRoute(() => 0.25);
    const motifs = route.flatMap((section) =>
      section.motif ? [section.motif] : []
    );
    expect(motifs).toHaveLength(5);
    expect(motifs.sort()).toEqual([
      "heart",
      "heartbeat",
      "loops",
      "pair",
      "wedding"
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

  it("moves the wedding logo between chapters and traces its right loop first", () => {
    const first = createRoute(() => 0.99).find((s) => s.motif === "wedding")!;
    const last = createRoute(() => 0).find((s) => s.motif === "wedding")!;
    expect(first.y).toBeGreaterThan(getZoneTopY(1));
    expect(last.y).toBeLessThan(getZoneTopY(4));
    for (const section of [first, last]) {
      const x = WORLD_WIDTH / 2;
      const { samples } = tracePath({ x, y: section.y + 400 }, [section]);
      const right = samples.findIndex((p) => p.x > x + 70);
      const left = samples.findIndex((p) => p.x < x - 65);
      expect(right).toBeGreaterThan(0);
      expect(left).toBeGreaterThan(right);
    }
  });

  it.each([
    { x: 540, y: 942 },
    { x: 430, y: 672 },
    { x: 650, y: 672 },
    { x: 540, y: 512 }
  ])("connects the hearts directly from $x, $y without reversing", (start) => {
    const path = meetingPath(start);
    expect(pointAt(path, 0)).toMatchObject(start);
    expect(pointAt(path, path.length)).toMatchObject(destination);
    expect(pointAt(path, path.length / 2)).toMatchObject({
      x: (start.x + destination.x) / 2,
      y: (start.y + destination.y) / 2
    });
    expect(path.length).toBeCloseTo(
      Math.hypot(destination.x - start.x, destination.y - start.y)
    );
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
