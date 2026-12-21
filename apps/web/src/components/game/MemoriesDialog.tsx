import type { StoryPov } from "../../game/types";
import { noteDetails } from "../../game/noteArt";
import { useState, useEffect, useLayoutEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { ChevronDown, ChevronLeft, ChevronRight, X } from "lucide-react";
import type { PublicCharacterDto } from "@my-wedding-invitation/shared";
import {
  memoryNumber,
  memories,
  notes,
  type Memory,
  type Note
} from "../../game/story";
import { mapArtwork, mapItem } from "../../game/memoryArt";
import {
  isMemory,
  useMemories,
  useUnread,
  type Discovery
} from "../../stores/useMemories";
import { GuestAvatar } from "./GuestAvatar";
import { StoryDialog } from "./StoryDialog";
import { CollectibleStory } from "./CollectibleStory";
import { ReaderScrollCue } from "./ReaderScrollCue";

const colors: Record<Memory, string> = {
  camera: "#ebb54b",
  laptop: "#a7dfeb",
  car: "#aaca4b",
  ticket: "#c386bf",
  ring: "#db804e",
  kiss: "#ffebce"
};
const tabs = ["collectibles", "storyNotes", "wishes"] as const;
type Tab = (typeof tabs)[number];

function Collection({
  pov,
  selected,
  select
}: {
  pov: StoryPov;
  selected?: Memory;
  select: (id?: Memory) => void;
}) {
  const { t } = useTranslation();
  const { found, read } = useMemories();
  useReadOnOpen(selected ?? null);
  if (selected) {
    return (
      <>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-x-2">
          <Back onClick={() => select()} />
          <strong className="text-xs text-ink">
            {memoryNumber(selected)}/06
          </strong>
        </div>
        <CollectibleStory id={selected} pov={pov} inPanel />
        <ReaderScrollCue className="-mr-[12px]" />
      </>
    );
  }
  return (
    <div className="grid grid-cols-3 items-stretch gap-[clamp(0.375rem,2.3vw,0.625rem)] text-center text-[clamp(0.6875rem,3.4vw,0.9375rem)] font-extrabold text-white @max-[15rem]:grid-cols-2">
      {memories.map((id) =>
        found.includes(id) ? (
          <button
            key={id}
            type="button"
            onClick={() => select(id)}
            className="relative flex aspect-[4/5] w-full min-w-0 cursor-pointer flex-col rounded-xl border-[3px] border-[#353548] bg-[#353548]"
          >
            <img
              className="min-h-0 w-full flex-1 rounded-t-[9px] object-contain"
              style={{ backgroundColor: colors[id] }}
              src={mapArtwork(id, pov)}
              alt={t(`game.${mapItem(id, pov)}`)}
            />
            {!read.includes(id) && (
              <span className="absolute -top-[8px] -right-[4px] rounded-full border-2 border-white bg-[#ba372f] px-[8px] py-[2px] text-[10px]">
                {t("game.newNote")}
              </span>
            )}
            <span className="w-full py-0.5">{memoryNumber(id)}</span>
          </button>
        ) : (
          <div
            key={id}
            className="flex aspect-[4/5] min-h-min w-full min-w-0 flex-col items-center justify-center rounded-xl border-[3px] border-white bg-[#b3b3b3] p-[4px] text-balance wrap-anywhere"
          >
            {id === "kiss" && (
              <span className="mb-1 grid aspect-square w-[46%] shrink-0 place-content-center rounded-full bg-white text-[clamp(1.25rem,6vw,1.75rem)] text-[#b3b3b3]">
                ?
              </span>
            )}
            <span>{t(id === "kiss" ? "game.secret" : "game.locked")}</span>
          </div>
        )
      )}
    </div>
  );
}

function Back({ onClick }: { onClick: () => void }) {
  const { t } = useTranslation();
  return (
    <button
      type="button"
      className="flex min-h-[44px] cursor-pointer items-center text-sm font-bold"
      onClick={onClick}
    >
      <ChevronLeft size={20} />
      <span className="inline-block">{t("game.back")}</span>
    </button>
  );
}

function useReadOnOpen(selected: Discovery | null) {
  useEffect(() => {
    if (selected) useMemories.getState().markRead(selected);
  }, [selected]);
}

function StoryNotes({ pov, initial }: { pov: StoryPov; initial?: Note }) {
  const { t } = useTranslation();
  const { found, read } = useMemories();
  const [selected, select] = useState<Note | null>(initial ?? null);
  useReadOnOpen(selected);
  const [perspective, setPerspective] = useState(pov);
  if (selected) {
    const { art, chapter } = noteDetails[selected];
    return (
      <div key={selected} className="h-full overflow-y-auto">
        <Back onClick={() => select(null)} />
        <div className="my-2 flex items-center gap-3">
          <img
            className="size-16 shrink-0 rounded-xl bg-white"
            src={art}
            alt=""
          />
          <div>
            <h2 className="font-extrabold">
              {t(`game.stories.${selected}.title`)}
            </h2>
            <p className="text-xs font-semibold">
              {t("game.chapterLabel", { number: chapter })} ·{" "}
              {t(`game.chapters.ch${chapter}`)}
            </p>
          </div>
        </div>
        <div
          role="group"
          aria-label={t("game.perspective")}
          className="my-3 flex rounded-xl bg-white p-1"
        >
          {(["adrian", "josephine"] as const).map((person) => (
            <button
              type="button"
              key={person}
              aria-pressed={perspective === person}
              onClick={() => setPerspective(person)}
              className="min-h-11 flex-1 cursor-pointer rounded-lg text-sm font-bold aria-pressed:bg-[#353548] aria-pressed:text-white"
            >
              {t(`game.${person}Name`)}
            </button>
          ))}
        </div>
        <p className="text-sm leading-relaxed font-medium whitespace-pre-line">
          {t(`game.stories.${selected}.${perspective}`)}
        </p>
      </div>
    );
  }
  // Filtering makes a copy, so reversing the list leaves saved progress intact.
  const visible = found.filter((id) => !isMemory(id)).reverse();
  return (
    <div key="list" className="h-full overflow-y-auto">
      <p className="mb-3 flex justify-between text-xs font-bold">
        {t("game.discoveredNotes")}{" "}
        <span>
          {visible.length}/{notes.length}
        </span>
      </p>
      {visible.map((id) => (
        <button
          type="button"
          key={id}
          onClick={() => {
            setPerspective(pov);
            select(id);
          }}
          className="mb-2 flex min-h-12 w-full cursor-pointer items-center gap-2 rounded-lg bg-[#353548] p-3 text-left text-sm font-bold text-white"
        >
          <img
            src={noteDetails[id].art}
            alt=""
            className="size-9 rounded-lg bg-white object-contain"
          />
          <span className="flex-1">{t(`game.stories.${id}.title`)}</span>
          {!read.includes(id) && (
            <span className="rounded-full bg-[#ffebce] px-2 text-xs text-ink">
              {t("game.newNote")}
            </span>
          )}
          <ChevronRight size={18} />
        </button>
      ))}
      {visible.length < notes.length && (
        <p className="mt-4 text-center text-xs font-semibold text-muted">
          {t("game.notesHint")}
        </p>
      )}
    </div>
  );
}

function GuestWishes({ guests }: { guests: readonly PublicCharacterDto[] }) {
  const { t } = useTranslation();
  return (
    <>
      {guests.map(
        (guest, index) =>
          guest.wishMessage && (
            <details
              key={index}
              className="group mb-2 rounded-lg bg-[#353548] text-white"
            >
              <summary className="flex cursor-pointer items-center justify-between gap-2 p-3 text-sm font-bold wrap-anywhere uppercase">
                {guest.name}
                <ChevronDown
                  size={18}
                  className="shrink-0 group-open:rotate-180"
                />
              </summary>
              <div className="flex gap-3 px-3 pb-4">
                <GuestAvatar
                  guest={guest}
                  className="w-10 shrink-0 self-start"
                />
                <p className="text-xs leading-relaxed wrap-anywhere whitespace-pre-line">
                  {guest.wishMessage}
                </p>
              </div>
            </details>
          )
      )}
      <p className="mt-4 text-center text-xs font-semibold text-muted">
        {t("game.wishesHint")}
      </p>
    </>
  );
}

export function MemoriesDialog({
  pov,
  guests,
  initial,
  onClose
}: {
  pov: StoryPov;
  guests: readonly PublicCharacterDto[];
  initial?: Discovery;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const unread = useUnread();
  const counts = {
    collectibles: unread.filter(isMemory).length,
    storyNotes: unread.filter((id) => !isMemory(id)).length,
    wishes: 0
  };
  const [tab, setTab] = useState<Tab>(() => {
    const latest = initial ?? unread.at(-1);
    return latest && !isMemory(latest) ? "storyNotes" : "collectibles";
  });
  const [detail, setDetail] = useState(initial);
  const activeTab = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    // The native dialog otherwise focuses its first button, even for a story.
    activeTab.current?.focus({ preventScroll: true });
  }, []);
  return (
    <StoryDialog label={t("game.ourMemories")} onClose={onClose}>
      {/* Let the panel take the remaining height even when text is enlarged. */}
      <div className="@container mx-auto flex max-h-dvh w-[89%] flex-col py-[24px]">
        {/* Keep the upper part of every tab clear for the count, even as it disappears. */}
        <div className="isolate flex w-[91%] shrink-0 @max-[15rem]:flex-wrap @max-[15rem]:gap-x-1 @max-[15rem]:gap-y-3.5">
          {tabs.map((id) => (
            <button
              type="button"
              className="press-fade relative flex min-h-[44px] flex-1 cursor-pointer items-center justify-center rounded-t-xl bg-[#aaa6a6] pt-3.5 pb-1.5 text-[clamp(0.6875rem,3.4vw,0.9375rem)] leading-tight font-extrabold after:absolute after:inset-y-0 after:-right-2 after:-z-10 after:w-6 after:skew-x-[28deg] after:rounded-tr-lg after:bg-inherit aria-pressed:z-10 aria-pressed:bg-white @max-[15rem]:min-w-max @max-[15rem]:px-1 @max-[17rem]:after:hidden"
              key={id}
              aria-describedby={counts[id] ? "unread-" + id : undefined}
              ref={id === tab ? activeTab : undefined}
              aria-pressed={id === tab}
              onClick={() => {
                setTab(id);
                setDetail(undefined);
              }}
            >
              <span>{t(`game.${id}`)}</span>
              {counts[id] > 0 && (
                <>
                  <span hidden id={"unread-" + id}>
                    {t("game.unread", { total: counts[id] })}
                  </span>
                  <span
                    aria-hidden="true"
                    className="memory-count absolute top-0 right-1 -translate-y-1/2"
                  >
                    {counts[id]}
                  </span>
                </>
              )}
            </button>
          ))}
        </div>
        <div className="relative flex min-h-0 flex-col rounded-b-2xl rounded-tr-2xl bg-white px-[12px] pt-[12px] pb-[20px] shadow-xl">
          <button
            type="button"
            aria-label={t("game.close")}
            onClick={onClose}
            className="press-icon absolute -top-[20px] -right-[12px] z-20 grid size-[44px] cursor-pointer place-content-center rounded-full border-[3px] border-neutral-400 bg-white text-muted"
          >
            <X strokeWidth={3} />
          </button>
          {/* Start at the artwork even when a lower grid row was scrolled into view. */}
          <div
            key={tab === "collectibles" ? (detail ?? tab) : tab}
            className={`overflow-y-auto rounded-lg border-2 border-black/5 bg-[#eaeaec] px-[12px] pt-3 pb-4 ${tab === "storyNotes" ? "h-[min(65dvh,28rem)]" : tab === "wishes" ? "h-[min(52dvh,23rem)]" : ""}`}
          >
            {tab === "collectibles" ? (
              <Collection
                pov={pov}
                selected={detail && isMemory(detail) ? detail : undefined}
                select={setDetail}
              />
            ) : tab === "storyNotes" ? (
              <StoryNotes
                pov={pov}
                initial={detail && !isMemory(detail) ? detail : undefined}
              />
            ) : (
              <GuestWishes guests={guests} />
            )}
          </div>
        </div>
      </div>
    </StoryDialog>
  );
}
