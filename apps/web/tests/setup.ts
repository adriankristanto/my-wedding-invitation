import { afterEach, beforeEach, vi } from "vitest";
import { cleanup } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import "./a11y";
import i18n from "../src/i18n";
import { useAudioStore } from "../src/stores/useAudioStore";
import type { GameMountConfig } from "../src/game/types";

// Keep Phaser out of jsdom tests while still exercising mountGame.ts's real lifecycle
vi.mock("../src/game/bootPhaserGame", () => ({
  bootPhaserGame: (_container: HTMLElement, config: GameMountConfig) => {
    config.callbacks.onReady?.();
    return {
      pause() {},
      resume() {},
      setMoveVector() {},
      guide() {},
      triggerInteract() {},
      setMuted() {},
      destroy() {}
    };
  }
}));

const originalImageDecode = HTMLImageElement.prototype.decode;
const originalCanvasGetContext = HTMLCanvasElement.prototype.getContext;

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
  // jsdom does not implement window.scrollTo, window.matchMedia, or HTMLImageElement.decode
  vi.stubGlobal("scrollTo", vi.fn());
  vi.stubGlobal("matchMedia", createDefaultMatchMedia());
  // Previously we only called vi.spyOn on functions that already exist (like apiClient.getInvite, upsertRsvp, getWishes, upsertWish). Because jsdom leaves HTMLImageElement.prototype.decode undefined, defining it in setup.ts first is what makes vi.spyOn work on it.
  HTMLImageElement.prototype.decode = vi.fn(() => Promise.resolve());
  HTMLCanvasElement.prototype.getContext = vi.fn(
    () => ({})
  ) as unknown as typeof HTMLCanvasElement.prototype.getContext;
});

afterEach(async () => {
  cleanup();
  vi.unstubAllGlobals();
  HTMLImageElement.prototype.decode = originalImageDecode;
  HTMLCanvasElement.prototype.getContext = originalCanvasGetContext;
  useAudioStore.getState().reset();
  await i18n.changeLanguage("en");
});

// jsdom does not implement the native top layer. Keep dialog visibility
// observable by role here and exercise focus trapping in real browsers.
HTMLDialogElement.prototype.showModal ??= function () {
  this.open = true;
};
HTMLDialogElement.prototype.close ??= function () {
  this.open = false;
};
