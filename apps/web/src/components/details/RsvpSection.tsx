import SubmitLabel from "../SubmitLabel";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type MouseEvent,
  type SubmitEvent
} from "react";
import { useNavigate } from "react-router";
import { useTranslation } from "react-i18next";
import FieldFeedback from "../FieldFeedback";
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

// Reserve the larger translation so editing a response never moves the form.
function RsvpStatusText({
  saved,
  draft,
  changed
}: {
  saved: string;
  draft: string;
  changed: boolean;
}) {
  return (
    <span className="grid items-center">
      <span
        aria-hidden="true"
        className="invisible col-start-1 row-start-1 before:content-[attr(data-text)]"
        data-text={changed ? saved : draft}
      />
      <span className="col-start-1 row-start-1">{changed ? draft : saved}</span>
    </span>
  );
}

const RsvpSection = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { guest, paths, rsvpSubmission, submitRsvp, editRsvp } =
    useInviteContext();

  const isSubmitting = rsvpSubmission.status === "submitting";
  const savedRsvp = guest.rsvp;
  const hasRsvp = savedRsvp !== null;
  const [validationError, setValidationError] = useState<
    "rsvp.validationError" | "rsvp.selectRequired" | null
  >(null);
  const isMountedRef = useRef(true);
  const submitRef = useRef<HTMLButtonElement>(null);
  const lastChoice = useRef<{ x: number; y: number; time: number } | null>(
    null
  );
  const [selections, setSelections] = useState(0);

  const response =
    rsvpSubmission.status === "idle" ? savedRsvp : rsvpSubmission.payload;
  const isAttending = response?.isAttending ?? null;
  const dietary = response?.dietaryRestrictions ?? "";
  const showHint = isAttending !== null && (!hasRsvp || selections > 0);
  const hasChanges =
    hasRsvp &&
    (isAttending !== savedRsvp.isAttending ||
      (isAttending === true &&
        dietary.trim() !== (savedRsvp.dietaryRestrictions ?? "")));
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
    limitError ?? (validationError ? t(validationError) : null);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  function selectAttendance(attending: boolean, event: MouseEvent) {
    lastChoice.current =
      event.clientX || event.clientY
        ? { x: event.clientX, y: event.clientY, time: performance.now() }
        : null;
    editRsvp({ isAttending: attending, dietaryRestrictions: dietary });
    setValidationError(null);
    setSelections((count) => count + 1);
  }

  function guardRepeatedTap(event: MouseEvent) {
    // Scrolling can put Submit under the same fingertip. Leave deliberate
    // taps elsewhere and keyboard/assistive activation immediately available.
    const choice = lastChoice.current;
    if (
      choice &&
      event.detail > 0 &&
      performance.now() - choice.time < 500 &&
      Math.hypot(event.clientX - choice.x, event.clientY - choice.y) <= 32
    ) {
      event.preventDefault();
    }
  }

  // Run after the new fields render, only on an explicit choice (even a
  // repeated one). Restoring a draft and typing must never trigger a scroll.
  useLayoutEffect(() => {
    const button = submitRef.current;
    if (!selections || !button?.form) return;
    const reduced = window.matchMedia?.(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    const form = button.form.getBoundingClientRect();
    const header = document.querySelector("header")?.offsetHeight ?? 0;
    const footer = document.querySelector(".invite-footer")?.clientHeight ?? 0;
    // Go to the page end when the form fits there. Otherwise keep its top
    // below the navbar, giving the bottom priority on very short screens.
    const end = document.documentElement.scrollHeight - window.innerHeight;
    const offset = Math.max(
      form.top - header - 12,
      form.bottom + footer + 8 - window.innerHeight
    );
    window.scrollTo({
      top: Math.max(0, Math.min(end, window.scrollY + offset)),
      behavior: reduced ? "instant" : "smooth"
    });

    if (button.disabled) return;
    const glow = "0 0 0 3px #fff, 0 0 20px 6px #ffac8c88";
    const highlight = button.animate?.(
      { boxShadow: reduced ? [glow, glow] : ["none", glow, "none"] },
      reduced
        ? { duration: 2000 }
        : { delay: 300, duration: 1000, iterations: 2, easing: "ease-in-out" }
    );
    return () => highlight?.cancel();
  }, [selections]);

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

    const didSucceed = await submitRsvp(res.data);

    // only if the current component is still mounted and submission succeeded, navigate to the confirmed page
    if (didSucceed && isMountedRef.current) {
      void navigate(paths.confirmed);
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
        {hasRsvp ? (
          <RsvpStatusText
            saved={t("rsvp.confirmedTitle")}
            draft={t("rsvp.unsavedTitle")}
            changed={hasChanges}
          />
        ) : (
          t("rsvp.title")
        )}
      </h2>

      {hasRsvp && (
        <p className="mx-auto mt-2 max-w-xs font-accent text-sm text-surface/80 italic">
          <RsvpStatusText
            saved={t("rsvp.confirmedSubtitle")}
            draft={t("rsvp.savedResponse", {
              response: t(
                savedRsvp.isAttending
                  ? "confirmed.attendingYes"
                  : "confirmed.attendingNo"
              )
            })}
            changed={hasChanges}
          />
        </p>
      )}

      <WeddingLogo aria-hidden="true" className="mx-auto my-6 h-auto w-14" />

      <form
        id="rsvp-form"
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
              onClick={(event) => selectAttendance(true, event)}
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
              onClick={(event) => selectAttendance(false, event)}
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
          <div className="mt-3 space-y-5">
            <p className="text-center font-accent text-base text-rosegold italic">
              {t("rsvp.yesMessage")}
            </p>

            <div>
              <p className="font-accent text-lg text-surface italic">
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
                className="block font-accent text-lg text-surface italic"
              >
                {t("rsvp.dietaryLabel")}
              </label>
              <textarea
                disabled={isSubmitting}
                id="dietary-input"
                rows={3}
                aria-invalid={!!errorMessage}
                aria-describedby={
                  errorMessage ? "dietary-count dietary-error" : "dietary-count"
                }
                value={dietary}
                onChange={(event) => {
                  editRsvp({
                    isAttending,
                    dietaryRestrictions: event.target.value
                  });
                  setValidationError(null);
                }}
                placeholder={t("rsvp.dietaryPlaceholder")}
                className="mt-2 w-full resize-none rounded-xl border border-surface/30 aria-invalid:border-rosegold bg-surface px-4 py-3 text-sm text-ink placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rosegold disabled:cursor-not-allowed disabled:opacity-60"
              />
              <FieldFeedback
                field="dietary"
                count={measurement.count}
                limit={dietaryLimit.characters}
                error={errorMessage}
              />
            </div>
          </div>
        )}

        {isAttending === false && (
          <p className="mt-3 text-center font-accent text-base text-surface/90 italic">
            {t("rsvp.noMessage")}
          </p>
        )}

        {isAttending !== true && errorMessage && (
          <p
            role="alert"
            className="mt-5 rounded-xl border border-rosegold/60 bg-rosegold/15 px-4 py-2.5 text-center text-xs font-medium text-rosegold"
          >
            {errorMessage}
          </p>
        )}

        {showHint && (
          <p
            role="status"
            className="mt-5 text-center text-sm font-semibold text-surface"
          >
            {t(hasRsvp ? "rsvp.updateHint" : "rsvp.submitHint")}
          </p>
        )}

        {isAttending !== null && (
          <button
            ref={submitRef}
            type="submit"
            onClick={guardRepeatedTap}
            aria-busy={isSubmitting}
            disabled={isSubmitting || !measurement.valid}
            className={`relative ${showHint ? "mt-2" : "mt-6"} w-full cursor-pointer rounded-2xl border-2 border-rosegold bg-rosegold px-3 py-4 text-center text-sm font-extrabold tracking-normal text-ink uppercase min-[390px]:px-5 min-[390px]:tracking-wider transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rosegold`}
          >
            <SubmitLabel pending={isSubmitting ? t("rsvp.submitting") : null}>
              {hasRsvp ? t("rsvp.updateSubmit") : t("rsvp.submit")}
            </SubmitLabel>
          </button>
        )}
      </form>

      {hasRsvp && (
        <PillLink
          to={paths.confirmed}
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
