import { cue } from "../../audio/sound";
import { useState } from "react";
import { useMemories, useSyncMemories } from "../../stores/useMemories";
import { FoundMemory } from "../game/StoryDialog";
import kiss from "../../assets/game/story/kiss.webp";
import { useTranslation } from "react-i18next";
import saveTheDateUrl from "../../assets/details/save-the-date.webp";
import WeddingLogo from "../../assets/wedding-logo.svg?react";
import { downloadWeddingCalendar } from "../../utils/calendar";
import { VENUE_MAPS_URL } from "../../wedding";
import CountdownTimer from "./CountdownTimer";

const SaveTheDateSection = () => {
  const { t } = useTranslation();

  useSyncMemories();
  const found = useMemories((state) => state.found.includes("kiss"));
  const [showSecret, setShowSecret] = useState(false);
  return (
    <section
      aria-labelledby="save-the-date-heading"
      className="flex flex-col items-center bg-[#f3f2ef] pt-14 text-center"
    >
      <div className="flex flex-col items-center px-8 @max-[18rem]:max-w-full @max-[18rem]:px-3 @max-[18rem]:wrap-anywhere">
        <p className="text-xs font-medium tracking-[0.28em] text-ink uppercase">
          {t("details.saveTheDateEyebrow")}
        </p>

        <h2
          id="save-the-date-heading"
          className="mt-2 font-display text-3xl text-ink"
        >
          {t("details.weddingDate")}
        </h2>

        <CountdownTimer />

        <button
          type="button"
          onClick={() =>
            downloadWeddingCalendar({
              title: t("details.title"),
              description: t("details.calendarDescription", {
                url: VENUE_MAPS_URL
              })
            })
          }
          className="relative z-10 mt-7 -mb-7 inline-flex cursor-pointer items-center gap-3 rounded-full bg-surface px-6 py-3 @max-[18rem]:px-3 text-xs font-extrabold tracking-[0.18em] text-ink uppercase shadow-md transition-colors hover:bg-surface/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
        >
          <WeddingLogo aria-hidden="true" className="h-5 w-auto" />
          <span>{t("details.saveToCalendar")}</span>
        </button>
      </div>

      <div className="relative aspect-4/5 w-full overflow-hidden">
        <img
          src={saveTheDateUrl}
          alt={t("details.sunsetAlt")}
          loading="lazy"
          className="size-full object-cover"
        />
        {/* the photo doesn't have just one colour in the sky, so add gradient to transparent to make it more natural  */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-linear-to-b from-[#f3f2ef] via-[#f3f2ef]/70 to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-linear-to-t from-ink to-transparent"
        />

        <button
          type="button"
          disabled={found}
          className="absolute top-[12%] right-[8%] min-h-11 w-[23%] rounded-full enabled:cursor-pointer"
          onClick={() => {
            useMemories.getState().unlock("kiss");
            cue("chime");
            setShowSecret(true);
          }}
        >
          <img
            className={
              found
                ? undefined
                : "motion-safe:animate-[memory-float_950ms_ease-in-out_infinite_alternate]"
            }
            src={kiss}
            alt={t("game.kiss")}
          />
        </button>
      </div>
      {showSecret && (
        <FoundMemory id="kiss" onClose={() => setShowSecret(false)} />
      )}
    </section>
  );
};

export default SaveTheDateSection;
