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

  it("mutually excludes helmet and face accessories while preserving scarf", () => {
    const withHelmet = toggleAvatarAccessory(
      ["flower", "scarf", "glasses"],
      "helmet"
    );
    expect(withHelmet).toEqual(["scarf", "helmet"]);

    const withGlasses = toggleAvatarAccessory(withHelmet, "glasses");
    expect(withGlasses).toEqual(["scarf", "glasses"]);
  });
});
