import { useEffect, useRef, useState, type SubmitEvent } from "react";
import { useNavigate } from "react-router";
import { useTranslation } from "react-i18next";
import { upsertRsvp } from "../../api/client";
import WeddingLogo from "../../assets/wedding-logo.svg?react";
import { useInviteContext } from "../../hooks/useInviteContext";
import {
  upsertRsvpRequestSchema,
  type UpsertRsvpRequest
} from "@my-wedding-invitation/shared";

const MAX_DIETARY_LENGTH = 500;

const RsvpSection = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { guest, token, updateGuest } = useInviteContext();

  const [isAttending, setIsAttending] = useState<boolean | null>(
    guest.rsvp ? guest.rsvp.isAttending : null
  );
  const [dietary, setDietary] = useState<string>(
    guest.rsvp?.dietaryRestrictions ?? ""
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const handleSubmit = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (isAttending === null) {
      setErrorMessage(t("rsvp.selectRequired"));
      return;
    }

    const rsvp: UpsertRsvpRequest = {
      isAttending,
      // if the guest fills out the dietary restrictions, but then switches their rsvp to "No", we want to clear the dietary restrictions before submission
      dietaryRestrictions: isAttending ? dietary : null
    };

    const res = upsertRsvpRequestSchema.safeParse(rsvp);
    if (!res.success) {
      setErrorMessage(t("rsvp.validationError"));
      return;
    }

    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      const updatedRsvp = await upsertRsvp(token, res.data);

      updateGuest((prev) => ({
        ...prev,
        rsvp: updatedRsvp
      }));

      // only if the current component is still mounted, navigate to the confirmed page, so that, if the guest has navigated away, e.g., to the homepage, they aren't forced back to the confirmed page after the RSVP submission completes (slow network speed)
      if (isMountedRef.current) {
        void navigate(`/i/${encodeURIComponent(token)}/confirmed`);
      }
    } catch {
      if (isMountedRef.current) {
        setErrorMessage(t("rsvp.submitError"));
      }
    } finally {
      if (isMountedRef.current) {
        setIsSubmitting(false);
      }
    }
  };

  return (
    <section
      id="rsvp"
      aria-labelledby="rsvp-heading"
      className="bg-ink px-6 pt-12 pb-16 text-center text-surface"
    >
      <p className="text-xs font-medium tracking-[0.28em] text-surface/80 uppercase">
        {t("rsvp.eyebrow")}
      </p>

      <h2
        id="rsvp-heading"
        className="mx-auto mt-2 max-w-xs font-display text-3xl leading-snug text-surface"
      >
        {t("rsvp.title")}
      </h2>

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

          <div className="mt-5 grid grid-cols-2 gap-3">
            <button
              disabled={isSubmitting}
              type="button"
              aria-pressed={isAttending === true}
              onClick={() => {
                setIsAttending(true);
                setErrorMessage(null);
              }}
              className={`cursor-pointer rounded-2xl border-2 px-4 py-3 text-sm font-extrabold tracking-widest uppercase transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rosegold ${
                isAttending === true
                  ? "border-rosegold bg-rosegold text-ink"
                  : "border-surface/40 bg-transparent text-surface hover:border-surface"
              } disabled:cursor-not-allowed disabled:opacity-60`}
            >
              {t("rsvp.yesOption")}
            </button>

            <button
              disabled={isSubmitting}
              type="button"
              aria-pressed={isAttending === false}
              onClick={() => {
                setIsAttending(false);
                setErrorMessage(null);
              }}
              className={`cursor-pointer rounded-2xl border-2 px-4 py-3 text-sm font-extrabold tracking-widest uppercase transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rosegold ${
                isAttending === false
                  ? "border-surface bg-surface text-ink"
                  : "border-surface/40 bg-transparent text-surface hover:border-surface"
              } disabled:cursor-not-allowed disabled:opacity-60`}
            >
              {t("rsvp.noOption")}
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
                maxLength={MAX_DIETARY_LENGTH}
                value={dietary}
                onChange={(event) => setDietary(event.target.value)}
                placeholder={t("rsvp.dietaryPlaceholder")}
                className="mt-2 w-full resize-none rounded-xl border border-surface/30 bg-surface px-4 py-3 text-sm text-ink placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rosegold disabled:cursor-not-allowed disabled:opacity-60"
              />
              <p className="mt-1 text-right text-xs text-surface/65 tabular-nums">
                {dietary.length}/{MAX_DIETARY_LENGTH}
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
            disabled={isSubmitting}
            className="mt-6 w-full cursor-pointer rounded-2xl border-2 border-rosegold bg-rosegold px-6 py-4 text-center text-sm font-extrabold tracking-[0.15em] text-ink uppercase transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rosegold"
          >
            {isSubmitting ? t("rsvp.submitting") : t("rsvp.submit")}
          </button>
        )}
      </form>
    </section>
  );
};

export default RsvpSection;
