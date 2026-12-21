import { mapArtwork, mapItem } from "../../game/memoryArt";
import type { StoryPov } from "../../game/types";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useMemories } from "../../stores/useMemories";
import { memories, type Memory } from "../../game/story";
import { CollectibleStory } from "./CollectibleStory";
import { ReaderScrollCue } from "./ReaderScrollCue";

type Props = {
  label: string;
  onClose: () => void;
  children: ReactNode;
  reading?: boolean;
};

export function StoryDialog({ label, onClose, children, reading }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  useLayoutEffect(() => {
    // The discovery card may have been scrolled down to reach Read memory.
    if (reading && ref.current) ref.current.scrollTop = 0;
  }, [reading]);
  return (
    <dialog
      ref={ref}
      aria-label={label}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="fixed inset-0 m-auto h-dvh max-h-none w-full max-w-md overflow-y-auto overscroll-contain bg-transparent p-0 text-[#353548] backdrop:bg-black/55"
    >
      <div className="flex min-h-full flex-col justify-center">{children}</div>
      {reading && <ReaderScrollCue className="mx-auto w-[min(99%,22.5rem)]" />}
    </dialog>
  );
}

export function FoundMemory({
  id,
  pov = "adrian",
  onClose,
  onRead
}: {
  id: Memory;
  pov?: StoryPov;
  onClose: (source: DOMRect | undefined) => void;
  onRead?: () => void;
}) {
  const { t } = useTranslation();
  const image = useRef<HTMLImageElement>(null);
  const [reading, setReading] = useState(false);
  const closing = useRef(false);
  const count = useMemories(
    ({ found }) => memories.filter((memory) => found.includes(memory)).length
  );
  const title = t(id === "kiss" ? "game.secretFound" : "game.discovered");
  function next() {
    if (closing.current) return;
    const icon = image.current;
    const card = icon?.parentElement;
    const source = icon?.getBoundingClientRect();
    if (
      !onRead ||
      !source ||
      !card?.animate ||
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    ) {
      onClose(source);
      return;
    }
    // Close the card around the illustration, leaving it in place for the flight.
    closing.current = true;
    const rect = card.getBoundingClientRect();
    const inset = [
      source.top - rect.top,
      rect.right - source.right,
      rect.bottom - source.bottom,
      source.left - rect.left
    ]
      .map((v) => v + "px")
      .join(" ");
    const collapse = card.animate(
      [
        { clipPath: "inset(0px round 24px)" },
        { clipPath: `inset(${inset} round 24px)` }
      ],
      { duration: 120, easing: "ease-in", fill: "forwards" }
    );
    collapse.onfinish = collapse.oncancel = () => {
      if (image.current) onClose(source);
    };
  }
  function read() {
    if (closing.current) return;
    if (onRead) return onRead();
    // The secret on the invitation page has no game HUD or memories dialog.
    useMemories.getState().markRead(id);
    setReading(true);
  }
  return (
    <StoryDialog
      reading={reading}
      label={reading ? t(`game.collectibleStories.${id}.title`) : title}
      onClose={next}
    >
      <div className="mx-auto my-6 w-[88%] max-w-xs rounded-3xl border-2 border-neutral-200 bg-white px-5 py-5 text-center shadow-lg">
        {reading ? (
          <CollectibleStory id={id} pov={pov} />
        ) : (
          <>
            <span className="block text-[10px] font-extrabold tracking-[.25em] text-muted uppercase">
              {t("game.found", {
                number: String(count).padStart(2, "0"),
                total: String(memories.length).padStart(2, "0")
              })}
            </span>
            <img
              ref={image}
              className="mx-auto my-2 size-24 object-contain"
              src={mapArtwork(id, pov)}
              alt={t(`game.${mapItem(id, pov)}`)}
            />
            <h2 className="text-base font-extrabold">{title}</h2>
            <p className="mt-2 text-xs leading-relaxed font-medium text-ink">
              {t("game.discoverHint")}
            </p>
          </>
        )}
        <div className="mt-4 flex flex-wrap justify-center gap-2 text-xs font-bold">
          {!reading && (
            <button
              type="button"
              onClick={read}
              className="min-h-11 grow cursor-pointer rounded-2xl border-2 border-ink px-3"
            >
              {t("game.readMemory")}
            </button>
          )}
          <button
            type="button"
            onClick={next}
            className="min-h-11 grow cursor-pointer rounded-2xl bg-ink px-3 text-white"
          >
            {t("game.continue")}
          </button>
        </div>
      </div>
    </StoryDialog>
  );
}
