import type { GuideState } from "../../game/guide";
import { cue, dialogue, footstep, soundtrack } from "../../audio/sound";
import {
  useCallback,
  useLayoutEffect,
  useEffect,
  useRef,
  useState
} from "react";
import { Link } from "react-router";
import { useTranslation } from "react-i18next";
import type { PublicCharacterDto } from "@my-wedding-invitation/shared";
import { getCharacters } from "../../api/client";
import { useInviteContext } from "../../hooks/useInviteContext";
import { useAudioStore } from "../../stores/useAudioStore";
import { blocksGameKeyboard } from "../../game/keyboard";
import { mountGame } from "../../game/mountGame";
import type {
  GameInstance,
  GameLoadError,
  MapNotice,
  InteractionTarget,
  MoveVector,
  StoryPov
} from "../../game/types";
import { MAX_GAME_GUESTS } from "../../game/story";
import {
  useMemories,
  useSyncMemories,
  watchDiscoveries,
  type Discovery
} from "../../stores/useMemories";
import { GuestAvatar } from "./GuestAvatar";
import { avatarImageUrls } from "./avatarImageUrls";
import { FoundMemory } from "./StoryDialog";
import { MemoriesDialog } from "./MemoriesDialog";
import { GuestDialog, VideoCall, Proposal, QuitDialog } from "./StoryScenes";
import { useDiscoveryFeedback } from "./useDiscoveryFeedback";
import { mapArtwork } from "../../game/memoryArt";
import GameHud from "./GameHud";

type Overlay =
  | InteractionTarget
  | { kind: "memories"; initial?: Discovery }
  | { kind: "quit" };
const NPC_FETCH_TIMEOUT_MS = 5000;

type GameStageProps = {
  pov: StoryPov;
  onSwitchPov: () => void;
  onReload?: () => void;
};

type NpcsFetchState = {
  token: string;
  guests: PublicCharacterDto[];
};

type EngineLoadState =
  | { key: string; status: "ready" }
  | { key: string; status: "error"; reason: GameLoadError };

const GameStage = ({ pov, onSwitchPov, onReload }: GameStageProps) => {
  const { t } = useTranslation();
  const { guest, token, paths } = useInviteContext();
  useSyncMemories();
  const isMuted = useAudioStore((state) => state.isMuted);
  const [npcsState, setNpcsState] = useState<NpcsFetchState | null>(null);
  const [mountAttempt, setMountAttempt] = useState(0);
  const [engineState, setEngineState] = useState<EngineLoadState | null>(null);
  const [mapNotice, setMapNotice] = useState<MapNotice | null>(null);
  const [guide, setGuide] = useState<GuideState>({ active: false, step: null });
  const [chapter, setChapter] = useState(1);
  const [activeInteraction, setActiveInteraction] =
    useState<InteractionTarget | null>(null);

  const [overlay, setOverlay] = useState<Overlay | null>(null);
  const paused = overlay !== null;
  const {
    unlockStories,
    collect,
    clearFeedback,
    deliveries,
    highlight,
    story,
    dismissStory,
    arrive
  } = useDiscoveryFeedback();
  useEffect(() => {
    soundtrack("met");
    return () => soundtrack("forever");
  }, []);
  useEffect(() => {
    if (chapter === 5) {
      soundtrack("thread");
      return;
    }
    // Avoid restarting the music when hovering around the chapter boundary.
    const timer = window.setTimeout(() => soundtrack("met"), 1200);
    return () => window.clearTimeout(timer);
  }, [chapter]);
  useEffect(() => {
    if (!overlay) return;
    dialogue(true);
    return () => dialogue(false);
  }, [overlay]);
  const avatarsRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const stageHeadingRef = useRef<HTMLHeadingElement>(null);
  const gameRef = useRef<GameInstance | null>(null);
  const isMutedRef = useRef(isMuted);

  const isLoadingNpcs = npcsState?.token !== token;
  const guestNpcs = npcsState?.token === token ? npcsState.guests : null;

  const mountKey = `${token}:${pov}:${mountAttempt}`;
  const isEngineReady =
    engineState?.key === mountKey && engineState.status === "ready";
  const loadErrorReason: GameLoadError | null =
    engineState?.key === mountKey && engineState.status === "error"
      ? engineState.reason
      : null;
  const hasEngineError = loadErrorReason !== null;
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
    if (!container || guestNpcs === null || !avatarsRef.current) return;

    let isActive = true;
    const currentMountKey = `${token}:${pov}:${mountAttempt}`;

    const instance = mountGame(container, {
      pov,
      guestNpcs: avatarImageUrls(avatarsRef.current),
      watchDiscoveries,
      isMuted: isMutedRef.current,
      callbacks: {
        onGuide: (state) => {
          if (isActive) setGuide(state);
        },
        onReady: () => {
          if (isActive) {
            setEngineState({ key: currentMountKey, status: "ready" });
          }
        },
        onLoadFailed: (reason) => {
          if (isActive) {
            setEngineState({ key: currentMountKey, status: "error", reason });
          }
        },
        onMapNotice: (notice) => {
          if (isActive) setMapNotice(notice);
        },
        onFootstep: footstep,
        onChapterChanged: (nextChapter) => {
          if (isActive) setChapter(nextChapter);
        },
        onInteractionChanged: (target) => {
          if (isActive) setActiveInteraction(target);
        },
        onLoreUnlocked: (ids, origin) => {
          if (isActive) unlockStories(ids, origin);
        },
        onInteract: (target) => {
          if (!isActive) return;
          if (target.kind === "collectible") {
            const { found, unlock } = useMemories.getState();
            if (found.includes(target.id)) return;
            unlock(target.id);
            cue("chime");
          }
          if (target.kind === "npc") cue("guest");
          setOverlay(target);
        }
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
  }, [token, pov, guestNpcs, mountAttempt, unlockStories]);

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

  useLayoutEffect(() => {
    if (!isEngineReady || !paused) return;
    const instance = gameRef.current;
    instance?.pause();
    return () => instance?.resume();
  }, [paused, isEngineReady]);

  useEffect(() => {
    if (!isEngineReady || overlay) return;
    const interact = (event: KeyboardEvent) => {
      if (
        event.repeat ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.defaultPrevented
      )
        return;
      if (blocksGameKeyboard(event.target)) return;
      if (event.code === "KeyE") gameRef.current?.triggerInteract();
    };
    window.addEventListener("keydown", interact);
    return () => window.removeEventListener("keydown", interact);
  }, [isEngineReady, overlay]);

  const guideCovered = !!(overlay || mapNotice || story || deliveries.length);
  useLayoutEffect(() => {
    if (isEngineReady)
      gameRef.current?.guide(guideCovered ? "covered" : "uncovered");
  }, [isEngineReady, guideCovered]);

  const close = () => setOverlay(null);
  const openMemories = (initial?: Discovery) => {
    gameRef.current?.guide("memories");
    cue("book");
    clearFeedback();
    setOverlay({ kind: "memories", initial });
  };
  const speaker =
    overlay?.kind === "npc" ? guestNpcs?.[overlay.index] : undefined;
  const handleMoveVectorChange = useCallback((vector: MoveVector) => {
    gameRef.current?.setMoveVector(vector);
  }, []);

  const handleInteract = useCallback(() => {
    gameRef.current?.triggerInteract();
  }, []);

  const handleRetryLoad = useCallback(() => {
    setMountAttempt((attempt) => attempt + 1);
  }, []);

  const handleReloadPage = useCallback(() => {
    if (onReload) {
      onReload();
    } else {
      window.location.reload();
    }
  }, [onReload]);

  const povLabel =
    pov === "adrian" ? t("game.adrianPov") : t("game.josephinePov");
  const rsvpTo = guest.rsvp ? paths.confirmed : `${paths.details}#rsvp`;

  return (
    <div className="relative mx-auto flex h-[calc(100dvh-3.5rem)] w-full max-w-md flex-col overflow-hidden bg-night text-surface">
      <div hidden ref={avatarsRef}>
        {guestNpcs?.map((npc, index) => (
          <GuestAvatar key={index} guest={npc} />
        ))}
      </div>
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

      {loadErrorReason !== null && (
        <div
          role="alert"
          className="relative z-10 flex min-h-0 flex-1 flex-col items-center overflow-y-auto bg-night px-6 py-4 text-center"
        >
          <div className="my-auto w-full max-w-xs shrink-0 rounded-3xl border border-surface/20 bg-ink p-6 shadow-xl">
            <h1 className="font-display text-xl text-surface">
              {loadErrorReason === "unsupported"
                ? t("game.unsupportedTitle")
                : t("game.loadErrorTitle")}
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-surface/80">
              {loadErrorReason === "unsupported"
                ? t("game.unsupportedMessage")
                : loadErrorReason === "engine"
                  ? t("game.engineErrorMessage")
                  : t("game.loadErrorMessage")}
            </p>
            <div className="mt-6 flex flex-col gap-3">
              {loadErrorReason === "assets" && (
                <button
                  type="button"
                  onClick={handleRetryLoad}
                  className="w-full cursor-pointer rounded-2xl border-2 border-surface bg-surface px-5 py-3 text-xs font-extrabold tracking-[0.14em] text-ink uppercase transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rosegold"
                >
                  {t("game.retryCta")}
                </button>
              )}
              {loadErrorReason === "engine" && (
                <button
                  type="button"
                  onClick={handleReloadPage}
                  className="w-full cursor-pointer rounded-2xl border-2 border-surface bg-surface px-5 py-3 text-xs font-extrabold tracking-[0.14em] text-ink uppercase transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rosegold"
                >
                  {t("game.reloadCta")}
                </button>
              )}
              {loadErrorReason === "unsupported" ? (
                <Link
                  to={rsvpTo}
                  className="block w-full rounded-2xl border-2 border-surface bg-surface px-5 py-3 text-center text-xs font-extrabold tracking-[0.14em] text-ink uppercase transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rosegold"
                >
                  {t("game.goToRsvpCta")}
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={onSwitchPov}
                  className="w-full cursor-pointer rounded-2xl border-2 border-surface/70 px-5 py-3 text-xs font-bold tracking-wider text-surface transition-colors hover:bg-surface/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rosegold"
                >
                  {t("game.switchPovCta")}
                </button>
              )}
              <Link
                to={paths.home}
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
            guide={guideCovered ? { active: guide.active, step: null } : guide}
            onToggleGuide={() =>
              gameRef.current?.guide(guide.active ? "skip" : "replay")
            }
            pov={pov}
            chapter={chapter}
            activeInteraction={activeInteraction}
            paused={paused}
            onMemories={openMemories}
            deliveries={deliveries}
            held={overlay?.kind === "collectible" ? overlay.id : undefined}
            highlight={highlight}
            story={story}
            onDismissStory={dismissStory}
            onArrive={arrive}
            onQuit={() => setOverlay({ kind: "quit" })}
            onMoveVectorChange={handleMoveVectorChange}
            onInteract={handleInteract}
            onSwitchPov={onSwitchPov}
          />
          {mapNotice && !overlay && (
            <div className="absolute inset-x-4 top-16 z-10 mx-auto flex w-fit max-w-full items-center gap-3 rounded-2xl bg-night/95 px-4 py-2 text-sm text-white">
              <span role="status">
                {mapNotice.status === "loading"
                  ? t("game.loadingMap")
                  : t("game.mapFailed")}
              </span>
              {mapNotice.status === "failed" && (
                <button
                  type="button"
                  onClick={mapNotice.retry}
                  className="min-h-11 rounded-full border px-4 font-semibold"
                >
                  {t("game.retryCta")}
                </button>
              )}
            </div>
          )}
          {overlay?.kind === "collectible" && (
            <FoundMemory
              id={overlay.id}
              pov={pov}
              onRead={() => openMemories(overlay.id)}
              onClose={(source) => {
                collect(overlay.id, mapArtwork(overlay.id, pov), source);
                close();
              }}
            />
          )}
          {overlay?.kind === "memories" && (
            <MemoriesDialog
              initial={overlay.initial}
              pov={pov}
              guests={guestNpcs ?? []}
              onClose={close}
            />
          )}
          {overlay?.kind === "quit" && (
            <QuitDialog rsvpTo={rsvpTo} onClose={close} />
          )}
          {overlay?.kind === "video-call" && (
            <VideoCall
              onReceive={() => {
                overlay.onReceive();
                unlockStories(["twoNewYears"]);
              }}
              onClose={close}
            />
          )}
          {overlay?.kind === "proposal" && (
            <Proposal rsvpTo={rsvpTo} onClose={close} />
          )}
          {speaker && <GuestDialog guest={speaker} onClose={close} />}
        </>
      )}
    </div>
  );
};

export default GameStage;
