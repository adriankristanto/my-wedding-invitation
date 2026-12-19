import { describe, expect, it } from "vitest";
import {
  collectibleEncounter,
  getStoryTriggers,
  notes,
  guestSlots,
  chooseGuestSpots,
  guestFootprint,
  getLandmarks,
  landmarkDepth,
  memories,
  nearestEncounter,
  partner,
  proposalEncounter,
  partnerEncounter,
  partnerFootprint,
  type Encounter
} from "./story";
import {
  getChapterForY,
  MAP_WORLD_PER_TEX,
  getZoneTopY,
  PLAYER_HITBOX_WIDTH,
  PLAYER_HITBOX_HEIGHT,
  WORLD_WIDTH,
  getWorldLayout,
  WORLD_PLAYABLE_BOTTOM
} from "./worldConfig";

it("samples distinct guest positions each game and spreads the first five across chapters", () => {
  const first = chooseGuestSpots(() => 0);
  const last = chooseGuestSpots(() => 0.99);
  expect(first).not.toEqual(last);
  for (const spots of [first, last]) {
    expect(spots).toHaveLength(25);
    expect(new Set(spots.map(({ x, y }) => x + "," + y)).size).toBe(25);
    expect(spots.slice(0, 5).map((spot) => getChapterForY(spot.y))).toEqual([
      1, 2, 3, 4, 5
    ]);
  }
});

describe.each(["adrian", "josephine"] as const)(
  "%s story encounters",
  (pov) => {
    const landmarks = getLandmarks(pov);
    const { colliders, props } = getWorldLayout(pov);
    it("unlocks every map note once, with two stories at the same table and the Swiss story reserved for the call", () => {
      const triggers = getStoryTriggers(pov, props);
      expect(triggers.flatMap((t) => t.ids).sort()).toEqual(
        notes.filter((id) => id !== "twoNewYears").sort()
      );
      expect(triggers.map((t) => t.ids)).toContainEqual(["lunch", "dinner"]);
      expect(new Set(triggers.map((t) => t.y)).size).toBe(triggers.length);
      for (const { x, y } of triggers) {
        expect(x).toBeGreaterThan(0);
        expect(x).toBeLessThan(WORLD_WIDTH);
        expect(y).toBeGreaterThan(partner.y);
        expect(y).toBeLessThan(WORLD_PLAYABLE_BOTTOM);
      }
    });
    it("places the Chapter 2 collectible over the first left table in the selected office", () => {
      const collectible = landmarks[1];
      const table = props.find(
        (prop) =>
          prop.id === (pov === "adrian" ? "z2-office-l1" : "z2-round-table")
      );
      expect(table).toBeDefined();
      if (!table) return;
      const { x, y, width } = table.tex;
      expect(
        Math.abs(collectible.x - (x + width / 2) * MAP_WORLD_PER_TEX)
      ).toBeLessThan(10);
      expect(Math.abs(collectible.y - y * MAP_WORLD_PER_TEX)).toBeLessThan(25);
    });
    it("sorts the car at its scaled bottom edge, behind a player standing in front", () => {
      const car = landmarks[2];
      const center = getZoneTopY(3) + car.y;
      expect(landmarkDepth(car, 146, props)).toBe(center + 73);
      expect(landmarkDepth(car, 120, props)).toBe(center + 60);
    });
    it("keeps each tabletop collectible just above its support", () => {
      for (const item of landmarks) {
        if (item.id === "car") continue;
        const support = props.find((prop) => prop.id === item.support);
        if (!support) throw new Error("Missing support for " + item.id);
        expect(support.zone).toBe(item.zone);
        expect(item.x).toBeGreaterThan(support.tex.x * MAP_WORLD_PER_TEX);
        expect(item.x).toBeLessThan(
          (support.tex.x + support.tex.width) * MAP_WORLD_PER_TEX
        );
        expect(landmarkDepth(item, 100, props)).toBe(support.depthY + 1);
      }
    });
    it("reserves the sixth slot for the off-map secret", () => {
      expect(landmarks.map((item) => item.zone)).toEqual([1, 2, 3, 4, 5]);
      expect([...landmarks.map((item) => item.id), "kiss"]).toEqual(memories);
    });
    it("picks the closest in-range target and clears it on leaving", () => {
      const npc: Encounter = {
        x: 100,
        y: 200,
        radius: 75,
        target: { kind: "npc", index: 0 }
      };
      const item: Encounter = {
        x: 200,
        y: 200,
        radius: 90,
        target: { kind: "collectible", id: "camera" }
      };
      expect(nearestEncounter([npc, item], 164, 200)).toBe(item);
      expect(nearestEncounter([npc, item], 25, 200)).toBe(npc);
      expect(nearestEncounter([npc, item], 70, 270)).toBeNull();
    });
    const allGuests = guestSlots.flat();
    const obstacles = [
      ...colliders,
      partnerFootprint,
      ...allGuests.map(guestFootprint)
    ];
    const blocked = (x: number, y: number) =>
      obstacles.some(
        (r) =>
          x + PLAYER_HITBOX_WIDTH / 2 > r.x &&
          x - PLAYER_HITBOX_WIDTH / 2 < r.x + r.width &&
          y > r.y &&
          y - PLAYER_HITBOX_HEIGHT < r.y + r.height
      );
    it("keeps guest feet off furniture, outside the meeting point and within the playable map", () => {
      for (const { x, y } of allGuests) {
        const feet = guestFootprint({ x, y });
        expect(
          Math.abs(x - WORLD_WIDTH / 2) - feet.width / 2
        ).toBeGreaterThanOrEqual(80);
        expect(y).toBeLessThan(WORLD_PLAYABLE_BOTTOM);
        expect(feet.y).toBeGreaterThan(partner.y);
        expect(
          nearestEncounter([partnerEncounter, proposalEncounter], x, y)
        ).toBeNull();
        expect(
          colliders.some(
            (r) =>
              feet.x + feet.width > r.x &&
              feet.x < r.x + r.width &&
              feet.y + feet.height > r.y &&
              feet.y < r.y + r.height
          )
        ).toBe(false);
      }
    });
    const items = landmarks.map(collectibleEncounter);
    const targets = [
      ...items,
      partnerEncounter,
      proposalEncounter,
      ...allGuests.map((spot, index): Encounter => ({
        ...spot,
        radius: 164,
        target: { kind: "npc", index }
      }))
    ];
    it("reaches each item from below without taking over the centre aisle", () => {
      // Standing positions just past the desk, chair or pedestal in each map.
      const approaches = [
        [215, 1115],
        [200, pov === "adrian" ? 890 : 1010],
        [894, 1100],
        [179, 1010],
        [930, 1360]
      ] as const;
      approaches.forEach(([x, localY], index) => {
        const item = items[index]!;
        const y = getZoneTopY(landmarks[index]!.zone) + localY;
        expect(nearestEncounter(targets, x, y)).toBe(item);
        expect(nearestEncounter(items, WORLD_WIDTH / 2, item.y)).toBeNull();
      });
    });
    it("allows a full lap around the partner with the proposal still available", () => {
      function check(x: number, y: number) {
        expect(blocked(x, y)).toBe(false);
        expect(nearestEncounter(targets, x, y)?.target.kind).toBe("proposal");
      }
      for (let x = partner.x - 110; x <= partner.x + 110; x += 5) {
        check(x, 640);
        check(x, 1070);
      }
      for (let y = 640; y <= 1070; y += 5) {
        check(partner.x - 110, y);
        check(partner.x + 110, y);
      }
      expect(blocked(partner.x, 1069)).toBe(true);
      expect(blocked(partner.x, partner.y)).toBe(true);
    });
    it("keeps the proposal active while stepping right, then clears it before the bouquet", () => {
      const feetY = proposalEncounter.y;
      for (let x = partner.x; x <= 660; x += 5) {
        expect(nearestEncounter(targets, x, feetY)).toBe(proposalEncounter);
      }
      expect(nearestEncounter(targets, partner.x, 1255)).toBe(
        proposalEncounter
      );
      expect(nearestEncounter(targets, 640, 1200)).toBe(proposalEncounter);
      expect(nearestEncounter(targets, 670, feetY)).toBeNull();
    });
    it("leaves the side of the bouquet table clear even with every guest slot occupied", () => {
      for (const y of [proposalEncounter.y, 1195, 1218, 1240, 1300]) {
        expect(nearestEncounter(targets, 735, y)).toBe(items[4]);
      }
      expect(nearestEncounter(targets, 680, 1420)?.target.kind).toBe("npc");
    });
    it("provides a clear horizontal approach from the aisle for each item", () => {
      for (const item of landmarks) {
        const y = getZoneTopY(item.zone) + item.y;
        const direction = Math.sign(item.x - WORLD_WIDTH / 2);
        for (
          let x = WORLD_WIDTH / 2;
          Math.abs(item.x - x) > 190;
          x += direction * 10
        ) {
          expect(blocked(x, y)).toBe(false);
        }
      }
    });
  }
);
