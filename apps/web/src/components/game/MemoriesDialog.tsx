import type { StoryPov } from "../../game/types";
import kit from "../../assets/game/notes/kit.webp";
import laptop from "../../assets/game/notes/laptop.webp";
import phone from "../../assets/game/notes/phone.webp";
import code from "../../assets/game/notes/code.webp";
import swiss from "../../assets/game/notes/swiss.webp";
import noodles from "../../assets/game/notes/noodles.webp";
import natto from "../../assets/game/notes/natto.webp";
import globe from "../../assets/game/notes/globe.webp";
import taipei from "../../assets/game/notes/taipei.webp";
import steak from "../../assets/game/notes/steak.webp";
import { useState } from "react";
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
import { artwork } from "../../game/memoryArt";
import { useMemories, useUnreadNotes } from "../../stores/useMemories";
import { GuestAvatar } from "./GuestAvatar";
import { StoryDialog } from "./StoryDialog";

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

function Collection() {
  const { t } = useTranslation();
  const found = useMemories((state) => state.found);
  const [selected, select] = useState<Memory | null>(null);
  if (selected) {
    return (
      <>
        <Back onClick={() => select(null)} />
        <div
          style={{ backgroundColor: colors[selected] }}
          className="relative my-3 flex h-24 justify-center rounded-xl border-2"
        >
          <img
            src={artwork[selected]}
            alt={t(`game.${selected}`)}
            className="max-w-full object-contain"
          />
          <strong className="absolute right-2 bottom-2 text-xs text-ink">
            {memoryNumber(selected)}/06
          </strong>
        </div>
        <div className="text-center">
          <h2 className="font-extrabold">
            {t(`game.collectibleStories.${selected}.title`)}
          </h2>
          <p className="mt-2 text-xs leading-relaxed font-medium">
            {t(`game.collectibleStories.${selected}.body`)}
          </p>
        </div>
      </>
    );
  }
  return (
    <div className="grid grid-cols-3 gap-[clamp(0.375rem,2.3vw,0.625rem)] text-center text-[clamp(0.6875rem,3.4vw,0.9375rem)] font-extrabold text-white">
      {memories.map((id) =>
        found.includes(id) ? (
          <button
            key={id}
            type="button"
            onClick={() => select(id)}
            className="flex aspect-[4/5] min-w-0 cursor-pointer flex-col rounded-xl border-[3px] border-[#353548] bg-[#353548]"
          >
            <img
              className="min-h-0 w-full flex-1 rounded-t-[9px] object-contain"
              style={{ backgroundColor: colors[id] }}
              src={artwork[id]}
              alt={t(`game.${id}`)}
            />
            <span className="w-full py-0.5">{memoryNumber(id)}</span>
          </button>
        ) : (
          <div
            key={id}
            className="flex aspect-[4/5] min-w-0 flex-col items-center justify-center rounded-xl border-[3px] border-white bg-[#b3b3b3] p-1 text-balance"
          >
            {id === "kiss" && (
              <span className="mb-1 grid aspect-square w-[46%] place-content-center rounded-full bg-white text-[clamp(1.25rem,6vw,1.75rem)] text-[#b3b3b3]">
                ?
              </span>
            )}
            {t(id === "kiss" ? "game.secret" : "game.locked")}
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
      className="flex min-h-11 cursor-pointer items-center text-sm font-bold"
      onClick={onClick}
    >
      <ChevronLeft size={20} />
      <span className="inline-block">{t("game.back")}</span>
    </button>
  );
}

const noteDetails = {
  littleMemories: { art: kit, chapter: 1 },
  gradeX: { art: laptop, chapter: 1 },
  keepInContact: { art: phone, chapter: 2 },
  howItStarted: { art: code, chapter: 2 },
  twoNewYears: { art: swiss, chapter: 2 },
  lunch: { art: noodles, chapter: 3 },
  dinner: { art: natto, chapter: 3 },
  oneHourCloser: { art: globe, chapter: 4 },
  challengeAccepted: { art: taipei, chapter: 4 },
  surpriseDinner: { art: steak, chapter: 5 }
} as const satisfies Record<Note, { art: string; chapter: number }>;

function StoryNotes({ pov }: { pov: StoryPov }) {
  const { t } = useTranslation();
  const { found, read, markRead } = useMemories();
  const [selected, select] = useState<Note | null>(null);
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
  const visible = notes.filter((id) => found.includes(id));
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
            markRead(id);
          }}
          className="mb-2 flex min-h-12 w-full cursor-pointer items-center gap-2 rounded-lg bg-[#353548] p-3 text-left text-sm font-bold text-white"
        >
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
  onClose
}: {
  pov: StoryPov;
  guests: readonly PublicCharacterDto[];
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const unread = useUnreadNotes();
  const [tab, setTab] = useState<Tab>("collectibles");
  return (
    <StoryDialog label={t("game.ourMemories")} onClose={onClose}>
      <div className="relative mx-auto w-[89%] py-6">
        <div className="isolate flex w-[91%]">
          <span hidden id="unread-MemoriesDialog">
            {t("game.unread")}
          </span>
          {tabs.map((id) => (
            <button
              type="button"
              className="press-fade relative flex h-11 flex-1 cursor-pointer items-center justify-center rounded-t-xl bg-[#aaa6a6] text-[clamp(0.6875rem,3.4vw,0.9375rem)] font-extrabold after:absolute after:inset-y-0 after:-right-2 after:-z-10 after:w-6 after:skew-x-[28deg] after:rounded-tr-lg after:bg-inherit aria-pressed:z-10 aria-pressed:bg-white"
              key={id}
              aria-describedby={
                id === "storyNotes" && unread
                  ? "unread-MemoriesDialog"
                  : undefined
              }
              aria-pressed={id === tab}
              onClick={() => setTab(id)}
            >
              {t(`game.${id}`)}
              {id === "storyNotes" && unread && (
                <span className="absolute right-1 top-0 size-2.5 rounded-full border border-white bg-[#cc4539]" />
              )}
            </button>
          ))}
        </div>
        <div className="rounded-b-2xl rounded-tr-2xl bg-white p-3 pb-5 shadow-xl">
          <button
            type="button"
            aria-label={t("game.close")}
            onClick={onClose}
            className="press-icon absolute top-12 -right-3 z-20 grid size-11 cursor-pointer place-content-center rounded-full border-[3px] border-neutral-400 bg-white text-muted"
          >
            <X strokeWidth={3} />
          </button>
          <div
            key={tab}
            className={`max-h-[calc(100dvh-8rem)] overflow-y-auto rounded-lg border-2 border-black/5 bg-[#eaeaec] p-3 pb-4 ${tab === "storyNotes" ? "h-[min(65dvh,28rem)]" : tab === "wishes" ? "h-[min(52dvh,23rem)]" : ""}`}
          >
            {tab === "collectibles" ? (
              <Collection />
            ) : tab === "storyNotes" ? (
              <StoryNotes pov={pov} />
            ) : (
              <GuestWishes guests={guests} />
            )}
          </div>
        </div>
      </div>
    </StoryDialog>
  );
}
