import { Link } from "react-router";
import { useTranslation } from "react-i18next";
import { ArrowRight } from "lucide-react";
import heroMainUrl from "../assets/hero-main.webp";
import heroBgUrl from "../assets/hero-bg.webp";
import WeddingLogo from "../assets/wedding-logo.svg?react";
import PillLink from "../components/PillLink";
import { useInviteContext } from "../hooks/useInviteContext";

const HeroPage = () => {
  const { t } = useTranslation();
  const { guest, paths, isIntroActive } = useInviteContext();
  const hasRsvp = guest.rsvp !== null;

  return (
    <div className="mx-auto flex flex-1 w-full max-w-md flex-col bg-surface">
      {/* Top Hero Photo + White Wedding Logo */}
      <div className="relative aspect-3/2 w-full shrink-0 overflow-hidden">
        <img
          src={heroMainUrl}
          alt={t("hero.photoAlt")}
          data-hero-image=""
          className={`size-full object-cover ${
            isIntroActive ? "opacity-0" : "opacity-100"
          }`}
        />
        <WeddingLogo
          aria-hidden="true"
          data-hero-logo=""
          className={`pointer-events-none absolute bottom-4 left-1/2 h-auto w-24 -translate-x-1/2 [&_path]:fill-white ${
            isIntroActive ? "opacity-0" : "opacity-100"
          }`}
        />
      </div>

      {/* Personalized Greeting & CTAs */}
      <section
        aria-labelledby="guest-greeting-heading"
        className="relative flex flex-1 flex-col items-center justify-center px-8 py-10 text-center overflow-hidden"
      >
        {/* Subtle faded background photo for the lower greeting section */}
        <img
          src={heroBgUrl}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 size-full object-cover opacity-12"
        />

        <div className="relative flex w-full flex-col items-center">
          <p className="font-accent text-xl tracking-wide text-muted italic">
            {t("hero.greeting")}
          </p>

          <h1
            id="guest-greeting-heading"
            className="mt-2 max-w-full wrap-anywhere font-display text-[clamp(1.35rem,6vw,1.875rem)] leading-snug text-ink"
          >
            {guest.name}
          </h1>

          <p className="mt-4 text-sm leading-relaxed font-light tracking-wide text-ink">
            {t("hero.welcomeBody")}
          </p>

          <div className="mt-8 flex w-full flex-col gap-4">
            <Link
              to={paths.play}
              className="block w-full rounded-2xl border-2 border-rosegold bg-ink px-6 py-4 text-center text-sm font-extrabold tracking-[0.15em] text-surface uppercase transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
            >
              <span className="inline-block">{t("hero.playCta")}</span>
            </Link>

            <Link
              to={hasRsvp ? paths.confirmed : paths.details}
              className="block w-full rounded-2xl border-2 border-ink bg-surface px-6 py-4 text-center text-sm font-extrabold tracking-[0.15em] text-ink uppercase transition-colors hover:bg-ink/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
            >
              <span className="inline-block">
                {hasRsvp ? t("hero.myRsvpCta") : t("hero.rsvpCta")}
              </span>
            </Link>
          </div>

          {hasRsvp && (
            <nav
              aria-label={t("hero.shortcuts")}
              className="mt-4 grid w-full grid-cols-2 gap-3"
            >
              <PillLink to={`${paths.details}#gallery`}>
                <ArrowRight aria-hidden="true" className="size-3.5 shrink-0" />
                <span>{t("hero.galleryLink")}</span>
              </PillLink>
              <PillLink to={`${paths.details}#venue`}>
                <ArrowRight aria-hidden="true" className="size-3.5 shrink-0" />
                <span>{t("hero.weddingDetailsLink")}</span>
              </PillLink>
            </nav>
          )}
        </div>
      </section>
    </div>
  );
};

export default HeroPage;
