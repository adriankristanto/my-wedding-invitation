import { describe, it, expect } from "vitest";
import {
  PLAYER_SPAWN,
  PLAYER_SPEED,
  getChapterForY,
  getPlayerWorldFootprint,
  getZoneTopY,
  WORLD_WIDTH
} from "../worldConfig";
import {
  meetingPath,
  createRoute,
  tracePath,
  pointAt,
  destination,
  directionCue
} from "./threadPath";
import {
  Heartbeat,
  intervals,
  meetingFrame,
  echoDelay,
  trailLength
} from "./heartbeat";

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
  it.each([
    // Waiting 4.5s at spawn used to leave both Chapter 2 passes above the screen.
    { seed: 0.78, x: 540, height: 1866, wait: 4500 },
    { seed: 0.99, x: 540, height: 1200, wait: 0 },
    { seed: 0.7, x: 320, height: 1400, wait: 500 },
    { seed: 0.5, x: 540, height: 1600, wait: 2500 },
    { seed: 0, x: 930, height: 1200, wait: 3000 }
  ])(
    "shows both loops on screen before the player passes them (seed $seed)",
    ({ seed, x, height, wait }) => {
      const route = createRoute(() => seed);
      const logoY = route.find((s) => s.motif === "wedding")!.logoY!;
      const clock = new Heartbeat(route);
      const delta = 16;
      for (let time = 0; time < 35000; time += delta) {
        const y =
          PLAYER_SPAWN.y - (Math.max(0, time - wait) * PLAYER_SPEED) / 1000;
        if (y < logoY + 172) break;
        const shoes = getPlayerWorldFootprint(x, y);
        const chapter = getChapterForY(shoes.y + shoes.height);
        const viewTop = y - height / 2 + 155;
        const pulses = clock.advance(delta, chapter, { x, y }, viewTop);
        if (logoY - 40 < viewTop) continue;
        for (const { path, age } of pulses) {
          const { logo } = path;
          if (!logo) continue;
          for (const head of [age, age - echoDelay]) {
            if (head < logo.to || head - trailLength > logo.from) continue;
            expect(pointAt(path, logo.from).y).toBeCloseTo(logoY + 6.5);
            expect(pointAt(path, logo.to).y).toBeCloseTo(logoY - 9.1);
            return;
          }
        }
      }
      throw new Error("The wedding logo never fit inside the visible trail");
    }
  );

  it("does not launch extra beats after a visible logo or when using the stationary cue", () => {
    const route = createRoute(() => 0.99);
    const clock = new Heartbeat(route);
    const first = clock.advance(650, 1, PLAYER_SPAWN, 8000)[0]!;
    clock.advance(first.path.logo!.to, 1, PLAYER_SPAWN, 8000);
    const closer = { x: 540, y: 8800 };
    expect(clock.advance(10, 1, closer, 8000)).toHaveLength(1);
    clock.reset();
    expect(clock.advance(10, 1, closer, 8000)).toHaveLength(0);
    expect(new Heartbeat(route).advance(10, 1, closer)).toHaveLength(0);
  });

  it.each([
    [735, 650, -1, 1],
    [345, 650, 1, 1],
    [735, 800, -1, 0],
    [540, 1400, 0, -1]
  ])(
    "aims the reduced-motion cue toward the partner from (%i, %i)",
    (x, feet, dx, dy) => {
      const shoes = getPlayerWorldFootprint(0, 0);
      const origin = { x, y: feet - shoes.y - shoes.height };
      const [tx, ty, ax, ay, bx, by] = directionCue(origin, 5);
      expect(Math.sign(tx - (ax + bx) / 2)).toBe(dx);
      expect(Math.sign(ty - (ay + by) / 2)).toBe(dy);
      const [upX, upY, , baseY] = directionCue(origin, 4);
      expect(upX).toBe(x);
      expect(upY).toBeLessThan(baseY);
    }
  );

  it("retires completed pulses", () => {
    const clock = new Heartbeat();
    clock.advance(650, 5, { x: 540, y: 1100 });
    expect(clock.advance(1500, 5, { x: 540, y: 1100 })).toHaveLength(0);
  });
});
