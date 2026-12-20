import { useTranslation } from "react-i18next";
import introBgUrl from "../../assets/details/intro-bg.webp";
import groomUrl from "../../assets/details/groom.webp";
import brideUrl from "../../assets/details/bride.webp";
import WeddingLogo from "../../assets/wedding-logo.svg?react";

const CoupleIntroSection = () => {
  const { t } = useTranslation();

  return (
    <section
      aria-labelledby="couple-intro-heading"
      className="relative overflow-hidden bg-ink px-8 py-14 text-center text-surface"
    >
      <img
        src={introBgUrl}
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 -top-28 h-[calc(100%+7rem)] w-full object-cover object-top opacity-15"
      />

      <div className="relative flex flex-col items-center">
        <p className="text-xs font-medium tracking-[0.28em] text-surface/90 uppercase">
          {t("details.eyebrow")}
        </p>

        <h1
          id="couple-intro-heading"
          className="mt-2 w-[92cqw] font-display text-[clamp(1rem,5.1cqw,1.5rem)] leading-snug text-balance wrap-anywhere text-surface"
        >
          {t("details.title")}
        </h1>

        {/* The Groom */}
        <div className="mt-10 flex w-full flex-col items-center">
          <h2 className="flex w-full items-center gap-3 font-accent text-lg font-semibold text-surface italic before:h-px before:flex-1 before:bg-surface/35 after:h-px after:flex-1 after:bg-surface/35">
            {t("details.groomLabel")}
          </h2>
          <img
            src={groomUrl}
            alt={t("details.groomName")}
            className="mt-6 aspect-517/813 w-56 rounded-3xl object-cover shadow-lg"
          />
          <p className="mt-5 text-xl font-bold tracking-wide text-surface">
            {t("details.groomName")}
          </p>
          <p className="mt-1.5 max-w-xs text-sm leading-relaxed font-medium text-surface/80">
            {t("details.groomParents")}
          </p>
        </div>

        <WeddingLogo aria-hidden="true" className="my-10 h-auto w-14" />

        {/* The Bride */}
        <div className="flex w-full flex-col items-center">
          <h2 className="flex w-full items-center gap-3 font-accent text-lg font-semibold text-surface italic before:h-px before:flex-1 before:bg-surface/35 after:h-px after:flex-1 after:bg-surface/35">
            {t("details.brideLabel")}
          </h2>
          <img
            src={brideUrl}
            alt={t("details.brideName")}
            className="mt-6 aspect-517/813 w-56 rounded-3xl object-cover shadow-lg"
          />
          <p className="mt-5 text-xl leading-snug font-bold tracking-wide text-surface">
            {t("details.brideName")}
          </p>
          <p className="mt-1.5 max-w-xs text-sm leading-relaxed font-medium text-surface/80">
            {t("details.brideParents")}
          </p>
        </div>
      </div>
    </section>
  );
};

export default CoupleIntroSection;
