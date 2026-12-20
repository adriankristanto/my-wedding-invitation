import { createStore } from "zustand/vanilla";

const marker = "wedding.reset";

function roundNumber(value: string | null | undefined) {
  const n = Number(value);
  return Number.isSafeInteger(n) && n > 0 && String(n) === value ? n : 0;
}

function storedRound() {
  const saved = localStorage.getItem(marker);
  // Keep progress from the original beta2 link.
  return saved === "beta2" ? 2 : roundNumber(saved);
}

function keysFor(round: number) {
  const suffix = round ? `.beta${round}` : "";
  return {
    language: "wedding.language" + suffix,
    walkthrough: "wedding.walkthrough.v1" + suffix,
    discoveries: "wedding.discoveries.v1" + suffix,
    readCollectibles: "wedding.readCollectibles.v1" + suffix,
    sparkleHintSeen: "wedding.sparkleHintSeen.v1" + suffix,
    readNotes: "wedding.readNotes.v1" + suffix
  };
}

export const experienceKeys = createStore(() => {
  try {
    return keysFor(storedRound());
  } catch {
    return keysFor(0);
  }
});

// An old tab can keep playing in memory. Don't let its storage event
// handler merge previous discoveries back into the keys we just removed.
export function saveExperienceValue(key: string, value: string) {
  try {
    if (!Object.values(keysFor(storedRound())).includes(key)) return false;
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function advanceRound(requested: number) {
  const previous = storedRound();
  const next = Math.max(previous, requested);
  // Persist the switch first. If the write fails, keep all existing progress.
  if (next > previous) localStorage.setItem(marker, String(next));

  // Adopt a newer round from another tab without reloading the same round.
  const keys = keysFor(next);
  if (experienceKeys.getState().discoveries !== keys.discoveries)
    experienceKeys.setState(keys, true);

  if (next > previous) {
    for (const key of Object.values(keysFor(previous)))
      localStorage.removeItem(key);
  }
}

export async function applyExperienceReset(
  params: URLSearchParams,
  signal?: AbortSignal
) {
  const resets = params.getAll("reset");
  const requested = roundNumber(resets[0]);
  if (resets.length !== 1 || !requested || signal?.aborted) return;

  try {
    // Serialize the read/compare/write when two links open together.
    if (navigator.locks) {
      await navigator.locks.request(marker, { signal }, () =>
        advanceRound(requested)
      );
    } else {
      advanceRound(requested);
    }
  } catch {
    // A cancelled navigation or unavailable browser storage must not block entry.
  }
}
