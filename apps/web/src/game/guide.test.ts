import { afterEach, it, expect } from "vitest";
import { Guide, guideTargets, proposalHint } from "./guide";

const scene = {
  moved: false,
  collectible: "camera" as const,
  guest: true,
  proposal: null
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
it("allows replay after skipping and shows movement before direction once per idle period", () => {
  new Guide().action("skip");
  const guide = new Guide();
  expect(guide.update(4999, scene)).toEqual({ active: false, step: null });
  expect(guide.update(1, scene)).toEqual({ active: false, step: "move" });
  expect(guide.update(4000, scene).step).toBe("thread");
  expect(guide.update(4000, scene).step).toBeNull();
  guide.update(16, { ...scene, moved: true });
  expect(guide.update(5000, { ...scene, proposal: "partner" }).step).toBe(
    "partner"
  );
  expect(guide.update(4000, { ...scene, proposal: "partner" }).step).toBe(
    "partner"
  );
  guide.action("replay");
  expect(guide.update(16, scene).step).toBe("move");
});

it("only points to a clear proposal marker and falls back to an available action", () => {
  const guide = new Guide();
  guide.action("skip");
  const idle = (y: number | undefined, height: number, inReach: boolean) =>
    guide.update(100, { ...scene, proposal: proposalHint(y, height, inReach) })
      .step;
  guide.update(4900, scene);
  expect(idle(-150, 319, false)).toBe("move");
  expect(idle(9, 512, false)).toBe("move");
  expect(idle(120, 788, false)).toBe("partner");
  expect(idle(260, 319, true)).toBe("interact");
  expect(idle(undefined, 788, true)).toBe("interact");
  expect(idle(-150, 319, true)).toBe("interact");
});

it("keeps offscreen lessons pending, including while showing an idle hint", () => {
  const guide = new Guide();
  const hidden = {
    ...scene,
    guest: "offscreen",
    collectible: "offscreen"
  } as const;
  guide.update(16, { ...hidden, moved: true });
  expect(guide.update(3600, hidden)).toEqual({ active: true, step: null });
  expect(guide.update(6000, hidden).step).toBe("thread");
  expect(guide.update(16000, hidden)).toEqual({ active: true, step: null });
  expect(guide.update(16, { ...hidden, guest: true }).step).toBe("npc");
  expect(guide.update(2000, hidden).step).toBeNull();
  expect(guide.update(9000, scene).step).toBe("camera");
  guide.action("collectible");
  expect(guide.update(16, scene).step).toBe("npc");
  expect(guide.update(3500, scene).step).toBe("memories");
});

it("finishes if all collectibles have been taken and no guest loads", () => {
  const guide = new Guide();
  const empty = { ...scene, collectible: null, guest: false };
  guide.update(16, { ...empty, moved: true });
  expect(guide.update(3600, { ...empty, guest: "offscreen" }).step).toBeNull();
  expect(guide.update(16, empty).step).toBe("memories");
  expect(guide.update(5000, empty).active).toBe(false);
});

it("marks the same guest as Interact, even with another speech bubble in view", () => {
  const left = {
    x: 405,
    y: 8840,
    radius: 164,
    target: { kind: "npc", index: 0 }
  } as const;
  const right = {
    x: 674,
    y: 8592,
    radius: 164,
    target: { kind: "npc", index: 1 }
  } as const;
  const guests = [right, left];
  expect(guideTargets(guests, null, 540, 8838, () => true).npc).toBe(left);
  expect(guideTargets(guests, left, 674, 8592, () => true).npc).toBe(left);
  expect(guideTargets(guests, left, 540, 8838, (e) => e === right).npc).toBe(
    "offscreen"
  );
});

it("remembers movement during a discovery without using up the next tip", () => {
  const guide = new Guide();
  guide.action("covered");
  expect(guide.update(16, { ...scene, moved: true }).step).toBeNull();
  guide.action("uncovered");
  expect(guide.update(16, scene).step).toBe("thread");
});

it("offers a walk while waiting, yielding to movement, discoveries and visible lessons", () => {
  const guide = new Guide();
  const hidden = {
    ...scene,
    guest: "offscreen",
    collectible: "offscreen"
  } as const;
  guide.update(16, { ...hidden, moved: true });
  guide.update(3600, hidden);
  expect(guide.update(1500, hidden)).toEqual({ active: true, step: "move" });
  expect(guide.update(16, { ...hidden, moved: true }).step).toBeNull();
  guide.action("covered");
  expect(guide.update(6000, hidden).step).toBeNull();
  guide.action("uncovered");
  expect(guide.update(4999, hidden).step).toBeNull();
  expect(guide.update(1, hidden).step).toBe("move");
  expect(guide.update(16, scene).step).toBe("camera");
  expect(guide.update(5100, scene).step).toBe("camera");
});
