import type { InteractionTarget, StoryPov } from "./types";
import {
  getZoneTopY,
  MAP_WORLD_PER_TEX,
  PLAYER_HITBOX_HEIGHT,
  type WorldRect,
  type WorldPropSpec,
  type ZoneId
} from "./worldConfig";

export const memories = [
  "camera",
  "laptop",
  "car",
  "ticket",
  "ring",
  "kiss"
] as const;
export type Memory = (typeof memories)[number];
export type MapMemory = Exclude<Memory, "kiss">;
export const notes = [
  "littleMemories",
  "gradeX",
  "keepInContact",
  "howItStarted",
  "twoNewYears",
  "lunch",
  "dinner",
  "oneHourCloser",
  "challengeAccepted",
  "surpriseDinner"
] as const;
export type Note = (typeof notes)[number];

// Coordinates are in world units, measured from the top of each chapter.
export const getLandmarks = (pov: StoryPov) =>
  [
    {
      zone: 1,
      id: "camera",
      support: "z1-desk-l1",
      x: 201,
      y: 837,
      width: 160
    },
    {
      zone: 2,
      id: "laptop",
      support: pov === "adrian" ? "z2-office-l1" : "z2-round-table",
      ...(pov === "adrian" ? { x: 190, y: 598 } : { x: 199, y: 768 }),
      width: 184
    },
    { zone: 3, id: "car", support: null, x: 894, y: 835, width: 230 },
    {
      zone: 4,
      id: "ticket",
      support: "z4-pedestal",
      x: 179,
      y: 782,
      width: 228
    },
    {
      zone: 5,
      id: "ring",
      support: "z5-round-table",
      x: 923,
      y: 1089,
      width: 205
    }
  ] as const;

// Sort from the resting position so floating never changes the draw order.
export function landmarkDepth(
  landmark: ReturnType<typeof getLandmarks>[number],
  displayHeight: number,
  props: readonly WorldPropSpec[]
) {
  if (landmark.support === null) {
    return getZoneTopY(landmark.zone) + landmark.y + displayHeight / 2;
  }
  const support = props.find((prop) => prop.id === landmark.support);
  if (!support) throw new Error("Missing supporting prop: " + landmark.support);
  return support.depthY + 1;
}

// Encounters use the bottom of the player's shoes. Allow room for the
// desk and chair between the player and the laptop (277 units).
export function collectibleEncounter({
  id,
  x,
  y,
  zone
}: ReturnType<typeof getLandmarks>[number]): Encounter {
  return {
    x,
    y: getZoneTopY(zone) + y,
    radius: 320,
    // Keep the bouquet reachable across the pedestal without extending
    // sideways into the proposal. Leave a short gap between the two prompts.
    ...(id === "ring" && { horizontalReach: 240 }),
    target: { kind: "collectible", id }
  };
}

export const partner = { x: 540, y: 800 };
// Keep the approaching player's head just below the partner's feet. Leave
// both sides open and enough space to walk behind, in front of the counter.
const spaceBehindPartner = 120;
const frontStop = partner.y + 270;
export const partnerFootprint: WorldRect = {
  x: partner.x - 60,
  y: partner.y - spaceBehindPartner,
  width: 120,
  height: frontStop - PLAYER_HITBOX_HEIGHT - (partner.y - spaceBehindPartner)
};

export const partnerEncounter: Encounter = {
  ...partner,
  radius: 260,
  horizontalReach: 140,
  target: { kind: "proposal" }
};

// Preserve the original approach from the aisle as well as the walk-around area.
export const proposalEncounter: Encounter = {
  x: partner.x,
  y: partner.y + 310,
  // Keep the prompt available from the same approach distance, clear of the bouquet.
  radius: 145,
  horizontalReach: 120,
  target: { kind: "proposal" }
};
export const callY = getZoneTopY(3) + 940;

// Dismissing a call consumes this crossing only. Answering consumes the call
// for the rest of this playthrough, even when the player walks back.
export function createCallTrigger() {
  let answered = false;
  let pastTrigger = false;
  return (y: number) => {
    const crossing = !pastTrigger && y <= callY;
    pastTrigger = y <= callY;
    if (answered || !crossing) return null;
    return {
      kind: "video-call" as const,
      onReceive: () => {
        answered = true;
      }
    };
  };
}

// Narrative order is independent of walking order. The Swiss note is
// unlocked by answering the call, not by crossing a map position.
export function getStoryTriggers(
  pov: StoryPov,
  props: readonly WorldPropSpec[]
) {
  // Offset to the illustration inside the prop, in texture pixels.
  function at(
    propId: string,
    offsetX: number,
    offsetY: number,
    ...ids: Note[]
  ) {
    const prop = props.find((item) => item.id === propId);
    if (!prop) throw new Error("Missing story prop: " + propId);
    return {
      ids,
      x: (prop.tex.x + offsetX) * MAP_WORLD_PER_TEX,
      y: getZoneTopY(prop.zone) + (prop.tex.y + offsetY) * MAP_WORLD_PER_TEX
    };
  }
  return [
    at("z1-teacher-desk", 60, 68, "littleMemories"),
    at("z1-desk-r2", 91, 28, "gradeX"),
    at(
      pov === "adrian" ? "z2-office-l2" : "z2-big-desk",
      pov === "adrian" ? 169 : 166,
      pov === "adrian" ? 72 : 99,
      "keepInContact"
    ),
    at(
      pov === "adrian" ? "z2-code-board" : "z2-coding-desk",
      pov === "adrian" ? 101 : 58,
      pov === "adrian" ? 98 : 40,
      "howItStarted"
    ),
    at("z3-ramen-table", 83, 40, "lunch", "dinner"),
    at("z4-booth-l2", 92, 137, "oneHourCloser"),
    at("z4-booth-r1", 91, 107, "challengeAccepted"),
    at("z5-table-bottom-right", 100, 108, "surpriseDinner")
  ];
}

// Candidate foot positions leave a continuous center aisle through both POVs.
const positions = {
  1: [
    [674, 550],
    [405, 520],
    [674, 912],
    [405, 1160],
    [674, 1480],
    [405, 1510]
  ],
  2: [
    [660, 680],
    [420, 1040],
    [660, 1210],
    [420, 1420],
    [660, 1660],
    [420, 1810]
  ],
  3: [
    [400, 510],
    [668, 510],
    [400, 950],
    [670, 1130],
    [400, 1410],
    [680, 1710]
  ],
  4: [
    [400, 620],
    [680, 590],
    [400, 1130],
    [680, 1080],
    [395, 1580],
    [685, 1680]
  ],
  5: [
    // Leave space for the player to turn the corner beside the partner.
    [395, 1200],
    // Keep the bouquet approach clear and leave room between guest avatars.
    [680, 1510],
    [396, 1535],
    [680, 1860],
    [388, 1870],
    [122, 1385]
  ]
} as const satisfies Record<ZoneId, readonly [number, number][]>;

export const guestSlots = ([1, 2, 3, 4, 5] as const).map((zone) =>
  positions[zone].map(([x, y]) => ({ x, y: getZoneTopY(zone) + y }))
);
const guestsPerChapter = 5;
export const MAX_GAME_GUESTS = guestsPerChapter * guestSlots.length;

// Deal one spot per chapter each round so small guest lists are spread out.
export function chooseGuestSpots(random = Math.random) {
  const available = guestSlots.map((slots) => [...slots]);
  const spots = [];
  for (let round = 0; round < guestsPerChapter; round++) {
    for (const slots of available) {
      const pick = Math.floor(random() * slots.length);
      spots.push(...slots.splice(pick, 1));
    }
  }
  return spots;
}

export function guestFootprint({ x, y }: { x: number; y: number }): WorldRect {
  return { x: x - 40, y: y - 44, width: 80, height: 44 };
}

export type Encounter = {
  x: number;
  y: number;
  radius: number;
  horizontalReach?: number;
  target: InteractionTarget;
};

// Both the partner sprite and the approach from the aisle open the same scene.
export function tappedEncounters(encounter: Encounter) {
  return encounter.target.kind === "proposal"
    ? [partnerEncounter, proposalEncounter]
    : [encounter];
}

export function nearestEncounter(
  encounters: Iterable<Encounter>,
  x: number,
  y: number,
  inset = 0
) {
  let nearest: Encounter | null = null;
  let best = Infinity;
  for (const candidate of encounters) {
    const dx = x - candidate.x;
    if (Math.abs(dx) > (candidate.horizontalReach ?? candidate.radius) - inset)
      continue;
    const distance = Math.hypot(dx, y - candidate.y);
    if (distance <= candidate.radius - inset && distance < best) {
      best = distance;
      nearest = candidate;
    }
  }
  return nearest;
}
export const memoryNumber = (id: Memory) =>
  String(memories.indexOf(id) + 1).padStart(2, "0");
