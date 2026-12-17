import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type { PublicCharacterDto } from "@my-wedding-invitation/shared";
import { getCharacters } from "../../api/client";
import { useInviteContext } from "../../hooks/useInviteContext";
import { useAudioStore } from "../../stores/useAudioStore";
import { mountGame } from "../../game/mountGame";
import type {
  GameInstance,
  InteractionTarget,
  MoveVector,
  StoryPov
} from "../../game/types";
import GameHud from "./GameHud";

const MAX_GAME_GUESTS = 25;
const NPC_FETCH_TIMEOUT_MS = 5000;

type GameStageProps = {
  pov: StoryPov;
  homeTo: string;
  onSwitchPov: () => void;
};

type NpcsFetchState = {
  token: string;
  guests: PublicCharacterDto[];
};

const GameStage = ({ pov, homeTo, onSwitchPov }: GameStageProps) => {
  const { t } = useTranslation();
  const { guest, token } = useInviteContext();
  const isMuted = useAudioStore((state) => state.isMuted);
  const [npcsState, setNpcsState] = useState<NpcsFetchState | null>(null);
  const [chapter, setChapter] = useState(1);
  const [activeInteraction, setActiveInteraction] =
    useState<InteractionTarget | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const stageHeadingRef = useRef<HTMLHeadingElement>(null);
  const gameRef = useRef<GameInstance | null>(null);
  const isMutedRef = useRef(isMuted);

  const isLoadingNpcs = npcsState?.token !== token;
  const guestNpcs = npcsState?.token === token ? npcsState.guests : null;

  useEffect(() => {
    isMutedRef.current = isMuted;
    gameRef.current?.setMuted(isMuted);
  }, [isMuted]);

  useEffect(() => {
    const controller = new AbortController();
    let isCancelled = false;
    let hasSettled = false;

    const settle = (guests: PublicCharacterDto[]) => {
      if (isCancelled || hasSettled) return;
      hasSettled = true;
      window.clearTimeout(timeoutId);
      setNpcsState({ token, guests });
    };

    const timeoutId = window.setTimeout(() => {
      controller.abort();
      settle([]);
    }, NPC_FETCH_TIMEOUT_MS);

    getCharacters(token, MAX_GAME_GUESTS, controller.signal)
      .then((res) => {
        settle(res.characters);
      })
      .catch(() => {
        // Degrade gracefully so a failed or timed-out NPC fetch never prevents playing the story
        settle([]);
      });

    return () => {
      isCancelled = true;
      window.clearTimeout(timeoutId);
      controller.abort();
    };
  }, [token]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || guestNpcs === null) return;

    const instance = mountGame(container, {
      pov,
      guestName: guest.name,
      guestNpcs,
      isMuted: isMutedRef.current,
      callbacks: {
        onChapterChanged: (nextChapter) => setChapter(nextChapter),
        onInteractionChanged: (target) => setActiveInteraction(target)
      }
    });
    gameRef.current = instance;

    return () => {
      instance.destroy();
      if (gameRef.current === instance) {
        gameRef.current = null;
      }
    };
  }, [pov, guest.name, guestNpcs]);

  useEffect(() => {
    if (isLoadingNpcs) return;

    const active = document.activeElement;
    const main = containerRef.current?.closest("main");
    if (
      active === null ||
      active === document.body ||
      (main !== null && active === main)
    ) {
      stageHeadingRef.current?.focus();
    }
  }, [isLoadingNpcs]);

  const handleMoveVectorChange = useCallback((vector: MoveVector) => {
    gameRef.current?.setMoveVector(vector);
  }, []);

  const handleInteract = useCallback(() => {
    gameRef.current?.triggerInteract();
  }, []);

  const povLabel =
    pov === "adrian" ? t("game.adrianPov") : t("game.josephinePov");
  const rsvpTo = guest.rsvp ? `${homeTo}/confirmed` : `${homeTo}/details#rsvp`;

  return (
    <div className="relative mx-auto flex h-[calc(100dvh-3.5rem)] w-full max-w-md flex-col overflow-hidden bg-night text-surface">
      {/* Dedicated Canvas Mount Container (ADR 0003) — Phaser owns its children */}
      <div ref={containerRef} className="absolute inset-0 size-full" />

      {isLoadingNpcs ? (
        <div className="relative z-10 flex flex-1 items-center justify-center px-6 text-center">
          <p role="status" className="text-sm text-surface/80">
            {t("game.loadingWorld")}
          </p>
        </div>
      ) : (
        <>
          <h1
            ref={stageHeadingRef}
            tabIndex={-1}
            className="sr-only focus:outline-none"
          >
            {t("game.stageHeading", { pov: povLabel, number: chapter })}
          </h1>

          <GameHud
            chapter={chapter}
            activeInteraction={activeInteraction}
            rsvpTo={rsvpTo}
            onMoveVectorChange={handleMoveVectorChange}
            onInteract={handleInteract}
            onSwitchPov={onSwitchPov}
          />
        </>
      )}
    </div>
  );
};

export default GameStage;
