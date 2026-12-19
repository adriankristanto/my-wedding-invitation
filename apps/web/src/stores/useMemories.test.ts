import { afterEach, expect, it, vi } from "vitest";

afterEach(() => {
  for (const key of [
    "discoveries",
    "readCollectibles",
    "readNotes",
    "sparkleHintSeen"
  ])
    localStorage.removeItem("wedding." + key + ".v1");
  vi.resetModules();
});

it("grandfathers collected items once and preserves the order and read state of later discoveries", async () => {
  localStorage.setItem(
    "wedding.discoveries.v1",
    '["camera","gradeX","unknown","camera"]'
  );
  const { useMemories } = await import("./useMemories");
  expect(useMemories.getState().read).toEqual(["camera"]);
  useMemories.getState().unlock("littleMemories");
  useMemories.getState().unlock("car");
  useMemories.getState().markRead("littleMemories");
  vi.resetModules();
  const reloaded = await import("./useMemories");
  const { found, read } = reloaded.useMemories.getState();
  expect(found.filter((id) => !read.includes(id))).toEqual(["gradeX", "car"]);
});

it("tracks the sparkle hint independently of discovered stories after reload", async () => {
  localStorage.setItem("wedding.discoveries.v1", '["gradeX"]');
  const { useMemories } = await import("./useMemories");
  expect(useMemories.getState().hintSeen).toBe(false);
  useMemories.getState().markHintSeen();
  vi.resetModules();
  const reloaded = await import("./useMemories");
  expect(reloaded.useMemories.getState().hintSeen).toBe(true);
});
