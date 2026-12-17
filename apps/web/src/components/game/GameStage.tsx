import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router";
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

type EngineLoadState = {
  key: string;
  status: "ready" | "error";
};

const GameStage = ({ pov, homeTo, onSwitchPov }: GameStageProps) => {
  const { t } = useTranslation();
  const { guest, token } = useInviteContext();
  const isMuted = useAudioStore((state) => state.isMuted);
  const [npcsState, setNpcsState] = useState<NpcsFetchState | null>(null);
  const [mountAttempt, setMountAttempt] = useState(0);
  const [engineState, setEngineState] = useState<EngineLoadState | null>(null);
  const [chapter, setChapter] = useState(1);
  const [activeInteraction, setActiveInteraction] =
    useState<InteractionTarget | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const stageHeadingRef = useRef<HTMLHeadingElement>(null);
  const gameRef = useRef<GameInstance | null>(null);
  const isMutedRef = useRef(isMuted);

  const isLoadingNpcs = npcsState?.token !== token;
  const guestNpcs = npcsState?.token === token ? npcsState.guests : null;

  const mountKey = `${token}:${pov}:${mountAttempt}`;
  const isEngineReady =
    engineState?.key === mountKey && engineState.status === "ready";
  const hasEngineError =
    engineState?.key === mountKey && engineState.status === "error";
  const isPreparing = isLoadingNpcs || (!isEngineReady && !hasEngineError);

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

    let isActive = true;
    const currentMountKey = `${token}:${pov}:${mountAttempt}`;

    const instance = mountGame(container, {
      pov,
      guestName: guest.name,
      guestNpcs,
      isMuted: isMutedRef.current,
      callbacks: {
        onReady: () => {
          if (isActive) {
            setEngineState({ key: currentMountKey, status: "ready" });
          }
        },
        onLoadFailed: () => {
          if (isActive) {
            setEngineState({ key: currentMountKey, status: "error" });
          }
        },
        onChapterChanged: (nextChapter) => setChapter(nextChapter),
        onInteractionChanged: (target) => setActiveInteraction(target)
      }
    });
    gameRef.current = instance;

    return () => {
      isActive = false;
      instance.destroy();
      if (gameRef.current === instance) {
        gameRef.current = null;
      }
    };
  }, [token, pov, guest.name, guestNpcs, mountAttempt]);

  useEffect(() => {
    if (!isEngineReady) return;

    const active = document.activeElement;
    const main = containerRef.current?.closest("main");
    if (
      active === null ||
      active === document.body ||
      (main !== null && active === main)
    ) {
      stageHeadingRef.current?.focus();
    }
  }, [isEngineReady]);

  const handleMoveVectorChange = useCallback((vector: MoveVector) => {
    gameRef.current?.setMoveVector(vector);
  }, []);

  const handleInteract = useCallback(() => {
    gameRef.current?.triggerInteract();
  }, []);

  const handleRetryLoad = useCallback(() => {
    setMountAttempt((attempt) => attempt + 1);
  }, []);

  const povLabel =
    pov === "adrian" ? t("game.adrianPov") : t("game.josephinePov");
  const rsvpTo = guest.rsvp ? `${homeTo}/confirmed` : `${homeTo}/details#rsvp`;

  return (
    <div className="relative mx-auto flex h-[calc(100dvh-3.5rem)] w-full max-w-md flex-col overflow-hidden bg-night text-surface">
      {/* Dedicated Canvas Mount Container (ADR 0003) — Phaser owns its children */}
      <div
        ref={containerRef}
        className={`absolute inset-0 size-full ${hasEngineError ? "invisible" : ""}`}
      />

      {isPreparing && (
        <div className="relative z-10 flex flex-1 items-center justify-center bg-night/90 px-6 text-center">
          <p role="status" className="text-sm text-surface/80">
            {t("game.loadingWorld")}
          </p>
        </div>
      )}

      {hasEngineError && (
        <div
          role="alert"
          className="relative z-10 flex flex-1 flex-col items-center justify-center bg-night px-6 text-center"
        >
          <div className="w-full max-w-xs rounded-3xl border border-surface/20 bg-ink p-6 shadow-xl">
            <h1 className="font-display text-xl text-surface">
              {t("game.loadErrorTitle")}
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-surface/80">
              {t("game.loadErrorMessage")}
            </p>
            <div className="mt-6 flex flex-col gap-3">
              <button
                type="button"
                onClick={handleRetryLoad}
                className="w-full cursor-pointer rounded-2xl border-2 border-surface bg-surface px-5 py-3 text-xs font-extrabold tracking-[0.14em] text-ink uppercase transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rosegold"
              >
                {t("game.retryCta")}
              </button>
              <button
                type="button"
                onClick={onSwitchPov}
                className="w-full cursor-pointer rounded-2xl border-2 border-surface/70 px-5 py-3 text-xs font-bold tracking-wider text-surface transition-colors hover:bg-surface/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rosegold"
              >
                {t("game.switchPovCta")}
              </button>
              <Link
                to={homeTo}
                className="mt-1 text-xs font-bold tracking-wider text-surface/75 underline underline-offset-4 transition-colors hover:text-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rosegold"
              >
                {t("errors.backHome")}
              </Link>
            </div>
          </div>
        </div>
      )}

      {isEngineReady && (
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
