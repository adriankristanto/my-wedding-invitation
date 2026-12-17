import type { Direction, MoveVector } from "./types";

export const WORLD_WIDTH = 1080;
export const ZONE_HEIGHT = 1920;
export const ZONE_COUNT = 5;
export const WORLD_HEIGHT = ZONE_HEIGHT * ZONE_COUNT; // 9600

// Map textures are exported at 720x1280 (exact 2/3 scale of 1080x1920 world units) -- keep download size relatively small -- since the game container has a max width (max-w-md, 448px CSS width), this will stay sharp
export const MAP_TEX_WIDTH = 720;
export const MAP_TEX_HEIGHT = 1280;
export const MAP_WORLD_PER_TEX = WORLD_WIDTH / MAP_TEX_WIDTH; // 1.5

export const PLAYER_FRAME_WIDTH = 128;
export const PLAYER_FRAME_HEIGHT = 256;
export const PLAYER_DISPLAY_WIDTH = 132;
export const PLAYER_DISPLAY_HEIGHT = 264;
export const PLAYER_HITBOX_WIDTH = 64;
export const PLAYER_HITBOX_HEIGHT = 40;
export const PLAYER_HITBOX_BOTTOM_INSET = 4;
export const PLAYER_SPEED = 300;
export const ANALOG_DEADZONE = 0.15;

// Reserve space at the bottom of Zone 1 so the player stays above the HUD controls
export const WORLD_PLAYABLE_BOTTOM = WORLD_HEIGHT - 320;

// Start in the open center aisle of Chapter 1 (Classroom), clearly above the bottom HUD
export const PLAYER_SPAWN = {
  x: 540,
  y: WORLD_HEIGHT - 540
} as const;

export type WorldRect = {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
};

export type ZoneId = 1 | 2 | 3 | 4 | 5;

export type WorldPropSpec = {
  readonly id: string;
  readonly zone: ZoneId;
  /** Source rectangle in the 720x1280 zone-N-props.webp texture */
  readonly tex: WorldRect;
  /** World Y coordinate where the prop touches the floor (drives 2.5D Y-sorting) */
  readonly depthY: number;
};

export type MovementInput = {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
};

export type MovementVector = {
  vx: number;
  vy: number;
  facing: Direction | null;
};

/** Top Y coordinate in world space for a given chapter zone (5 at top, 1 at bottom). */
export const getZoneTopY = (zone: ZoneId): number => (5 - zone) * ZONE_HEIGHT;

/**
 * Shoe-level Arcade Physics body in unscaled source frame coordinates (128x256).
 * Shared by WorldScene and getPlayerWorldFootprint so runtime and tests stay identical.
 */
export const getPlayerFrameHitbox = () => {
  const scaleX = PLAYER_DISPLAY_WIDTH / PLAYER_FRAME_WIDTH;
  const scaleY = PLAYER_DISPLAY_HEIGHT / PLAYER_FRAME_HEIGHT;
  const width = PLAYER_HITBOX_WIDTH / scaleX;
  const height = PLAYER_HITBOX_HEIGHT / scaleY;
  return {
    width,
    height,
    offsetX: (PLAYER_FRAME_WIDTH - width) / 2,
    offsetY: PLAYER_FRAME_HEIGHT - height - PLAYER_HITBOX_BOTTOM_INSET
  };
};

/**
 * Player shoe-level collision footprint in world coordinates from the sprite's
 * center position (Phaser's default 0.5, 0.5 origin).
 */
export const getPlayerWorldFootprint = (
  spriteCenterX: number,
  spriteCenterY: number
): WorldRect => {
  const scaleX = PLAYER_DISPLAY_WIDTH / PLAYER_FRAME_WIDTH;
  const scaleY = PLAYER_DISPLAY_HEIGHT / PLAYER_FRAME_HEIGHT;
  const frameBox = getPlayerFrameHitbox();

  const spriteLeft = spriteCenterX - PLAYER_DISPLAY_WIDTH / 2;
  const spriteTop = spriteCenterY - PLAYER_DISPLAY_HEIGHT / 2;

  return {
    x: spriteLeft + frameBox.offsetX * scaleX,
    y: spriteTop + frameBox.offsetY * scaleY,
    width: PLAYER_HITBOX_WIDTH,
    height: PLAYER_HITBOX_HEIGHT
  };
};

/** Maps a world Y position to its chapter number (1 at bottom .. 5 at top). */
export const getChapterForY = (y: number): ZoneId => {
  const clampedY = Math.max(0, Math.min(WORLD_HEIGHT - 1, y));
  const indexFromTop = Math.floor(clampedY / ZONE_HEIGHT); // 0..4
  return (5 - indexFromTop) as ZoneId;
};

/**
 * Designer note: Chapter island banner switches to a gradient once
 * Adrian & Josephine start dating (Chapter 3 onward).
 */
export const isDatingChapter = (chapter: number): boolean => chapter >= 3;

/**
 * Computes top-down velocity and 4-way facing direction from keyboard + analog joystick input.
 * Keyboard overrides when active; otherwise analog input applies a radial deadzone
 * and supports smooth 360-degree proportional movement.
 */
export const resolveMovementVector = (
  input: MovementInput,
  speed: number = PLAYER_SPEED,
  analog: MoveVector = { x: 0, y: 0 }
): MovementVector => {
  const keyDx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const keyDy = (input.down ? 1 : 0) - (input.up ? 1 : 0);

  let vx = 0;
  let vy = 0;

  if (keyDx !== 0 || keyDy !== 0) {
    const length = Math.hypot(keyDx, keyDy);
    vx = (keyDx / length) * speed;
    vy = (keyDy / length) * speed;
  } else {
    const rawMag = Math.hypot(analog.x, analog.y);
    if (rawMag <= ANALOG_DEADZONE) {
      return { vx: 0, vy: 0, facing: null };
    }
    const clampedMag = Math.min(1, rawMag);
    const scaledMag = (clampedMag - ANALOG_DEADZONE) / (1 - ANALOG_DEADZONE);
    vx = (analog.x / rawMag) * scaledMag * speed;
    vy = (analog.y / rawMag) * scaledMag * speed;
  }

  let facing: Direction;
  if (Math.abs(vy) >= Math.abs(vx)) {
    facing = vy < 0 ? "up" : "down";
  } else {
    facing = vx < 0 ? "left" : "right";
  }

  return { vx, vy, facing };
};

const prop = (
  zone: ZoneId,
  id: string,
  tx: number,
  ty: number,
  tw: number,
  th: number,
  depthInsetWorld: number = 14
): WorldPropSpec => {
  const worldBottomY =
    getZoneTopY(zone) + Math.round((ty + th) * MAP_WORLD_PER_TEX);
  return {
    id,
    zone,
    tex: { x: tx, y: ty, width: tw, height: th },
    depthY: worldBottomY - depthInsetWorld
  };
};

const zoneRect = (
  zone: ZoneId,
  x: number,
  localY: number,
  width: number,
  height: number
): WorldRect => ({
  x,
  y: getZoneTopY(zone) + localY,
  width,
  height
});

/**
 * Individual Y-sorted furniture slices from zone-1..5-props.webp.
 * Each slice is rendered at its exact world position with depth = depthY so the
 * player walks naturally behind tabletops and in front of table bases (2.5D).
 */
export const WORLD_PROPS: readonly WorldPropSpec[] = [
  // Zone 1 — Classroom (7 desks)
  prop(1, "z1-teacher-desk", 39, 177, 180, 198),
  prop(1, "z1-desk-l1", 39, 545, 180, 168),
  prop(1, "z1-desk-r1", 499, 545, 182, 168),
  prop(1, "z1-desk-l2", 39, 777, 180, 166),
  prop(1, "z1-desk-r2", 499, 777, 182, 166),
  prop(1, "z1-desk-l3", 39, 1007, 180, 168),
  prop(1, "z1-desk-r3", 499, 1007, 182, 168),

  // Zone 2 — Studio / Office (5 props; drafting table & paper tube split cleanly)
  prop(2, "z2-round-table", 49, 499, 164, 148),
  prop(2, "z2-drafting-table", 491, 379, 202, 360),
  prop(2, "z2-paper-tube", 620, 740, 76, 178),
  prop(2, "z2-big-desk", 25, 793, 204, 378),
  prop(2, "z2-coding-desk", 491, 927, 202, 244),

  // Zone 3 — Park & Parking (Monas, cars + lamppost, museum, ramen & natto)
  prop(3, "z3-monas", 519, 179, 174, 262),
  prop(3, "z3-slot-1", 27, 277, 202, 110),
  prop(3, "z3-slot-2", 27, 407, 202, 110),
  prop(3, "z3-car-blue-1", 27, 537, 202, 110),
  prop(3, "z3-car-orange-lamp", 27, 667, 202, 224),
  prop(3, "z3-museum-table", 511, 723, 166, 188),
  prop(3, "z3-car-silver", 27, 927, 202, 110),
  prop(3, "z3-ramen-table", 511, 1027, 172, 140),
  prop(3, "z3-car-blue-2", 27, 1057, 202, 110),

  // Zone 4 — Concert / Night Market (12 props)
  prop(4, "z4-flag-l", 27, 249, 68, 198),
  prop(4, "z4-flag-r", 623, 249, 68, 198),
  prop(4, "z4-cafe-table", 501, 311, 118, 146),
  prop(4, "z4-bin-l", 85, 379, 54, 68),
  prop(4, "z4-booth-r1", 511, 461, 182, 168),
  prop(4, "z4-pedestal", 55, 553, 128, 84),
  prop(4, "z4-booth-l1", 27, 643, 184, 168),
  prop(4, "z4-bin-r", 641, 649, 52, 66),
  prop(4, "z4-booth-r2", 507, 743, 190, 242),
  prop(4, "z4-booth-l2", 27, 817, 184, 216),
  prop(4, "z4-rope-l", 0, 1015, 221, 198),
  prop(4, "z4-rope-r", 499, 1015, 221, 198),

  // Zone 5 — Taipei 101 Proposal Restaurant (6 props; round table split from bottom-right table)
  prop(5, "z5-top-counter", 37, 87, 646, 302),
  prop(5, "z5-table-left-long", 19, 437, 190, 388),
  prop(5, "z5-table-right-cake", 511, 439, 190, 214),
  prop(5, "z5-round-table", 507, 723, 194, 150),
  prop(5, "z5-table-bottom-left", 19, 865, 190, 264),
  prop(5, "z5-table-bottom-right", 507, 874, 194, 255)
];

/**
 * Static Arcade Physics collision rectangles (in 1080x9600 world coordinates).
 * Furniture footprints cover the lower base so players can tuck behind tabletops
 * while never walking onto furniture or through walls.
 */
export const WORLD_COLLIDERS: readonly WorldRect[] = [
  // --- Zone 1: Classroom (y = 7680..9600) ---
  // Top wall leaving open doorway at x = 440..640
  zoneRect(1, 0, 0, 440, 295),
  zoneRect(1, 640, 0, 440, 295),
  // Classroom desks (lower footprint so player's legs tuck behind top rim)
  zoneRect(1, 72, 360, 244, 185), // Teacher desk
  zoneRect(1, 72, 895, 244, 155), // Row 1 left
  zoneRect(1, 762, 895, 244, 155), // Row 1 right
  zoneRect(1, 72, 1245, 244, 155), // Row 2 left
  zoneRect(1, 762, 1245, 244, 155), // Row 2 right
  zoneRect(1, 72, 1590, 244, 155), // Row 3 left
  zoneRect(1, 762, 1590, 244, 155), // Row 3 right

  // --- Zone 2: Studio / Office (y = 5760..7680) ---
  // Top wall + water cooler + cabinet leaving doorway at x = 420..660
  zoneRect(2, 0, 0, 420, 520),
  zoneRect(2, 660, 0, 420, 520),
  // Studio furniture
  zoneRect(2, 84, 830, 224, 125), // Round pedestal table
  zoneRect(2, 748, 690, 280, 390), // Drafting table + chairs
  zoneRect(2, 940, 1220, 95, 145), // Paper roll tube
  zoneRect(2, 50, 1300, 282, 435), // Big left desk + chairs
  zoneRect(2, 748, 1500, 280, 235), // Coding desk + chair

  // --- Zone 3: Park & Parking (y = 3840..5760) ---
  // Top-left fence + Parking Area sign
  zoneRect(3, 0, 165, 380, 210),
  // Top-right Monas fenced lawn
  zoneRect(3, 710, 165, 370, 590),
  // Parked cars + lamppost on left parking lot
  zoneRect(3, 45, 840, 295, 130), // Blue car 1
  zoneRect(3, 45, 1040, 295, 275), // Orange car + lamppost
  zoneRect(3, 45, 1425, 295, 130), // Silver car
  zoneRect(3, 45, 1620, 295, 130), // Blue car 2
  // Right grass exhibits (museum table, flower planter, ramen & natto table)
  zoneRect(3, 770, 1185, 240, 175), // Museum table
  zoneRect(3, 795, 1410, 185, 95), // Flower planter
  zoneRect(3, 770, 1605, 245, 145), // Ramen & natto table

  // --- Zone 4: Concert / Night Market (y = 1920..3840) ---
  // Top night-market wall + planters leaving arched opening at x = 380..700
  zoneRect(4, 0, 0, 380, 390),
  zoneRect(4, 700, 0, 380, 390),
  // Flags, bins, cafe table, booths, pedestal, velvet ropes
  zoneRect(4, 48, 560, 155, 115), // Left banner + bin
  zoneRect(4, 760, 540, 270, 145), // Cafe table + right banner
  zoneRect(4, 775, 780, 255, 160), // Right booth 1
  zoneRect(4, 90, 860, 175, 90), // Gold pedestal
  zoneRect(4, 48, 1055, 260, 160), // Left booth 1
  zoneRect(4, 965, 1010, 75, 65), // Right bin
  zoneRect(4, 770, 1265, 265, 210), // Right merch booth
  zoneRect(4, 48, 1340, 260, 200), // Left globe booth
  zoneRect(4, 0, 1630, 325, 175), // Left velvet rope
  zoneRect(4, 755, 1630, 325, 175), // Right velvet rope

  // --- Zone 5: Taipei 101 Proposal Restaurant (y = 0..1920) ---
  // Top window + long proposal counter
  zoneRect(5, 0, 0, 1080, 565),
  // Dining tables & round bouquet pedestal
  zoneRect(5, 38, 760, 268, 460), // Left long dining table
  zoneRect(5, 775, 755, 268, 215), // Right cake table
  zoneRect(5, 770, 1170, 270, 130), // Round bouquet pedestal
  zoneRect(5, 38, 1455, 268, 225), // Bottom-left dining table
  zoneRect(5, 775, 1455, 268, 225) // Bottom-right dining table
];
