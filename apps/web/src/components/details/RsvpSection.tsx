import { useEffect, useRef, useState, type SubmitEvent } from "react";
import { useNavigate } from "react-router";
import { useTranslation } from "react-i18next";
import { ArrowRight } from "lucide-react";
import WeddingLogo from "../../assets/wedding-logo.svg?react";
import PillLink from "../PillLink";
import { useInviteContext } from "../../hooks/useInviteContext";
import {
  upsertRsvpRequestSchema,
  type UpsertRsvpRequest
} from "@my-wedding-invitation/shared";

import {
  measureGuestText,
  dietaryLimit
} from "@my-wedding-invitation/shared/guestText";

type RsvpDraft = {
  isAttending: boolean | null;
  dietary: string;
};

const RsvpSection = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { guest, token, rsvpSubmission, submitRsvp, clearRsvpError } =
    useInviteContext();

  const isSubmitting = rsvpSubmission.status === "submitting";
  const hasRsvp = guest.rsvp !== null;
  const [draft, setDraft] = useState<RsvpDraft | null>(null);
  const [validationError, setValidationError] = useState<
    "rsvp.validationError" | "rsvp.selectRequired" | null
  >(null);
  const isMountedRef = useRef(true);

  const submittedPayload =
    rsvpSubmission.status !== "idle" ? rsvpSubmission.payload : null;
  const isAttending = draft
    ? draft.isAttending
    : submittedPayload
      ? submittedPayload.isAttending
      : (guest.rsvp?.isAttending ?? null);
  const dietary = draft
    ? draft.dietary
    : submittedPayload
      ? (submittedPayload.dietaryRestrictions ?? "")
      : (guest.rsvp?.dietaryRestrictions ?? "");
  const measurement = measureGuestText(
    isAttending ? dietary : "",
    dietaryLimit
  );
  const limitError = measurement.tooLong
    ? t("errors.textTooLong", { count: dietaryLimit.characters })
    : measurement.tooLarge
      ? t("errors.textTooLarge")
      : null;
  const errorMessage =
    limitError ??
    (validationError
      ? t(validationError)
      : rsvpSubmission.status === "error"
        ? t("rsvp.submitError")
        : null);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const handleSubmit = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (isSubmitting || !measurement.valid) return;

    if (isAttending === null) {
      setValidationError("rsvp.selectRequired");
      return;
    }

    const rsvp: UpsertRsvpRequest = {
      isAttending,
      // if the guest fills out the dietary restrictions, but then switches their rsvp to "No", we want to clear the dietary restrictions before submission
      dietaryRestrictions: isAttending ? dietary : null
    };

    const res = upsertRsvpRequestSchema.safeParse(rsvp);
    if (!res.success) {
      setValidationError("rsvp.validationError");
      return;
    }

    setValidationError(null);
    setDraft(null);

    const didSucceed = await submitRsvp(res.data);

    // only if the current component is still mounted and submission succeeded, navigate to the confirmed page
    if (didSucceed && isMountedRef.current) {
      void navigate(`/i/${encodeURIComponent(token)}/confirmed`);
    }
  };

  return (
    <section
      id="rsvp"
      tabIndex={-1}
      aria-labelledby="rsvp-heading"
      className="scroll-mt-14 bg-ink px-6 @max-[18rem]:px-3 @max-[18rem]:wrap-anywhere pt-12 pb-16 text-center text-surface focus:outline-none"
    >
      <p className="text-xs font-medium tracking-[0.28em] text-surface/80 uppercase">
        {t("rsvp.eyebrow")}
      </p>

      <h2
        id="rsvp-heading"
        className="mx-auto mt-2 max-w-xs font-display text-3xl leading-snug text-surface"
      >
        {hasRsvp ? t("rsvp.confirmedTitle") : t("rsvp.title")}
      </h2>

      {hasRsvp && (
        <p className="mx-auto mt-2 max-w-xs font-accent text-sm text-surface/80 italic">
          {t("rsvp.confirmedSubtitle")}
        </p>
      )}

      <WeddingLogo aria-hidden="true" className="mx-auto my-6 h-auto w-14" />

      <form
        onSubmit={(event) => void handleSubmit(event)}
        noValidate
        className="mx-auto mt-4 rounded-3xl border border-surface/25 bg-surface/8 px-5 py-7 text-left"
      >
        <fieldset>
          <legend className="w-full text-center font-accent text-xl text-surface italic">
            {t("rsvp.question")}
          </legend>

          <div className="mt-5 grid grid-cols-2 gap-3 @max-[18rem]:grid-cols-1">
            <button
              disabled={isSubmitting}
              type="button"
              aria-pressed={isAttending === true}
              onClick={() => {
                setDraft({ isAttending: true, dietary });
                setValidationError(null);
                clearRsvpError();
              }}
              className={`cursor-pointer rounded-2xl border-2 px-1.5 py-3 text-[13px] font-extrabold tracking-normal uppercase min-[390px]:px-3 min-[390px]:text-sm min-[390px]:tracking-wide transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rosegold ${
                isAttending === true
                  ? "border-rosegold bg-rosegold text-ink"
                  : "border-surface/40 bg-transparent text-surface hover:border-surface"
              } disabled:cursor-not-allowed disabled:opacity-60`}
            >
              <span className="inline-block">{t("rsvp.yesOption")}</span>
            </button>

            <button
              disabled={isSubmitting}
              type="button"
              aria-pressed={isAttending === false}
              onClick={() => {
                setDraft({ isAttending: false, dietary });
                setValidationError(null);
                clearRsvpError();
              }}
              className={`cursor-pointer rounded-2xl border-2 px-1.5 py-3 text-[13px] font-extrabold tracking-normal uppercase min-[390px]:px-3 min-[390px]:text-sm min-[390px]:tracking-wide transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rosegold ${
                isAttending === false
                  ? "border-surface bg-surface text-ink"
                  : "border-surface/40 bg-transparent text-surface hover:border-surface"
              } disabled:cursor-not-allowed disabled:opacity-60`}
            >
              <span className="inline-block">{t("rsvp.noOption")}</span>
            </button>
          </div>
        </fieldset>

        {isAttending === true && (
          <div className="mt-6 space-y-5">
            <p className="text-center font-accent text-base text-rosegold italic">
              {t("rsvp.yesMessage")}
            </p>

            <div>
              <p className="text-xs font-bold tracking-wider text-surface/80 uppercase">
                {t("rsvp.seatsLabel")}
              </p>
              <div className="mt-2 rounded-xl flex justify-center px-4 py-3 text-sm font-semibold text-surface">
                {t("rsvp.seatsReserved", { count: guest.seatLimit })}
              </div>
              <p className="mt-1.5 text-xs text-surface/70">
                {t("rsvp.seatsHint", { count: guest.seatLimit })}
              </p>
            </div>

            <div>
              <label
                htmlFor="dietary-input"
                className="block text-xs font-bold tracking-wider text-surface/80 uppercase"
              >
                {t("rsvp.dietaryLabel")}
              </label>
              <textarea
                disabled={isSubmitting}
                id="dietary-input"
                rows={3}
                aria-invalid={!!limitError}
                aria-describedby="dietary-count"
                value={dietary}
                onChange={(event) => {
                  setDraft({
                    isAttending,
                    dietary: event.target.value
                  });
                  setValidationError(null);
                  clearRsvpError();
                }}
                placeholder={t("rsvp.dietaryPlaceholder")}
                className="mt-2 w-full resize-none rounded-xl border border-surface/30 bg-surface px-4 py-3 text-sm text-ink placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rosegold disabled:cursor-not-allowed disabled:opacity-60"
              />
              <p
                id="dietary-count"
                className="mt-1 text-right text-xs text-surface/65 tabular-nums"
              >
                {measurement.count}/{dietaryLimit.characters}
              </p>
            </div>
          </div>
        )}

        {isAttending === false && (
          <p className="mt-6 text-center font-accent text-base text-surface/90 italic">
            {t("rsvp.noMessage")}
          </p>
        )}

        {errorMessage && (
          <p
            role="alert"
            className="mt-5 rounded-xl border border-rosegold/60 bg-rosegold/15 px-4 py-2.5 text-center text-xs font-medium text-rosegold"
          >
            {errorMessage}
          </p>
        )}

        {isAttending !== null && (
          <button
            type="submit"
            aria-busy={isSubmitting}
            disabled={isSubmitting || !measurement.valid}
            className="mt-6 w-full cursor-pointer rounded-2xl border-2 border-rosegold bg-rosegold px-3 py-4 text-center text-sm font-extrabold tracking-normal text-ink uppercase min-[390px]:px-5 min-[390px]:tracking-wider transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rosegold"
          >
            <span className="inline-block">
              {isSubmitting
                ? t("rsvp.submitting")
                : hasRsvp
                  ? t("rsvp.updateSubmit")
                  : t("rsvp.submit")}
            </span>
          </button>
        )}
      </form>

      {hasRsvp && (
        <PillLink
          to={`/i/${encodeURIComponent(token)}/confirmed`}
          variant="dark"
          className="mt-6 uppercase"
        >
          <span>{t("rsvp.viewConfirmedLink")}</span>
          <ArrowRight aria-hidden="true" className="size-3.5" />
        </PillLink>
      )}
    </section>
  );
};

export default RsvpSection;
