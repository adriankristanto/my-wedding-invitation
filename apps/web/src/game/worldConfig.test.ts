import { describe, expect, it } from "vitest";
import {
  getChapterForY,
  getPlayerWorldFootprint,
  getZoneTopY,
  isDatingChapter,
  MAP_TEX_HEIGHT,
  MAP_TEX_WIDTH,
  PLAYER_HITBOX_HEIGHT,
  PLAYER_HITBOX_WIDTH,
  PLAYER_SPAWN,
  PLAYER_SPEED,
  resolveMovementVector,
  WORLD_COLLIDERS,
  WORLD_HEIGHT,
  WORLD_PLAYABLE_BOTTOM,
  WORLD_PROPS,
  WORLD_WIDTH,
  ZONE_HEIGHT,
  type WorldRect
} from "./worldConfig";

const rectsOverlap = (a: WorldRect, b: WorldRect): boolean =>
  a.x < b.x + b.width &&
  a.x + a.width > b.x &&
  a.y < b.y + b.height &&
  a.y + a.height > b.y;

describe("worldConfig", () => {
  it("maps world Y coordinates to chapters 1 through 5 from bottom to top", () => {
    expect(getChapterForY(WORLD_HEIGHT)).toBe(1);
    expect(getChapterForY(WORLD_HEIGHT - 1)).toBe(1);
    expect(getChapterForY(getZoneTopY(1))).toBe(1);
    expect(getChapterForY(getZoneTopY(1) - 1)).toBe(2);
    expect(getChapterForY(getZoneTopY(2))).toBe(2);
    expect(getChapterForY(getZoneTopY(3))).toBe(3);
    expect(getChapterForY(getZoneTopY(4))).toBe(4);
    expect(getChapterForY(getZoneTopY(5))).toBe(5);
    expect(getChapterForY(-100)).toBe(5);
  });

  it("marks chapters 3 through 5 as dating chapters for the gradient banner", () => {
    expect(isDatingChapter(1)).toBe(false);
    expect(isDatingChapter(2)).toBe(false);
    expect(isDatingChapter(3)).toBe(true);
    expect(isDatingChapter(4)).toBe(true);
    expect(isDatingChapter(5)).toBe(true);
  });

  it("computes normalized movement velocity and facing direction", () => {
    expect(
      resolveMovementVector({
        up: false,
        down: false,
        left: false,
        right: false
      })
    ).toEqual({ vx: 0, vy: 0, facing: null });

    expect(
      resolveMovementVector({
        up: true,
        down: false,
        left: false,
        right: false
      })
    ).toEqual({ vx: 0, vy: -PLAYER_SPEED, facing: "up" });

    // Opposing horizontal inputs cancel cleanly
    expect(
      resolveMovementVector({ up: false, down: false, left: true, right: true })
    ).toEqual({ vx: 0, vy: 0, facing: null });

    // Diagonal movement keeps constant speed
    const diag = resolveMovementVector({
      up: true,
      down: false,
      left: false,
      right: true
    });
    expect(Math.hypot(diag.vx, diag.vy)).toBeCloseTo(PLAYER_SPEED, 5);
    expect(diag.facing).toBe("up");

    // Analog joystick respects deadzone and scales smoothly across 360 degrees
    const idle = { up: false, down: false, left: false, right: false };
    expect(
      resolveMovementVector(idle, PLAYER_SPEED, { x: 0.05, y: -0.05 })
    ).toEqual({
      vx: 0,
      vy: 0,
      facing: null
    });

    const halfRight = resolveMovementVector(idle, PLAYER_SPEED, {
      x: 0.6,
      y: 0
    });
    expect(halfRight.vx).toBeGreaterThan(0);
    expect(halfRight.vx).toBeLessThan(PLAYER_SPEED);
    expect(halfRight.vy).toBe(0);
    expect(halfRight.facing).toBe("right");

    const fullUpLeft = resolveMovementVector(idle, PLAYER_SPEED, {
      x: -1,
      y: -1
    });
    expect(Math.hypot(fullUpLeft.vx, fullUpLeft.vy)).toBeCloseTo(
      PLAYER_SPEED,
      5
    );
    expect(fullUpLeft.facing).toBe("up");
  });

  it("places the player spawn shoe footprint inside playable bounds and clear of all colliders", () => {
    const playerFootBox = getPlayerWorldFootprint(
      PLAYER_SPAWN.x,
      PLAYER_SPAWN.y
    );

    // Footprint sits below the sprite's center (origin 0.5, 0.5) and above the bottom HUD bound
    expect(playerFootBox.y).toBeGreaterThan(PLAYER_SPAWN.y);
    expect(playerFootBox.y + playerFootBox.height).toBeLessThanOrEqual(
      WORLD_PLAYABLE_BOTTOM
    );
    expect(playerFootBox.width).toBe(PLAYER_HITBOX_WIDTH);
    expect(playerFootBox.height).toBe(PLAYER_HITBOX_HEIGHT);

    for (const collider of WORLD_COLLIDERS) {
      expect(rectsOverlap(playerFootBox, collider)).toBe(false);
    }
  });

  it("keeps the central aisle clear through all zone doorways so players cannot soft-lock", () => {
    // Walkable corridor along the center (x = 540) from spawn up to the Taipei 101 counter
    const centralCorridor: WorldRect = {
      x: WORLD_WIDTH / 2 - PLAYER_HITBOX_WIDTH / 2,
      y: 600,
      width: PLAYER_HITBOX_WIDTH,
      height: WORLD_HEIGHT - 600
    };

    for (const collider of WORLD_COLLIDERS) {
      expect(rectsOverlap(centralCorridor, collider)).toBe(false);
    }
  });

  it("keeps every prop slice within its 720x1280 texture bounds and world height", () => {
    for (const prop of WORLD_PROPS) {
      expect(prop.tex.x).toBeGreaterThanOrEqual(0);
      expect(prop.tex.y).toBeGreaterThanOrEqual(0);
      expect(prop.tex.x + prop.tex.width).toBeLessThanOrEqual(MAP_TEX_WIDTH);
      expect(prop.tex.y + prop.tex.height).toBeLessThanOrEqual(MAP_TEX_HEIGHT);
      expect(prop.depthY).toBeGreaterThan(getZoneTopY(prop.zone));
      expect(prop.depthY).toBeLessThanOrEqual(
        getZoneTopY(prop.zone) + ZONE_HEIGHT
      );
    }
  });
});
