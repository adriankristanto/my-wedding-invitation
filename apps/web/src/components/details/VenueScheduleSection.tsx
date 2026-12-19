import { useTranslation } from "react-i18next";
import { ExternalLink } from "lucide-react";
import venueBgUrl from "../../assets/details/venue.webp";
import matrimonyUrl from "../../assets/details/matrimony.webp";
import receptionUrl from "../../assets/details/reception.webp";
import WeddingLogo from "../../assets/wedding-logo.svg?react";
import { VENUE_EMBED_URL, VENUE_MAPS_URL } from "../../wedding";

const VenueScheduleSection = () => {
  const { t } = useTranslation();

  return (
    <>
      {/* Celebrate With Us + Venue Location */}
      <section
        id="venue"
        tabIndex={-1}
        aria-labelledby="wedding-day-heading"
        className="relative scroll-mt-14 overflow-hidden px-8 py-14 text-center focus:outline-none"
      >
        <img
          src={venueBgUrl}
          alt=""
          aria-hidden="true"
          loading="lazy"
          className="pointer-events-none absolute inset-x-0 -bottom-24 h-[calc(100%+6rem)] w-full object-cover object-bottom opacity-20"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-linear-to-b from-surface to-transparent"
        />

        <div className="relative flex flex-col items-center">
          <p className="text-xs font-medium tracking-[0.28em] text-ink uppercase">
            {t("details.celebrateEyebrow")}
          </p>

          <h2
            id="wedding-day-heading"
            className="mt-2 font-display text-3xl text-ink"
          >
            {t("details.weddingDayTitle")}
          </h2>

          <WeddingLogo aria-hidden="true" className="my-6 h-auto w-14" />

          <p className="max-w-xs font-accent text-base leading-relaxed text-ink italic">
            {t("details.quote")}
          </p>

          <span aria-hidden="true" className="my-7 h-px w-20 bg-ink/30" />

          <h3 className="font-display text-2xl text-ink">
            {t("details.venueTitle")}
          </h3>

          <div className="mt-5 aspect-16/10 w-full overflow-hidden rounded-2xl border border-ink/10 bg-surface shadow-md">
            <iframe
              title={t("details.venueName")}
              src={VENUE_EMBED_URL}
              loading="lazy"
              referrerPolicy="no-referrer"
              className="size-full border-0"
            />
          </div>

          <p className="mt-5 text-lg font-semibold tracking-wide text-ink">
            {t("details.venueName")}
          </p>

          <p className="mt-1.5 max-w-xs text-xs leading-relaxed font-light text-ink/85">
            {t("details.venueAddress")}
          </p>

          <a
            href={VENUE_MAPS_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="tap-area mt-4 inline-flex items-center gap-1.5 rounded-full border border-ink/25 bg-surface/90 px-4 py-2 text-xs font-bold tracking-wider text-ink uppercase transition-colors hover:bg-ink/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          >
            <span>{t("details.openMaps")}</span>
            <ExternalLink aria-hidden="true" className="size-3.5" />
          </a>
        </div>
      </section>

      {/* Schedule Banners (Holy Matrimony & Wedding Reception) */}
      <section aria-label={t("details.schedule")} className="flex flex-col">
        <div className="relative flex min-h-44 items-center overflow-hidden bg-ink px-8 py-9 @max-[18rem]:px-3 @max-[18rem]:wrap-anywhere text-left text-surface">
          <img
            src={matrimonyUrl}
            alt=""
            aria-hidden="true"
            loading="lazy"
            className="pointer-events-none absolute inset-0 size-full object-cover opacity-35"
          />
          <div className="relative">
            <h3 className="font-display text-2xl text-surface">
              {t("details.matrimonyTitle")}
            </h3>
            <p className="mt-1.5 text-sm tracking-wide text-surface/90">
              {t("details.matrimonyLocation")}
            </p>
            <p className="mt-1 text-lg font-medium tracking-wider text-surface">
              {t("details.matrimonyTime")}
            </p>
          </div>
        </div>

        <div className="relative flex min-h-44 items-center justify-end overflow-hidden bg-ink px-8 py-9 @max-[18rem]:px-3 @max-[18rem]:wrap-anywhere text-right text-surface">
          <img
            src={receptionUrl}
            alt=""
            aria-hidden="true"
            loading="lazy"
            className="pointer-events-none absolute inset-0 size-full object-cover opacity-35"
          />
          <div className="relative">
            <h3 className="font-display text-2xl text-surface">
              {t("details.receptionTitle")}
            </h3>
            <p className="mt-1.5 text-sm tracking-wide text-surface/90">
              {t("details.receptionLocation")}
            </p>
            <p className="mt-1 text-lg font-medium tracking-wider text-surface">
              {t("details.receptionTime")}
            </p>
          </div>
        </div>
      </section>
    </>
  );
};

export default VenueScheduleSection;
