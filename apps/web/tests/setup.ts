import { afterEach, beforeEach, vi } from "vitest";
import { cleanup } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import "./a11y";
import i18n from "../src/i18n";
import { useAudioStore } from "../src/stores/useAudioStore";

const createDefaultMatchMedia = () =>
  vi.fn((query: string) => ({
    matches: query === "(prefers-reduced-motion: reduce)",
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(() => false)
  }));

beforeEach(() => {
  // jsdom does not implement window.scrollTo or window.matchMedia
  vi.stubGlobal("scrollTo", vi.fn());
  vi.stubGlobal("matchMedia", createDefaultMatchMedia());
});

afterEach(async () => {
  cleanup();
  vi.unstubAllGlobals();
  useAudioStore.getState().reset();
  await i18n.changeLanguage("en");
});
