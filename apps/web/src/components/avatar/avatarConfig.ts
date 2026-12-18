import type { CharacterCustomisation } from "@my-wedding-invitation/shared";

export const SKIN_TONES = [
  {
    id: "fair",
    hex: "#FAC6A6",
    neckShadowHex: "#F7AE8B",
    noseHex: "#F7AE8B",
    smileHex: "#D17259",
    label: "Fair"
  },
  {
    id: "peach",
    hex: "#FFA974",
    neckShadowHex: "#E58D62",
    noseHex: "#E58D62",
    smileHex: "#D17259",
    label: "Light peach"
  },
  {
    id: "warm",
    hex: "#E8A07C",
    neckShadowHex: "#E58D62",
    noseHex: "#DB7D58",
    smileHex: "#D17259",
    label: "Warm beige"
  },
  {
    id: "brown",
    hex: "#845A40",
    neckShadowHex: "#663E28",
    noseHex: "#663E28",
    smileHex: "#6B3626",
    label: "Medium brown"
  },
  {
    id: "deep",
    hex: "#503829",
    neckShadowHex: "#3D291F",
    noseHex: "#3D291F",
    smileHex: "#3F2019",
    label: "Deep brown"
  },
  {
    id: "golden",
    hex: "#E4A465",
    neckShadowHex: "#DB804D",
    noseHex: "#DB804D",
    smileHex: "#C66446",
    label: "Golden tan"
  }
] as const;

export const PALETTE_COLORS = [
  { id: "ivory", hex: "#EFECEA", label: "Ivory" },
  { id: "sage", hex: "#A3D887", label: "Sage green" },
  { id: "gold", hex: "#FBB236", label: "Mustard gold" },
  { id: "pink", hex: "#FF80A7", label: "Rose pink" },
  { id: "teal", hex: "#26748C", label: "Ocean teal" },
  { id: "red", hex: "#EE3835", label: "Crimson red" },
  { id: "brown", hex: "#824C2F", label: "Chestnut brown" },
  { id: "charcoal", hex: "#1E1D1C", label: "Charcoal black" }
] as const;

export const HAIR_STYLES = [
  { id: "spiky", label: "Spiky short" },
  { id: "pompadour", label: "Swept back" },
  { id: "curly", label: "Curly afro" },
  { id: "bob", label: "Shoulder bob" },
  { id: "long", label: "Long straight" },
  { id: "pigtails", label: "Twin pigtails" },
  { id: "parted", label: "Center parted" },
  { id: "buzz", label: "Short buzz" },
  { id: "bun", label: "Side bun" }
] as const;

export const BOTTOM_TYPES = ["trousers", "skirt"] as const;

export const ACCESSORIES = [
  { id: "flower", code: "fl", label: "Flower" },
  { id: "scarf", code: "sc", label: "Scarf" },
  { id: "glasses", code: "gl", label: "Glasses" },
  { id: "helmet", code: "hm", label: "Helmet" },
  { id: "beard", code: "bd", label: "Beard" },
  { id: "mustache", code: "ms", label: "Mustache" }
] as const;

export type SkinToneId = (typeof SKIN_TONES)[number]["id"];
export type PaletteColorId = (typeof PALETTE_COLORS)[number]["id"];
export type HairStyleId = (typeof HAIR_STYLES)[number]["id"];
export type BottomType = (typeof BOTTOM_TYPES)[number];
export type AccessoryId = (typeof ACCESSORIES)[number]["id"];

export type AvatarConfig = {
  skinTone: SkinToneId;
  hairStyle: HairStyleId;
  hairColor: PaletteColorId;
  topColor: PaletteColorId;
  bottomType: BottomType;
  bottomColor: PaletteColorId;
  shoeColor: PaletteColorId;
  accessories: AccessoryId[];
};

export const FACE_ACCESSORY_IDS: readonly AccessoryId[] = [
  "flower",
  "glasses",
  "beard",
  "mustache"
];

export const toggleAvatarAccessory = (
  current: readonly AccessoryId[],
  accessoryId: AccessoryId
): AccessoryId[] => {
  if (current.includes(accessoryId)) {
    return current.filter((id) => id !== accessoryId);
  }

  // Full-face helmet conceals face accessories; keep scarf compatible with everything
  if (accessoryId === "helmet") {
    return [
      ...current.filter((id) => !FACE_ACCESSORY_IDS.includes(id)),
      "helmet"
    ];
  }

  if (FACE_ACCESSORY_IDS.includes(accessoryId)) {
    return [...current.filter((id) => id !== "helmet"), accessoryId];
  }

  return [...current, accessoryId];
};

export const DEFAULT_AVATAR_CONFIG: AvatarConfig = {
  skinTone: "peach",
  hairStyle: "bob",
  hairColor: "charcoal",
  topColor: "gold",
  bottomType: "skirt",
  bottomColor: "ivory",
  shoeColor: "teal",
  accessories: ["scarf"]
};

const SKIN_TONE_IDS = new Set<string>(SKIN_TONES.map((t) => t.id));
const PALETTE_COLOR_IDS = new Set<string>(PALETTE_COLORS.map((c) => c.id));
const HAIR_STYLE_IDS = new Set<string>(HAIR_STYLES.map((h) => h.id));
const BOTTOM_TYPE_IDS = new Set<string>(BOTTOM_TYPES);
const CODE_TO_ACCESSORY = new Map<string, AccessoryId>(
  ACCESSORIES.map((a) => [a.code, a.id])
);
const ACCESSORY_TO_CODE = new Map<AccessoryId, string>(
  ACCESSORIES.map((a) => [a.id, a.code])
);
const ACCESSORY_ORDER: readonly AccessoryId[] = ACCESSORIES.map((a) => a.id);

export const getSkinTone = (id: SkinToneId) =>
  SKIN_TONES.find((t) => t.id === id) ?? SKIN_TONES[1];

export const getPaletteColor = (id: PaletteColorId) =>
  PALETTE_COLORS.find((c) => c.id === id) ?? PALETTE_COLORS[7];

export const serializeAvatarConfig = (
  config: AvatarConfig
): CharacterCustomisation => {
  const orderedCodes = ACCESSORY_ORDER.filter((id) =>
    config.accessories.includes(id)
  )
    .map((id) => ACCESSORY_TO_CODE.get(id))
    .filter((code): code is string => code !== undefined);

  return {
    skinTone: config.skinTone,
    hairStyle: config.hairStyle,
    hairColor: config.hairColor,
    topColor: config.topColor,
    bottomType: config.bottomType,
    bottomColor: config.bottomColor,
    shoeColor: config.shoeColor,
    accessories: orderedCodes.length > 0 ? orderedCodes.join(",") : "none"
  };
};

export const parseAvatarConfig = (
  customisations?: CharacterCustomisation | null
): AvatarConfig => {
  if (!customisations) return DEFAULT_AVATAR_CONFIG;

  const skinTone =
    customisations.skinTone && SKIN_TONE_IDS.has(customisations.skinTone)
      ? (customisations.skinTone as SkinToneId)
      : DEFAULT_AVATAR_CONFIG.skinTone;

  const hairStyle =
    customisations.hairStyle && HAIR_STYLE_IDS.has(customisations.hairStyle)
      ? (customisations.hairStyle as HairStyleId)
      : DEFAULT_AVATAR_CONFIG.hairStyle;

  const hairColor =
    customisations.hairColor && PALETTE_COLOR_IDS.has(customisations.hairColor)
      ? (customisations.hairColor as PaletteColorId)
      : DEFAULT_AVATAR_CONFIG.hairColor;

  const topColor =
    customisations.topColor && PALETTE_COLOR_IDS.has(customisations.topColor)
      ? (customisations.topColor as PaletteColorId)
      : DEFAULT_AVATAR_CONFIG.topColor;

  const bottomType =
    customisations.bottomType && BOTTOM_TYPE_IDS.has(customisations.bottomType)
      ? (customisations.bottomType as BottomType)
      : DEFAULT_AVATAR_CONFIG.bottomType;

  const bottomColor =
    customisations.bottomColor &&
    PALETTE_COLOR_IDS.has(customisations.bottomColor)
      ? (customisations.bottomColor as PaletteColorId)
      : DEFAULT_AVATAR_CONFIG.bottomColor;

  const shoeColor =
    customisations.shoeColor && PALETTE_COLOR_IDS.has(customisations.shoeColor)
      ? (customisations.shoeColor as PaletteColorId)
      : DEFAULT_AVATAR_CONFIG.shoeColor;

  let accessories: AccessoryId[] = DEFAULT_AVATAR_CONFIG.accessories;
  if (typeof customisations.accessories === "string") {
    if (customisations.accessories === "none") {
      accessories = [];
    } else {
      const parsed = new Set<AccessoryId>();
      for (const token of customisations.accessories.split(",")) {
        const mapped = CODE_TO_ACCESSORY.get(token.trim());
        if (mapped) parsed.add(mapped);
      }
      if (parsed.has("helmet")) {
        for (const faceAccessory of FACE_ACCESSORY_IDS) {
          parsed.delete(faceAccessory);
        }
      }
      accessories = ACCESSORY_ORDER.filter((id) => parsed.has(id));
    }
  }

  return {
    skinTone,
    hairStyle,
    hairColor,
    topColor,
    bottomType,
    bottomColor,
    shoeColor,
    accessories
  };
};

const pickOne = <T>(items: readonly T[], rng: () => number): T =>
  items[Math.floor(rng() * items.length) % items.length] as T;

export const generateRandomAvatarConfig = (
  rng: () => number = Math.random
): AvatarConfig => {
  const accessories: AccessoryId[] = [];
  if (rng() < 0.7) {
    const first = pickOne(ACCESSORIES, rng).id;
    accessories.push(first);
    // Avoid combining helmet with flower/glasses clutter on random shelf avatars
    if (first !== "helmet" && rng() < 0.25) {
      const second = pickOne(
        ACCESSORIES.filter((a) => a.id !== first && a.id !== "helmet"),
        rng
      ).id;
      accessories.push(second);
    }
  }

  return {
    skinTone: pickOne(SKIN_TONES, rng).id,
    hairStyle: pickOne(HAIR_STYLES, rng).id,
    hairColor: pickOne(PALETTE_COLORS, rng).id,
    topColor: pickOne(PALETTE_COLORS, rng).id,
    bottomType: pickOne(BOTTOM_TYPES, rng),
    bottomColor: pickOne(PALETTE_COLORS, rng).id,
    shoeColor: pickOne(PALETTE_COLORS, rng).id,
    accessories: ACCESSORY_ORDER.filter((id) => accessories.includes(id))
  };
};
