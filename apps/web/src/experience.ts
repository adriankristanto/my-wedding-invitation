import { createStore } from "zustand/vanilla";

const marker = "wedding.reset";
const round = "beta2";

function keysFor(suffix = "") {
  return {
    language: "wedding.language" + suffix,
    walkthrough: "wedding.walkthrough.v1" + suffix,
    discoveries: "wedding.discoveries.v1" + suffix,
    readCollectibles: "wedding.readCollectibles.v1" + suffix,
    sparkleHintSeen: "wedding.sparkleHintSeen.v1" + suffix,
    readNotes: "wedding.readNotes.v1" + suffix
  };
}

const original = keysFor();
const fresh = keysFor("." + round);

// Pin each tab to its own keys. An older game can merge its discoveries
// back into storage, but it cannot write into a new game after a reset.
export const experienceKeys = createStore(() => {
  try {
    if (localStorage.getItem(marker) === round) return fresh;
  } catch {
    // Storage is optional.
  }
  return original;
});

export function applyExperienceReset(params: URLSearchParams) {
  const resets = params.getAll("reset");
  if (resets.length !== 1 || resets[0] !== round) return;

  let firstVisit: boolean;
  try {
    // Persist the switch before removing anything. If storage is full or
    // blocked, leave the guest's progress intact.
    firstVisit = localStorage.getItem(marker) !== round;
    if (firstVisit) localStorage.setItem(marker, round);
  } catch {
    return;
  }

  // A second tab may have already started this round. Adopt its progress.
  experienceKeys.setState(fresh, true);
  if (firstVisit) {
    try {
      for (const key of Object.values(original)) localStorage.removeItem(key);
    } catch {
      // Old keys are no longer read even if cleanup fails.
    }
  }
}
