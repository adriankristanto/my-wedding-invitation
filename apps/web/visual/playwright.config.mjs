import { defineConfig } from "@playwright/test";
export default defineConfig({
  testMatch: "*.visual.mjs",
  workers: 1,
  timeout: 90000,
  updateSnapshots: "none",
  snapshotPathTemplate: "{testDir}/snapshots/{arg}{ext}",
  outputDir: "./test-results",
  use: {
    reducedMotion: "reduce",
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 1,
    timezoneId: "Asia/Jakarta"
  },
  expect: {
    toHaveScreenshot: {
      animations: "disabled",
      maxDiffPixelRatio: 0.001,
      timeout: 15000
    }
  }
});
