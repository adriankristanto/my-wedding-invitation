import { createStore } from "zustand/vanilla";

const legacyMarker = "wedding.reset";
const prefix = legacyMarker + ".";

function roundNumber(value: string | null | undefined) {
  const n = Number(value);
  return Number.isSafeInteger(n) && n > 0 && String(n) === value ? n : 0;
}

// Separate keys let concurrent tabs publish different numbers without
// overwriting each other, even when Web Locks are unavailable.
function savedRounds() {
  const saved = localStorage.getItem(legacyMarker);
  const legacy = saved === "beta2" ? 2 : roundNumber(saved);
  const rounds = [legacy];
  for (const key of Object.keys(localStorage)) {
    if (!key.startsWith(prefix)) continue;
    const round = roundNumber(key.slice(prefix.length));
    if (round) rounds.push(round);
  }
  return { legacy, rounds, highest: Math.max(...rounds) };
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
    return keysFor(savedRounds().highest);
  } catch {
    return keysFor(0);
  }
});

export function isExperienceOutdated() {
  try {
    return (
      experienceKeys.getState().discoveries !==
      keysFor(savedRounds().highest).discoveries
    );
  } catch {
    return false;
  }
}

export function watchExperienceChanges(check: () => void) {
  function onStorage(event: StorageEvent) {
    if (
      event.key === null ||
      event.key === legacyMarker ||
      event.key.startsWith(prefix)
    )
      check();
  }
  window.addEventListener("storage", onStorage);
  window.addEventListener("pageshow", check);
  document.addEventListener("visibilitychange", check);
  const unsubscribe = experienceKeys.subscribe(check);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener("pageshow", check);
    document.removeEventListener("visibilitychange", check);
    unsubscribe();
  };
}

// An old tab can keep playing in memory. Don't let its storage event
// handler merge previous discoveries back into the keys we just removed.
export function saveExperienceValue(key: string, value: string) {
  try {
    if (!Object.values(keysFor(savedRounds().highest)).includes(key))
      return false;
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export function applyExperienceReset(params: URLSearchParams) {
  const resets = params.getAll("reset");
  const requested = roundNumber(resets[0]);
  if (resets.length !== 1 || !requested) return "invalid";

  try {
    if (requested > savedRounds().highest) {
      localStorage.setItem(prefix + requested, "1");
    }
    // Another tab may have advanced between the first read and our write.
    const { legacy, rounds, highest } = savedRounds();
    if (highest < requested) return "failed";
    const keys = keysFor(highest);
    if (experienceKeys.getState().discoveries !== keys.discoveries)
      experienceKeys.setState(keys, true);

    // Never delete a higher marker. Cleanup is optional once the new
    // marker is durable, even if the browser later blocks removal.
    try {
      for (const round of rounds) {
        if (round >= highest) continue;
        for (const key of Object.values(keysFor(round)))
          localStorage.removeItem(key);
        if (round) localStorage.removeItem(prefix + round);
      }
      if (legacy && legacy < highest) localStorage.removeItem(legacyMarker);
    } catch {
      // The active round no longer reads any of these keys.
    }
    return "complete";
  } catch {
    return "failed";
  }
}
