import { useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import { useInviteContext } from "../hooks/useInviteContext";
import { prefetchGameEngine } from "../game/mountGame";
import type { StoryPov } from "../game/types";
import PovSelectionScreen from "../components/game/PovSelectionScreen";
import GameStage from "../components/game/GameStage";

// narrow the string type to the union of valid POVs if the result is true
const isStoryPov = (value: string | null): value is StoryPov =>
  value === "adrian" || value === "josephine";

const PlayPage = () => {
  const { token } = useInviteContext();
  const [searchParams, setSearchParams] = useSearchParams();

  const rawPov = searchParams.get("pov");
  const activePov: StoryPov | null = isStoryPov(rawPov) ? rawPov : null;

  const [selectedPov, setSelectedPov] = useState<StoryPov>(
    () => activePov ?? "adrian"
  );
  const [restoreSelectionFocus, setRestoreSelectionFocus] = useState(false);

  const homeTo = `/i/${encodeURIComponent(token)}`;

  useEffect(() => {
    if (activePov === null) prefetchGameEngine();
  }, [activePov]);

  const handleStart = () => {
    setRestoreSelectionFocus(true);
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set("pov", selectedPov);
      return next;
    });
  };

  const handleSwitchPov = () => {
    // If the guest ever jumps between ?pov=adrian and ?pov=josephine via browser history (Back/Forward) while PlayPage stays mounted, selectedPov could still hold the old value while activePov comes from the URL.
    if (activePov) {
      setSelectedPov(activePov);
    }
    setRestoreSelectionFocus(true);
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.delete("pov");
      return next;
    });
  };

  if (activePov !== null) {
    return (
      <GameStage
        key={JSON.stringify([token, activePov])}
        pov={activePov}
        homeTo={homeTo}
        onSwitchPov={handleSwitchPov}
      />
    );
  }

  return (
    <PovSelectionScreen
      selectedPov={selectedPov}
      homeTo={homeTo}
      autoFocusSelected={restoreSelectionFocus}
      onSelectPov={setSelectedPov}
      onStart={handleStart}
    />
  );
};

export default PlayPage;
