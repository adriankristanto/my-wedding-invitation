import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type RefObject
} from "react";
import { useTranslation } from "react-i18next";
import { noteDetails } from "../../game/noteArt";
import type { Note } from "../../game/story";
import { useMemories } from "../../stores/useMemories";
import type { Delivery, StoryAlert } from "./useDiscoveryFeedback";

export function DiscoveryFlight({
  delivery,
  destination,
  onArrive
}: {
  delivery: Delivery;
  destination: RefObject<HTMLSpanElement | null>;
  onArrive: (delivery: Delivery) => void;
}) {
  const ref = useRef<HTMLImageElement>(null);
  useLayoutEffect(() => {
    const icon = ref.current;
    const target = destination.current;
    const stage = icon?.offsetParent;
    const motion = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      onArrive(delivery);
    };
    const origin = delivery.kind === "story" ? delivery.origin : undefined;
    const source =
      delivery.kind === "collectible" ? delivery.source : undefined;
    if (
      !icon?.animate ||
      !target ||
      !stage ||
      (!origin && !source?.width) ||
      motion?.matches
    ) {
      finish();
      return;
    }
    const bounds = stage.getBoundingClientRect();
    const end = target.getBoundingClientRect();
    const x = source
      ? source.left + source.width / 2
      : bounds.left + origin!.x * bounds.width;
    const y = source
      ? source.top + source.height / 2
      : bounds.top + origin!.y * bounds.height;
    const dx = end.left + end.width / 2 - x;
    const dy = end.top + end.height / 2 - y;
    const size = source?.width ?? 48;
    icon.style.left = x - bounds.left + "px";
    icon.style.top = y - bounds.top + "px";
    icon.style.width = icon.style.height = size + "px";
    // Sample a gentle arc, keeping the last frame centred on the count.
    const flight = icon.animate(
      Array.from({ length: 17 }, (_, index) => {
        const t = index / 16;
        const lift = 4 * t * (1 - t);
        const scale = 1 - (1 - 12 / size) * t * t;
        return {
          transform: `translate(-50%, -50%) translate(${dx * t + Math.sign(dx) * lift * 30}px,${dy * t - lift * 58}px) scale(${scale})`
        };
      }),
      { duration: 680, easing: "cubic-bezier(.25,.55,.46,1)" }
    );
    flight.onfinish = flight.oncancel = finish;
    motion?.addEventListener?.("change", finish);
    window.addEventListener("resize", finish);
    return () => {
      motion?.removeEventListener?.("change", finish);
      window.removeEventListener("resize", finish);
      flight.onfinish = flight.oncancel = null;
      flight.cancel();
    };
  }, [delivery, destination, onArrive]);
  return (
    <img
      ref={ref}
      src={
        delivery.kind === "collectible"
          ? delivery.art
          : noteDetails[delivery.ids[0]].art
      }
      alt=""
      className={`pointer-events-none absolute z-20 object-contain drop-shadow-md ${delivery.kind === "story" ? "rounded-full border-2 border-amber-300 bg-white" : ""}`}
    />
  );
}

export function StoryNotice({
  story,
  onDismiss,
  onRead
}: {
  story: StoryAlert;
  onDismiss: () => void;
  onRead: (id: Note) => void;
}) {
  const { t } = useTranslation();
  const [focused, setFocused] = useState(false);
  useEffect(() => {
    // A flight can be interrupted or cleared before this notice ever mounts.
    let timer: number | undefined;
    function syncVisibility() {
      window.clearTimeout(timer);
      if (document.hidden) return;
      const { hintSeen, markHintSeen } = useMemories.getState();
      if (story.hint && !hintSeen) markHintSeen();
      if (!focused)
        timer = window.setTimeout(onDismiss, story.hint ? 4800 : 3200);
    }
    syncVisibility();
    document.addEventListener("visibilitychange", syncVisibility);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", syncVisibility);
    };
  }, [focused, story.time, story.hint, onDismiss]);
  return (
    <div
      onFocus={() => setFocused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget))
          setFocused(false);
      }}
      className="story-notice relative mx-auto w-fit max-w-full rounded-2xl border-2 border-[#ffd1ab] bg-white px-3 py-2 text-ink shadow-lg"
    >
      <div className="flex gap-2">
        {story.ids.map((id) => (
          <button
            key={id}
            type="button"
            onClick={() => onRead(id)}
            className="pointer-events-auto flex min-h-11 min-w-0 cursor-pointer items-center gap-2 rounded-xl text-left text-xs leading-snug only:after:absolute only:after:inset-0"
          >
            <img
              className="size-10 shrink-0 rounded-xl bg-[#fff3e0] object-contain"
              src={noteDetails[id].art}
              alt=""
            />
            <span className="flex flex-col">
              <span className="text-[11px] font-bold text-[#95472c] [@media(max-height:360px)]:sr-only">
                {t("game.storyFound")}
              </span>
              <strong>{t(`game.stories.${id}.title`)}</strong>
              <span className="font-semibold text-muted">
                {t("game.tapRead")} ›
              </span>
            </span>
          </button>
        ))}
      </div>
      {story.hint && (
        <p className="mt-1 max-w-60 text-[11px] leading-snug font-medium">
          ✦ {t("game.sparkleHint")}
        </p>
      )}
    </div>
  );
}
