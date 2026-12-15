import { afterEach } from "vitest";
import { cleanup } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import "./a11y";
import i18n from "../src/i18n";
import { useAudioStore } from "../src/stores/useAudioStore";

// jsdom does not implement window.scrollTo
window.scrollTo = () => {};

afterEach(async () => {
  cleanup();
  useAudioStore.getState().reset();
  await i18n.changeLanguage("en");
});
