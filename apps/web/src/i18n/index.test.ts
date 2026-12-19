import { describe, expect, it, vi } from "vitest";
import i18n, { initialLanguage, resources, selectLanguage } from "./index";
import { buildWeddingIcs } from "../utils/calendar";
import { venue, VENUE_MAPS_URL } from "../wedding";

describe("language selection", () => {
  it.each([
    ["id-ID", "id"],
    ["id", "id"],
    ["zh-TW", "zh-Hant"],
    ["zh-Hant-HK", "zh-Hant"],
    ["zh-HK", "zh-Hant"],
    ["zh-MO", "zh-Hant"],
    ["zh-Hans", "en"],
    ["fr-FR", "en"]
  ])("selects the available translation for %s", (locale, language) => {
    vi.stubGlobal("navigator", { language: locale });
    vi.stubGlobal("localStorage", { getItem: () => "unsupported" });
    expect(initialLanguage()).toBe(language);
  });

  it.each([
    [["ja-JP", "id-ID", "en-US"], "id"],
    [["ja-JP", "zh-Hant-TW", "id"], "zh-Hant"],
    [["en-AU", "id-ID"], "en"],
    [["zh-Hans-CN", "fr", "en"], "en"]
  ] as const)("respects browser preference order %j", (languages, expected) => {
    vi.stubGlobal("navigator", { languages, language: languages[0] });
    expect(initialLanguage()).toBe(expected);
  });

  it("honours the guest's selection over the browser on subsequent visits", () => {
    vi.stubGlobal("navigator", { language: "id-ID" });
    const storage = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: storage.get.bind(storage),
      setItem: storage.set.bind(storage)
    });
    expect(initialLanguage()).toBe("id");
    selectLanguage("zh-Hant");
    expect(initialLanguage()).toBe("zh-Hant");
    selectLanguage("en");
    expect(initialLanguage()).toBe("en");
  });

  it("allows switching when the browser blocks storage", () => {
    vi.stubGlobal("navigator", { language: "id-ID" });
    const blocked = () => {
      throw new DOMException("Storage blocked", "SecurityError");
    };
    vi.stubGlobal("localStorage", { getItem: blocked, setItem: blocked });
    expect(initialLanguage()).toBe("id");
    selectLanguage("zh-Hant");
    expect(i18n.language).toBe("zh-Hant");
    expect(document.documentElement.lang).toBe("zh-Hant");
    expect(document.title).toBe("Adrian & Josephine 的婚禮邀請函");
    expect(initialLanguage("?lang=id", "en")).toBe("zh-Hant");
  });
});

// The locale type checks the keys. Verify interpolations and nested references too.
function placeholders(text: unknown): unknown {
  if (typeof text === "string") {
    expect(text.trim()).not.toBe("");
    return text.match(/{{[^}]+}}|\$t\([^)]+\)/g)?.sort() ?? [];
  }
  return Object.fromEntries(
    Object.entries(text as Record<string, unknown>).map(([key, value]) => [
      key,
      placeholders(value)
    ])
  );
}

describe.each(["en", "id", "zh-Hant"] as const)("%s invitation", (language) => {
  it("preserves every dynamic value and story reference", () => {
    expect(placeholders(resources[language].translation)).toEqual(
      placeholders(resources.en.translation)
    );
    const t = i18n.getFixedT(language);
    expect(t("game.collectibleStories.camera.body")).toBe(
      t("game.encounterStory")
    );
  });

  it("localises calendar text while retaining the same event and valid UTF-8 line lengths", () => {
    const t = i18n.getFixedT(language);
    const description = t("details.calendarDescription", {
      url: VENUE_MAPS_URL
    });
    const calendar = buildWeddingIcs({
      title: t("details.title"),
      description
    });
    const unfolded = calendar.replace(/\r\n /g, "");
    expect(unfolded).toContain("DTSTART:20270116T090000Z");
    expect(unfolded).toContain("DTEND:20270116T140000Z");
    expect(unfolded).toContain("LOCATION:" + venue.replaceAll(",", "\\,"));
    expect(new URL(VENUE_MAPS_URL).searchParams.get("query")).toBe(venue);
    expect(description).toContain(t("details.matrimonyTime"));
    expect(description).toContain(t("details.receptionTime"));
    expect(unfolded).toContain("SUMMARY:" + t("details.title"));
    expect(unfolded).toContain("DESCRIPTION:" + description);
    expect(description).toContain(VENUE_MAPS_URL);
    for (const line of calendar.split("\r\n")) {
      expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    }
  });
});
