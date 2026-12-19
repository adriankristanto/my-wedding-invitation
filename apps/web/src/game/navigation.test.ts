import { describe, it, expect } from "vitest";
import { walkPath, clearSegment } from "./navigation";
import { getWorldLayout, WORLD_PLAYABLE_BOTTOM } from "./worldConfig";
import {
  guestSlots,
  guestFootprint,
  partnerFootprint,
  getLandmarks,
  collectibleEncounter,
  partnerEncounter,
  tappedEncounters,
  nearestEncounter
} from "./story";

describe("walking to a tap", () => {
  const start = { x: 540, y: 9000 };
  it("walks directly across open ground and respects the loaded bounds", () => {
    expect(walkPath(start, { x: 420, y: 100 }, [], 8000)).toEqual([
      { x: 420, y: 8040 }
    ]);
    expect(walkPath(start, { x: 540, y: 9600 }, [], 0)).toEqual([
      { x: 540, y: WORLD_PLAYABLE_BOTTOM }
    ]);
  });
  it("chooses reachable ground when the tapped spot is inside furniture", () => {
    const obstacles = [{ x: 400, y: 8500, width: 300, height: 200 }];
    const route = walkPath(start, { x: 540, y: 8670 }, obstacles, 0);
    expect(route.at(-1)?.y).toBe(8760);
    expect(clearSegment(start, route.at(-1)!, obstacles)).toBe(true);
  });
  it.each(["adrian", "josephine"] as const)(
    "routes through every doorway for %s",
    (pov) => {
      const obstacles = [
        ...getWorldLayout(pov).colliders,
        ...guestSlots.flat().map(guestFootprint),
        partnerFootprint
      ];
      for (const y of [9000, 7100, 5300, 3400]) {
        const goal = { x: 540, y: y - 1900 };
        const route = walkPath({ x: 540, y }, goal, obstacles, 0);
        expect(route.at(-1)).toEqual(goal);
      }
    }
  );
  it.each(["adrian", "josephine"] as const)(
    "can leave tight spaces at the museum and classroom for %s",
    (pov) => {
      const obstacles = [
        ...getWorldLayout(pov).colliders,
        ...guestSlots.flat().map(guestFootprint)
      ];
      const edge = { x: 1048, y: 5100 };
      const checkWalk = (
        start: { x: number; y: number },
        goal: typeof start
      ) => {
        const path = walkPath(start, goal, obstacles, 0);
        let prev = start;
        for (const next of path) {
          expect(clearSegment(prev, next, obstacles)).toBe(true);
          prev = next;
        }
        expect(prev).toEqual(goal);
      };
      checkWalk({ x: 540, y: 4900 }, edge);
      checkWalk(edge, { x: 540, y: 4900 });
      // An off-grid start is possible with either the joystick or the arrival tolerance.
      checkWalk({ x: 1045, y: 5099.5 }, { x: 540, y: 5350 });
      checkWalk({ x: 1048, y: 5570 }, { x: 540, y: 5350 });
      checkWalk({ x: 650, y: 8184 }, { x: 540, y: 8400 });
    }
  );
  it("turns around an obstacle without cutting its corners, even from contact", () => {
    const obstacles = [{ x: 400, y: 8500, width: 300, height: 200 }];
    const from = { x: 540, y: 8740 },
      goal = { x: 540, y: 8400 };
    const route = walkPath(from, goal, obstacles, 0);
    expect(route.at(-1)).toEqual(goal);
    let prev = from;
    for (const p of route) {
      expect(clearSegment(prev, p, obstacles)).toBe(true);
      prev = p;
    }
  });
});

it.each(["adrian", "josephine"] as const)(
  "can approach every tap target with all guest slots occupied for %s",
  (pov) => {
    const obstacles = [
      ...getWorldLayout(pov).colliders,
      ...guestSlots.flat().map(guestFootprint),
      partnerFootprint
    ];
    const guests = guestSlots.flat().map((spot, index) => ({
      ...spot,
      radius: 164,
      target: { kind: "npc" as const, index }
    }));
    for (const target of [
      ...getLandmarks(pov).map(collectibleEncounter),
      ...guests,
      partnerEncounter
    ]) {
      const choices = tappedEncounters(target);
      const start = { x: 540, y: Math.min(target.y + 620, 9230) };
      const path = walkPath(
        start,
        target,
        obstacles,
        0,
        ({ x, y }) => !!nearestEncounter(choices, x, y, 6)
      );
      const end = path.at(-1);
      expect(end, JSON.stringify(target)).toBeDefined();
      expect(nearestEncounter(choices, end!.x, end!.y)?.target).toEqual(
        target.target
      );
      let prev = start;
      for (const p of path) {
        expect(clearSegment(prev, p, obstacles)).toBe(true);
        prev = p;
      }
    }
  }
);
