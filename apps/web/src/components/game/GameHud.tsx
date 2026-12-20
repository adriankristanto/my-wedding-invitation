import type { GuideState } from "../../game/guide";
import type { StoryPov } from "../../game/types";
import { wedding } from "../../wedding";
import { useRef } from "react";
import { useInviteContext } from "../../hooks/useInviteContext";
import { DiscoveryFlight, StoryNotice } from "./DiscoveryFeedback";
import type { Delivery, StoryAlert } from "./useDiscoveryFeedback";
import { useUnread, type Discovery } from "../../stores/useMemories";
import { useTranslation } from "react-i18next";
import { ArrowLeft, CircleHelp } from "lucide-react";
import memoriesIcon from "../../assets/game/memories.svg";
import rsvpIcon from "../../assets/game/rsvp.svg";
import type { InteractionTarget, MoveVector } from "../../game/types";
import { isDatingChapter } from "../../game/worldConfig";
import VirtualJoystick from "./VirtualJoystick";

type GameHudProps = {
  guide: GuideState;
  onToggleGuide: () => void;
  pov: StoryPov;
  chapter: number;
  activeInteraction: InteractionTarget | null;
  onQuit: () => void;
  onMemories: (initial?: Discovery) => void;
  deliveries: Delivery[];
  held?: Discovery;
  highlight?: Delivery;
  story?: StoryAlert;
  onDismissStory: () => void;
  onArrive: (delivery: Delivery) => void;
  paused: boolean;
  onMoveVectorChange: (vector: MoveVector) => void;
  onInteract: () => void;
  onSwitchPov: () => void;
};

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
  guide,
  onToggleGuide,
  pov,
  chapter,
  activeInteraction,
  onQuit,
  onMemories,
  deliveries,
  held,
  highlight,
  story,
  onDismissStory,
  onArrive,
  paused,
  onMoveVectorChange,
  onInteract,
  onSwitchPov
}: GameHudProps) => {
  const { t } = useTranslation();

  const { setGameNoticeHost } = useInviteContext();
  const badge = useRef<HTMLSpanElement>(null);
  const unread = useUnread();
  const count = unread.filter(
    (id) =>
      id !== held &&
      !deliveries.some((item) => item.ids.some((pending) => pending === id))
  ).length;
  const visibleNotes = story?.ids.filter((id) => unread.includes(id));
  const isDating = isDatingChapter(chapter);
  const canInteract = activeInteraction !== null;
  const { step } = guide;
  const highlightInteract =
    step === "npc"
      ? activeInteraction?.kind === "npc"
      : step === "camera" || step === "collectible"
        ? activeInteraction?.kind === "collectible"
        : (step === "partner" || step === "interact") &&
          activeInteraction?.kind === "proposal";
  const name = pov === "adrian" ? wedding.bride.first : wedding.groom.first;

  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between">
      {!paused && deliveries[0] && (
        <DiscoveryFlight
          delivery={deliveries[0]}
          destination={badge}
          onArrive={onArrive}
        />
      )}
      {/* Top Bar: Switch POV chip + Figma Chapter Island */}
      <div className="relative flex items-start justify-center">
        <button
          type="button"
          onClick={onSwitchPov}
          aria-label={t("game.switchPovCta")}
          className="tap-area press-icon pointer-events-auto absolute top-2 left-2.5 inline-flex cursor-pointer items-center gap-1 rounded-full border border-surface/35 bg-ink/80 p-1.5 text-[11px] font-bold text-surface backdrop-blur-xs transition-colors hover:bg-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rosegold min-[400px]:left-3 min-[400px]:px-2.5 min-[400px]:py-1"
        >
          <ArrowLeft aria-hidden="true" className="size-3.5" />
          <span className="hidden min-[400px]:inline">
            {t("game.switchPovCta")}
          </span>
        </button>

        <button
          type="button"
          onClick={onToggleGuide}
          aria-label={
            guide.active ? t("game.guide.skipLabel") : t("game.guide.replay")
          }
          className="pointer-events-auto press-icon absolute top-0 right-1 flex min-h-11 min-w-11 cursor-pointer items-center justify-center"
        >
          <span className="rounded-full border border-white/50 bg-ink/90 px-2 py-1.5 text-xs font-bold text-white shadow-sm">
            {guide.active ? (
              t("game.guide.skip")
            ) : (
              <CircleHelp aria-hidden="true" className="size-5" />
            )}
          </span>
        </button>
        <div
          role="status"
          className="game-guide absolute inset-x-2 top-12 flex justify-center"
        >
          {step && (
            <span className="rounded-2xl border border-white/50 bg-ink/95 px-4 py-2 text-center text-sm leading-snug font-semibold text-white shadow-lg">
              {step === "thread" ? (
                <>
                  <span className="motion-reduce:hidden">
                    {t("game.guide.thread", { name })}
                  </span>
                  <span className="hidden motion-reduce:inline">
                    {t("game.guide.arrow", { name })}
                  </span>
                </>
              ) : (
                t(`game.guide.${step}`, { name })
              )}
            </span>
          )}
        </div>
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

      <div className="mt-auto flex min-h-0 flex-col justify-end">
        <div aria-live="polite" className="story-anchor mx-4 mb-3 empty:hidden">
          {!paused && story && visibleNotes && visibleNotes.length > 0 && (
            <StoryNotice
              key={story.ids[0]}
              story={{ ...story, ids: visibleNotes }}
              onRead={onMemories}
              onDismiss={onDismissStory}
            />
          )}
        </div>
        {/* Let the controls and story notice determine the available space. */}
        <div ref={setGameNoticeHost} />
      </div>
      {/* Bottom HUD: Analog Joystick + Our Memories / RSVP pills + Interact button */}
      <div
        data-guide={step}
        className="hud-controls flex shrink-0 items-end justify-between gap-1.5 px-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] min-[390px]:gap-2.5 min-[390px]:px-3 min-[390px]:pb-[max(0.875rem,env(safe-area-inset-bottom))]"
      >
        {/* Analog Virtual Joystick (bottom-left) */}
        {/* Release pointer capture when a cutscene interrupts a drag. */}
        <VirtualJoystick key={String(paused)} onChange={onMoveVectorChange} />

        {/* Center Stacked Pills: Our Memories + RSVP */}
        <div className="pointer-events-auto flex min-w-0 flex-1 flex-col gap-1.5 min-[390px]:gap-2">
          <span hidden id="unread-GameHud">
            {t("game.unread", { total: count })}
          </span>
          <button
            type="button"
            aria-describedby={count ? "unread-GameHud" : undefined}
            onClick={() => onMemories()}
            className="tap-area press-hud relative flex h-[38px] w-full cursor-pointer items-center justify-between gap-1 rounded-full border-2 border-surface bg-[#f8f8fa]/90 pr-1 pl-2.5 text-[11px] font-extrabold text-ink shadow-md min-[390px]:h-11 min-[390px]:gap-2 min-[390px]:pr-1.5 min-[390px]:pl-3.5 min-[390px]:text-xs"
          >
            {highlight && (
              <span
                key={highlight.ids[0]}
                aria-hidden="true"
                className="memory-arrival pointer-events-none absolute -inset-0.5 rounded-full"
              />
            )}
            <span className="truncate">{t("game.ourMemories")}</span>
            <span className="relative size-6 shrink-0 rounded-full shadow-xs min-[390px]:size-7">
              <img src={memoriesIcon} alt="" className="size-full" />
              <span
                ref={badge}
                aria-hidden="true"
                className="absolute -top-2 -right-2 grid size-[22px] place-content-center"
              >
                {count > 0 && <span className="memory-count">{count}</span>}
              </span>
            </span>
          </button>

          <button
            type="button"
            onClick={onQuit}
            className="tap-area press-hud flex h-[38px] w-full cursor-pointer items-center justify-between gap-1 rounded-full border-2 border-surface bg-[#f8f8fa]/95 pr-1 pl-2.5 text-[11px] font-extrabold text-ink shadow-md transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rosegold min-[390px]:h-11 min-[390px]:gap-2 min-[390px]:pr-1.5 min-[390px]:pl-3.5 min-[390px]:text-xs"
          >
            <span className="truncate">{t("game.rsvp")}</span>
            <img
              src={rsvpIcon}
              alt=""
              className="size-6 shrink-0 rounded-full shadow-xs min-[390px]:size-7"
            />
          </button>
        </div>

        {/* Interact Button (bottom-right) */}
        <button
          type="button"
          aria-keyshortcuts="E"
          data-guided={highlightInteract}
          disabled={!canInteract}
          onClick={onInteract}
          className={`press-hud pointer-events-auto flex size-20 shrink-0 flex-col items-center justify-center gap-0.5 rounded-[20px] border-2 px-1 text-center shadow-lg transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rosegold min-[390px]:size-24 min-[390px]:gap-1 min-[390px]:rounded-[22px] min-[390px]:px-1.5 ${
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
