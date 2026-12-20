import { useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import { useInviteContext } from "../hooks/useInviteContext";
import { prefetchGameEngine } from "../game/mountGame";
import type { StoryPov } from "../game/types";
import PovSelectionScreen from "../components/game/PovSelectionScreen";
import GameStage from "../components/game/GameStage";
import { storyPovFromQuery } from "../invitePaths";

const PlayPage = () => {
  const { token, paths } = useInviteContext();
  const [searchParams, setSearchParams] = useSearchParams();

  const activePov = storyPovFromQuery(searchParams);

  const [selectedPov, setSelectedPov] = useState<StoryPov>(
    () => activePov ?? "adrian"
  );
  const [restoreSelectionFocus, setRestoreSelectionFocus] = useState(false);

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
        onSwitchPov={handleSwitchPov}
      />
    );
  }

  return (
    <PovSelectionScreen
      selectedPov={selectedPov}
      homeTo={paths.home}
      autoFocusSelected={restoreSelectionFocus}
      onSelectPov={setSelectedPov}
      onStart={handleStart}
    />
  );
};

export default PlayPage;
