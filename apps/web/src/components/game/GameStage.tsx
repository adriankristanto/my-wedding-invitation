import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { useTranslation } from "react-i18next";
import type { PublicCharacterDto } from "@my-wedding-invitation/shared";
import { getCharacters } from "../../api/client";
import { useInviteContext } from "../../hooks/useInviteContext";
import { useAudioStore } from "../../stores/useAudioStore";
import { mountGame } from "../../game/mountGame";
import type { GameInstance, StoryPov } from "../../game/types";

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
    // this is needed to handle the result; AbortController can cancel the fetch, but it doesn't cancel successful response during cleanup
    let isCancelled = false;
    // without hasSettled, it is possible for the fetch to error out (calling settle once), then the timeout will also fire and call settle (second time) -> this results in a state update for the guest npc twice -> destroying the game and mounting it twice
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
        onChapterChanged: (nextChapter) => setChapter(nextChapter)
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

    // if the guest is active on something else, e.g., the volume menu, we don't want to steal focus from them; only focus the heading if the guest is already on the page and not on some other element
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

  const povLabel =
    pov === "adrian" ? t("game.adrianPov") : t("game.josephinePov");

  return (
    <div className="relative mx-auto flex w-full max-w-md flex-1 flex-col bg-night text-surface">
      {/* Top Chapter Banner */}
      <div className="flex justify-center">
        <div className="rounded-b-xl bg-ink px-6 py-1.5 text-[11px] font-extrabold tracking-[0.2em] text-surface uppercase shadow-md">
          {t("game.chapterLabel", { number: chapter })}
        </div>
      </div>

      {/* Dedicated Canvas Mount Container (ADR 0003) */}
      <div
        ref={containerRef}
        className="relative flex flex-1 flex-col items-center justify-center px-6 py-10 text-center"
      >
        {isLoadingNpcs ? (
          <p role="status" className="text-sm text-surface/80">
            {t("game.loadingWorld")}
          </p>
        ) : (
          <div className="w-full max-w-xs rounded-3xl border border-surface/20 bg-ink/85 p-6 shadow-xl">
            <h1
              ref={stageHeadingRef}
              tabIndex={-1}
              className="font-display text-2xl text-surface focus:outline-none"
            >
              {t("game.stagePreviewTitle", { pov: povLabel })}
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-surface/80">
              {t("game.stagePreviewBody", { count: guestNpcs?.length ?? 0 })}
            </p>
            <div className="mt-6 flex flex-col gap-3">
              <button
                type="button"
                onClick={onSwitchPov}
                className="w-full cursor-pointer rounded-2xl border-2 border-surface bg-surface px-5 py-3 text-xs font-extrabold tracking-[0.14em] text-ink uppercase transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rosegold"
              >
                {t("game.switchPovCta")}
              </button>
              <Link
                to={homeTo}
                className="block w-full rounded-2xl border-2 border-surface/70 px-5 py-3 text-center text-xs font-bold tracking-wider text-surface transition-colors hover:bg-surface/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rosegold"
              >
                {t("errors.backHome")}
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default GameStage;
