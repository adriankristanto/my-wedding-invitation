import { useEffect } from "react";
import { create } from "zustand";
import { memories, notes, type Memory, type Note } from "../game/story";

type Discovery = Memory | Note;
const storageKey = "wedding.discoveries.v1";
const readKey = "wedding.readNotes.v1";

function parseIds<T extends string>(
  value: string | null,
  allowed: readonly T[]
): T[] {
  try {
    const saved: unknown = JSON.parse(value ?? "[]");
    return Array.isArray(saved)
      ? allowed.filter((id) => saved.includes(id))
      : [];
  } catch {
    return [];
  }
}

function loadIds<T extends string>(key: string, allowed: readonly T[]): T[] {
  try {
    return parseIds(localStorage.getItem(key), allowed);
  } catch {
    return [];
  }
}

// Only anonymous IDs survive navigation, never guest data or tokens.
function saveIds(key: string, ids: Discovery[]) {
  try {
    localStorage.setItem(key, JSON.stringify(ids));
  } catch {
    // Continue in memory when the browser disables storage.
  }
}

const discoveries = [...memories, ...notes];
const found = loadIds(storageKey, discoveries);

// Progress only grows. Merge before a local write and on storage events so
// overlapping writes converge even when both tabs started with stale data.
function mergeIds<T extends Discovery>(
  key: string,
  allowed: readonly T[],
  local: T[],
  incoming: string | null = null
) {
  const saved = loadIds(key, allowed);
  // The event may be the only copy of a write that another tab overwrote.
  const fromEvent = incoming === null ? [] : parseIds(incoming, allowed);
  const merged = [...new Set([...local, ...saved, ...fromEvent])];
  if (merged.length > saved.length) saveIds(key, merged);
  return merged.length === local.length ? local : merged;
}

export const useMemories = create<{
  found: Discovery[];
  read: Note[];
  unlock: (id: Discovery) => void;
  markRead: (id: Note) => void;
}>()((set) => ({
  found,
  read: loadIds(readKey, notes).filter((id) => found.includes(id)),
  unlock: (id) =>
    set((state) => {
      if (state.found.includes(id)) return state;
      return { found: mergeIds(storageKey, discoveries, [...state.found, id]) };
    }),
  markRead: (id) =>
    set((state) => {
      if (!state.found.includes(id) || state.read.includes(id)) return state;
      return { read: mergeIds(readKey, notes, [...state.read, id]) };
    })
}));

export function useUnreadNotes() {
  return useMemories((state) =>
    notes.some((id) => state.found.includes(id) && !state.read.includes(id))
  );
}

export function useSyncMemories() {
  useEffect(() => {
    function refresh(event?: StorageEvent) {
      useMemories.setState((state) => {
        const found = mergeIds(
          storageKey,
          discoveries,
          state.found,
          event?.key === storageKey ? event.newValue : null
        );
        const read = mergeIds(
          readKey,
          notes,
          state.read,
          event?.key === readKey ? event.newValue : null
        ).filter((id) => found.includes(id));
        return { found, read };
      });
    }
    function onStorage(event: StorageEvent) {
      if (event.key !== storageKey && event.key !== readKey) return;
      if (event.storageArea && event.storageArea !== window.localStorage)
        return;
      refresh(event);
    }
    window.addEventListener("storage", onStorage);
    refresh();
    return () => window.removeEventListener("storage", onStorage);
  }, []);
}

// Deliver the initial snapshot when Phaser is ready, then keep the same
// scene alive while another tab or this player collects an item.
export function watchCollected(update: (ids: readonly Memory[]) => void) {
  const notify = () =>
    update(memories.filter((id) => useMemories.getState().found.includes(id)));
  notify();
  return useMemories.subscribe((state, previous) => {
    if (state.found !== previous.found) notify();
  });
}
