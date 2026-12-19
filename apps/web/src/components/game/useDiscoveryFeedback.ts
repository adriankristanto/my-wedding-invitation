import { useCallback, useEffect, useState } from "react";
import { cue } from "../../audio/sound";
import type { Memory, Note } from "../../game/story";
import { useMemories } from "../../stores/useMemories";

// Map origins are fractions of the visible canvas. Dialog artwork is measured
// in viewport pixels before the native dialog closes.
export type Delivery =
  | {
      kind: "story";
      ids: readonly [Note, ...Note[]];
      origin?: { x: number; y: number };
    }
  | {
      kind: "collectible";
      ids: readonly [Memory];
      source?: DOMRect;
      art: string;
    };

export type StoryAlert = { ids: readonly Note[]; hint: boolean; time: number };

export function useDiscoveryFeedback() {
  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [highlight, setHighlight] = useState<Delivery>();
  const [story, setStory] = useState<StoryAlert>();

  const unlockStories = useCallback(
    (ids: readonly Note[], origin?: { x: number; y: number }) => {
      const { found, unlock } = useMemories.getState();
      const [first, ...rest] = ids.filter((id) => !found.includes(id));
      if (!first) return;
      const fresh: [Note, ...Note[]] = [first, ...rest];
      fresh.forEach(unlock);
      setDeliveries((list) => [...list, { kind: "story", ids: fresh, origin }]);
    },
    []
  );

  function collect(id: Memory, art: string, source?: DOMRect) {
    // The dialog can interrupt an earlier flight. Its own artwork goes first.
    setDeliveries((list) => [
      { kind: "collectible", ids: [id], art, source },
      ...list
    ]);
  }

  const arrive = useCallback((delivery: Delivery) => {
    setDeliveries((list) => list.filter((item) => item !== delivery));
    setHighlight(delivery);
    if (delivery.kind !== "story") return;
    const time = performance.now();
    const hint = !!delivery.origin && !useMemories.getState().hintSeen;
    // Josephine's two office objects can be passed less than half a second apart.
    setStory((previous) => {
      if (
        previous &&
        delivery.ids.length === 1 &&
        time - previous.time < 1400 &&
        previous.ids.at(-1) !== delivery.ids[0]
      ) {
        return {
          ids: [...previous.ids.slice(-1), ...delivery.ids],
          hint: previous.hint || hint,
          time
        };
      }
      return { ids: delivery.ids, hint, time };
    });
  }, []);

  useEffect(() => {
    if (!highlight) return;
    if (highlight.kind === "story") cue("story");
    const timer = window.setTimeout(() => setHighlight(undefined), 1280);
    return () => window.clearTimeout(timer);
  }, [highlight]);

  const dismissStory = useCallback(() => setStory(undefined), []);

  function clearFeedback() {
    setDeliveries([]);
    setHighlight(undefined);
    setStory(undefined);
  }
  return {
    unlockStories,
    collect,
    clearFeedback,
    deliveries,
    highlight,
    story,
    dismissStory,
    arrive
  };
}
