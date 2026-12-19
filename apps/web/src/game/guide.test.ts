import { afterEach, it, expect } from "vitest";
import { Guide } from "./guide";

const scene = {
  moved: false,
  collectible: "camera" as const,
  guest: true,
  partner: false
};
afterEach(() => localStorage.removeItem("wedding.walkthrough.v1"));

it("waits for movement, skips learned actions and remembers completion", () => {
  const guide = new Guide();
  expect(guide.update(15000, scene).step).toBe("move");
  expect(guide.update(16, { ...scene, moved: true }).step).toBe("thread");
  guide.action("npc");
  expect(guide.update(3600, scene).step).toBe("camera");
  guide.action("collectible");
  expect(guide.update(16, scene).step).toBe("memories");
  guide.action("memories");
  expect(guide.update(16, scene).active).toBe(false);
  expect(new Guide().update(16, scene).active).toBe(false);
});
it("skips unavailable targets, suspends for notifications, and times out optional tips", () => {
  const guide = new Guide();
  guide.update(16, { ...scene, moved: true });
  guide.action("covered");
  expect(guide.update(12000, scene).step).toBeNull();
  guide.action("uncovered");
  expect(guide.update(10, scene).step).toBe("thread");
  expect(guide.update(3600, { ...scene, collectible: null }).step).toBe("npc");
  expect(guide.update(5600, scene).step).toBe("memories");
  expect(guide.update(5000, scene).active).toBe(false);
});
it("allows replay after skipping and gives one brief hint per idle period", () => {
  new Guide().action("skip");
  const guide = new Guide();
  expect(guide.update(8999, scene)).toEqual({ active: false, step: null });
  expect(guide.update(1, scene).step).toBe("thread");
  expect(guide.update(4000, scene).step).toBeNull();
  guide.update(16, { ...scene, moved: true });
  expect(guide.update(9000, { ...scene, partner: true }).step).toBe("partner");
  guide.action("replay");
  expect(guide.update(16, scene).step).toBe("move");
});
