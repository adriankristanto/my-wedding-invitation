import { useEffect } from "react";
import { create } from "zustand";
import { experienceKeys } from "../experience";
import { memories, notes, type Memory, type Note } from "../game/story";

export type Discovery = Memory | Note;
let keys = experienceKeys.getState();

function loadHintSeen() {
  try {
    return localStorage.getItem(keys.sparkleHintSeen) === "1";
  } catch {
    return false;
  }
}

function parseIds<T extends string>(
  value: string | null,
  allowed: readonly T[]
): T[] {
  try {
    const saved: unknown = JSON.parse(value ?? "[]");
    return Array.isArray(saved)
      ? [...new Set(saved.filter((id): id is T => allowed.includes(id)))]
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
function snapshot() {
  const found = loadIds(keys.discoveries, discoveries);
  return { found, read: initialRead(found), hintSeen: loadHintSeen() };
}

export function isMemory(id: Discovery): id is Memory {
  return memories.some((memory) => memory === id);
}

// Before collectible badges existed there was no record of opening an item.
// Seed just once, including an empty list for first-time players.
function initialRead(found: Discovery[]) {
  const read: Discovery[] = loadIds(keys.readNotes, notes);
  try {
    const saved = localStorage.getItem(keys.readCollectibles);
    if (saved === null) {
      const previous = found.filter(isMemory);
      saveIds(keys.readCollectibles, previous);
      read.push(...previous);
    } else {
      read.push(...parseIds(saved, memories));
    }
  } catch {
    // Storage may be disabled.
  }
  return read.filter((id) => found.includes(id));
}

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

function mergeRead(
  found: Discovery[],
  read: Discovery[],
  event?: StorageEvent
) {
  return [
    ...mergeIds(
      keys.readNotes,
      notes,
      read.filter((id) => !isMemory(id)),
      event?.key === keys.readNotes ? event.newValue : null
    ),
    ...mergeIds(
      keys.readCollectibles,
      memories,
      read.filter(isMemory),
      event?.key === keys.readCollectibles ? event.newValue : null
    )
  ].filter((id) => found.includes(id));
}

export const useMemories = create<{
  found: Discovery[];
  read: Discovery[];
  hintSeen: boolean;
  markHintSeen: () => void;
  unlock: (id: Discovery) => void;
  markRead: (id: Discovery) => void;
}>()((set) => ({
  ...snapshot(),
  markHintSeen: () => {
    try {
      localStorage.setItem(keys.sparkleHintSeen, "1");
    } catch {
      // Keep the hint dismissed for this session even without storage.
    }
    set({ hintSeen: true });
  },
  unlock: (id) =>
    set((state) => {
      if (state.found.includes(id)) return state;
      return {
        found: mergeIds(keys.discoveries, discoveries, [...state.found, id])
      };
    }),
  markRead: (id) =>
    set((state) => {
      if (!state.found.includes(id) || state.read.includes(id)) return state;
      return { read: mergeRead(state.found, [...state.read, id]) };
    })
}));

// Details and Play are lazy routes. Refresh an already loaded store too.
experienceKeys.subscribe((nextKeys) => {
  keys = nextKeys;
  useMemories.setState(snapshot());
});

export function useUnread() {
  const { found, read } = useMemories();
  return found.filter((id) => !read.includes(id));
}

export function useSyncMemories() {
  useEffect(() => {
    function refresh(event?: StorageEvent) {
      useMemories.setState((state) => {
        const found = mergeIds(
          keys.discoveries,
          discoveries,
          state.found,
          event?.key === keys.discoveries ? event.newValue : null
        );
        const read = mergeRead(found, state.read, event);
        return { found, read, hintSeen: state.hintSeen || loadHintSeen() };
      });
    }
    function onStorage(event: StorageEvent) {
      if (
        event.key !== keys.discoveries &&
        event.key !== keys.readNotes &&
        event.key !== keys.readCollectibles &&
        event.key !== keys.sparkleHintSeen
      )
        return;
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
export function watchDiscoveries(update: (ids: readonly Discovery[]) => void) {
  update(useMemories.getState().found);
  return useMemories.subscribe((state, previous) => {
    if (state.found !== previous.found) update(state.found);
  });
}
