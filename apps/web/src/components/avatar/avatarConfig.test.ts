import { describe, expect, it } from "vitest";
import {
  DEFAULT_AVATAR_CONFIG,
  parseAvatarConfig,
  serializeAvatarConfig,
  toggleAvatarAccessory
} from "./avatarConfig";

describe("avatarConfig", () => {
  it("normalizes legacy incompatible accessories when parsing a helmet", () => {
    const parsed = parseAvatarConfig({
      ...serializeAvatarConfig(DEFAULT_AVATAR_CONFIG),
      accessories: "fl,sc,gl,hm,bd,ms"
    });

    expect(parsed.accessories).toEqual(["scarf", "helmet"]);
    expect(serializeAvatarConfig(parsed).accessories).toBe("sc,hm");
  });

  it.each([
    ["helmet", "hm"],
    ["foxMask", "fx"],
    ["quokkaMask", "qk"]
  ] as const)(
    "saves %s with a scarf and excludes face accessories",
    (mask, code) => {
      const accessories = toggleAvatarAccessory(
        ["flower", "scarf", "glasses", "beard", "mustache"],
        mask
      );
      expect(accessories).toEqual(["scarf", mask]);
      const saved = serializeAvatarConfig({
        ...DEFAULT_AVATAR_CONFIG,
        accessories
      });
      expect(saved.accessories).toBe("sc," + code);
      expect(parseAvatarConfig(saved).accessories).toEqual(accessories);
      expect(toggleAvatarAccessory(accessories, mask)).toEqual(["scarf"]);
      expect(toggleAvatarAccessory(accessories, "glasses")).toEqual([
        "scarf",
        "glasses"
      ]);
    }
  );

  it("switches masks and resolves conflicting saved codes deterministically", () => {
    const fox = toggleAvatarAccessory(["scarf", "helmet"], "foxMask");
    expect(fox).toEqual(["scarf", "foxMask"]);
    expect(toggleAvatarAccessory(fox, "quokkaMask")).toEqual([
      "scarf",
      "quokkaMask"
    ]);
    expect(
      parseAvatarConfig({ accessories: "gl,qk,fx,sc,hm" }).accessories
    ).toEqual(["scarf", "helmet"]);
  });
});
