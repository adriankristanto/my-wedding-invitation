import { Link } from "react-router";
import { useTranslation } from "react-i18next";
import WeddingLogo from "../../assets/wedding-logo.svg?react";
import { useInviteContext } from "../../hooks/useInviteContext";

const RsvpSummarySection = () => {
  const { t } = useTranslation();
  const { guest, token, rsvpSubmission } = useInviteContext();

  const hasRsvp = guest.rsvp !== null;
  const isUpdatingRsvp = rsvpSubmission.status === "submitting";
  const hasRsvpError = rsvpSubmission.status === "error";

  const heading = isUpdatingRsvp
    ? t("confirmed.updatingTitle")
    : hasRsvpError
      ? t("confirmed.errorTitle")
      : hasRsvp
        ? t("confirmed.title")
        : t("confirmed.unconfirmedTitle");

  const responseLabel = !hasRsvp
    ? t("confirmed.notConfirmedYet")
    : guest.rsvp?.isAttending
      ? t("confirmed.attendingYes")
      : t("confirmed.attendingNo");

  const ctaLabel = hasRsvpError
    ? t("confirmed.retryRsvpCta")
    : hasRsvp
      ? t("confirmed.changeCta")
      : t("confirmed.rsvpNowCta");

  return (
    <section
      aria-labelledby="rsvp-confirmed-heading"
      className="bg-linear-to-b from-ink to-[#353548] px-8 pt-12 pb-14 text-center text-surface"
    >
      <p className="text-xs font-medium tracking-[0.28em] text-surface/85 uppercase">
        {t("confirmed.eyebrow")}
      </p>

      <h1
        id="rsvp-confirmed-heading"
        className="mx-auto mt-2 max-w-xs font-display text-3xl leading-snug text-surface"
      >
        {heading}
      </h1>

      {isUpdatingRsvp && (
        <p
          role="status"
          className="mx-auto mt-4 max-w-xs rounded-xl border border-surface/25 bg-surface/10 px-4 py-2.5 text-xs font-medium text-surface/90"
        >
          {t("confirmed.rsvpPendingNotice")}
        </p>
      )}

      {hasRsvpError && (
        <p
          role="alert"
          className="mx-auto mt-4 max-w-xs rounded-xl border border-rosegold/60 bg-rosegold/15 px-4 py-2.5 text-xs font-medium text-rosegold"
        >
          {t("confirmed.rsvpErrorNotice")}
        </p>
      )}

      <p className="mt-6 text-base text-surface/90">
        <span>{t("confirmed.responsePrefix")} </span>
        <strong className="font-extrabold tracking-wide text-surface underline decoration-2 underline-offset-4">
          {responseLabel}
        </strong>
      </p>

      {guest.rsvp?.isAttending && (
        <div className="mt-2.5 space-y-1 text-xs text-surface/75">
          <p>{t("confirmed.seatsSummary", { count: guest.seatLimit })}</p>
          {guest.rsvp.dietaryRestrictions && (
            <p className="mx-auto max-w-xs wrap-break-word">
              {t("confirmed.dietarySummary", {
                notes: guest.rsvp.dietaryRestrictions
              })}
            </p>
          )}
        </div>
      )}

      <WeddingLogo aria-hidden="true" className="mx-auto my-7 h-auto w-14" />

      <p className="font-accent text-base text-surface/85 italic">
        {hasRsvp
          ? t("confirmed.changePrompt")
          : t("confirmed.unconfirmedPrompt")}
      </p>

      <Link
        to={`/i/${encodeURIComponent(token)}/details#rsvp`}
        className="mt-4 inline-block w-full max-w-xs rounded-2xl border-2 border-surface/80 bg-transparent px-6 py-3.5 text-center text-sm font-bold tracking-wide text-surface transition-colors hover:bg-surface/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rosegold"
      >
        <span className="inline-block">{ctaLabel}</span>
      </Link>
    </section>
  );
};

export default RsvpSummarySection;
