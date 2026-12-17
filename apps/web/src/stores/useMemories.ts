import { create } from "zustand";
import { memories, notes, type Memory, type Note } from "../game/story";

type Discovery = Memory | Note;
const storageKey = "wedding.discoveries.v1";
const readKey = "wedding.readNotes.v1";

function loadIds<T extends string>(key: string, allowed: readonly T[]): T[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(saved)
      ? allowed.filter((id) => saved.includes(id))
      : [];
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

const found = loadIds(storageKey, [...memories, ...notes]);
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
      const next = [...state.found, id];
      saveIds(storageKey, next);
      return { found: next };
    }),
  markRead: (id) =>
    set((state) => {
      if (!state.found.includes(id) || state.read.includes(id)) return state;
      const read = [...state.read, id];
      saveIds(readKey, read);
      return { read };
    })
}));

export function useUnreadNotes() {
  return useMemories((state) =>
    notes.some((id) => state.found.includes(id) && !state.read.includes(id))
  );
}
