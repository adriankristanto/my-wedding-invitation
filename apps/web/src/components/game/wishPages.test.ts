import { expect, it, vi } from "vitest";
import { wishPages } from "./wishPages";

it("preserves the whole wish and prefers word breaks", () => {
  const wish = "How lovely!\n\nHappy wedding day!";
  const pages = wishPages(wish, (text) => text.trim().length <= 12);
  expect(pages.join("")).toBe(wish);
  expect(pages.map((page) => page.trim())).toEqual([
    "How lovely!",
    "Happy",
    "wedding day!"
  ]);
});

it("splits oversized words without separating emoji or accents", () => {
  const pages = wishPages("👩🏽‍💻éabcdefgh", (text) => text.length <= 3);
  expect(pages).toEqual(["👩🏽‍💻", "éa", "bcd", "efg", "h"]);
});

it("paginates long wishes without Intl.Segmenter and keeps graphemes intact", () => {
  vi.stubGlobal("Intl", { Segmenter: undefined });
  try {
    const pages = wishPages("👩🏽‍💻éabcdefgh", (text) => text.length <= 3);
    expect(pages).toEqual(["👩🏽‍💻", "éa", "bcd", "efg", "h"]);
  } finally {
    vi.unstubAllGlobals();
  }
});
