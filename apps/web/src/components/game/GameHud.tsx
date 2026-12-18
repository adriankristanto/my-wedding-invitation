import { useUnreadNotes } from "../../stores/useMemories";
import { useTranslation } from "react-i18next";
import { ArrowLeft, Mail } from "lucide-react";
import type { InteractionTarget, MoveVector } from "../../game/types";
import { isDatingChapter } from "../../game/worldConfig";
import VirtualJoystick from "./VirtualJoystick";

type GameHudProps = {
  chapter: number;
  activeInteraction: InteractionTarget | null;
  onQuit: () => void;
  onMemories: () => void;
  paused: boolean;
  onMoveVectorChange: (vector: MoveVector) => void;
  onInteract: () => void;
  onSwitchPov: () => void;
};

const SparkleIcon = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinejoin="round"
    aria-hidden="true"
    className="size-3.5 min-[390px]:size-4"
  >
    <path d="M12 3C12.8 8.2 15.8 11.2 21 12C15.8 12.8 12.8 15.8 12 21C11.2 15.8 8.2 12.8 3 12C8.2 11.2 11.2 8.2 12 3Z" />
  </svg>
);

const SpeechBubbleIcon = ({ filled }: { filled: boolean }) => (
  <svg
    viewBox="0 0 36 32"
    aria-hidden="true"
    className="size-6 min-[390px]:size-7"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
  >
    <path
      d="M18 3C9.716 3 3 8.596 3 15.5C3 18.67 4.415 21.564 6.75 23.765L5 29L11.24 26.58C13.31 27.492 15.598 28 18 28C26.284 28 33 22.404 33 15.5C33 8.596 26.284 3 18 3Z"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth={filled ? "0" : "2.5"}
      strokeLinejoin="round"
    />
    <circle
      cx="12"
      cy="15.5"
      r="2"
      fill={filled ? "#2f2f41" : "currentColor"}
    />
    <circle
      cx="18"
      cy="15.5"
      r="2"
      fill={filled ? "#2f2f41" : "currentColor"}
    />
    <circle
      cx="24"
      cy="15.5"
      r="2"
      fill={filled ? "#2f2f41" : "currentColor"}
    />
  </svg>
);

const GameHud = ({
  chapter,
  activeInteraction,
  onQuit,
  onMemories,
  paused,
  onMoveVectorChange,
  onInteract,
  onSwitchPov
}: GameHudProps) => {
  const { t } = useTranslation();

  const unread = useUnreadNotes();
  const isDating = isDatingChapter(chapter);
  const canInteract = activeInteraction !== null;

  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between">
      {/* Top Bar: Switch POV chip + Figma Chapter Island */}
      <div className="relative flex items-start justify-center">
        <button
          type="button"
          onClick={onSwitchPov}
          aria-label={t("game.switchPovCta")}
          className="pointer-events-auto absolute top-2 left-2.5 inline-flex cursor-pointer items-center gap-1 rounded-full border border-surface/35 bg-ink/80 p-1.5 text-[11px] font-bold text-surface backdrop-blur-xs transition-colors hover:bg-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rosegold min-[400px]:left-3 min-[400px]:px-2.5 min-[400px]:py-1"
        >
          <ArrowLeft aria-hidden="true" className="size-3.5" />
          <span className="hidden min-[400px]:inline">
            {t("game.switchPovCta")}
          </span>
        </button>

        {/* Chapter Island — dark for Chapters 1–2, warm dating gradient for Chapters 3–5 */}
        <div
          data-dating={isDating ? "true" : "false"}
          aria-live="polite"
          className={`rounded-b-2xl px-5 py-1.5 text-[11px] font-extrabold tracking-[0.2em] uppercase shadow-md transition-colors duration-300 min-[390px]:px-7 ${
            isDating
              ? "bg-linear-to-r from-[#ffac8c] to-[#fdecd2] text-[#6b341c]"
              : "bg-ink text-surface"
          }`}
        >
          {t("game.chapterLabel", { number: chapter })}
        </div>
      </div>

      {/* Bottom HUD: Analog Joystick + Our Memories / RSVP pills + Interact button */}
      <div className="flex items-end justify-between gap-1.5 px-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] min-[390px]:gap-2.5 min-[390px]:px-3 min-[390px]:pb-[max(0.875rem,env(safe-area-inset-bottom))]">
        {/* Analog Virtual Joystick (bottom-left) */}
        {/* Release pointer capture when a cutscene interrupts a drag. */}
        <VirtualJoystick key={String(paused)} onChange={onMoveVectorChange} />

        {/* Center Stacked Pills: Our Memories + RSVP */}
        <div className="pointer-events-auto flex min-w-0 flex-1 flex-col gap-1.5 min-[390px]:gap-2">
          <span hidden id="unread-GameHud">
            {t("game.unread")}
          </span>
          <button
            type="button"
            aria-describedby={unread ? "unread-GameHud" : undefined}
            onClick={onMemories}
            className="flex h-[37px] w-full cursor-pointer items-center justify-between gap-1 overflow-hidden rounded-full border-2 border-surface bg-[#f8f8fa]/90 pr-1 pl-2.5 text-[11px] font-extrabold text-ink shadow-md min-[390px]:h-11 min-[390px]:gap-2 min-[390px]:pr-1.5 min-[390px]:pl-3.5 min-[390px]:text-xs"
          >
            <span className="truncate">{t("game.ourMemories")}</span>
            <span className="relative flex size-6 shrink-0 items-center justify-center rounded-full bg-surface text-ink shadow-xs min-[390px]:size-7">
              <SparkleIcon />
              {unread && (
                <span className="absolute right-0 top-0 size-2.5 rounded-full border border-white bg-[#cc4539]" />
              )}
            </span>
          </button>

          <button
            type="button"
            onClick={onQuit}
            className="flex h-[37px] w-full cursor-pointer items-center justify-between gap-1 overflow-hidden rounded-full border-2 border-surface bg-[#f8f8fa]/95 pr-1 pl-2.5 text-[11px] font-extrabold text-ink shadow-md transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rosegold min-[390px]:h-11 min-[390px]:gap-2 min-[390px]:pr-1.5 min-[390px]:pl-3.5 min-[390px]:text-xs"
          >
            <span className="truncate">{t("game.rsvp")}</span>
            <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-surface text-ink shadow-xs min-[390px]:size-7">
              <Mail
                aria-hidden="true"
                className="size-3.5 min-[390px]:size-4"
              />
            </span>
          </button>
        </div>

        {/* Interact Button (bottom-right) */}
        <button
          type="button"
          aria-keyshortcuts="E"
          disabled={!canInteract}
          onClick={onInteract}
          className={`pointer-events-auto flex size-20 shrink-0 flex-col items-center justify-center gap-0.5 rounded-[20px] border-2 px-1 text-center shadow-lg transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rosegold min-[390px]:size-24 min-[390px]:gap-1 min-[390px]:rounded-[22px] min-[390px]:px-1.5 ${
            canInteract
              ? "cursor-pointer border-surface bg-[#2f2f41] text-surface hover:bg-ink"
              : "cursor-not-allowed border-[#b8b8c0] bg-surface/90 text-[#8a8a96]"
          }`}
        >
          <SpeechBubbleIcon filled={canInteract} />
          <span className="text-[10px] leading-tight font-extrabold min-[390px]:text-[11px]">
            {canInteract ? t("game.interact") : t("game.noInteraction")}
          </span>
        </button>
      </div>
    </div>
  );
};

export default GameHud;
