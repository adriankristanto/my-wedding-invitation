import { useEffect, useRef, useState, type SubmitEvent } from "react";
import { useTranslation } from "react-i18next";
import { Mail } from "lucide-react";
import { upsertWishRequestSchema } from "@my-wedding-invitation/shared";
import { useInviteContext } from "../../hooks/useInviteContext";

import {
  measureGuestText,
  wishLimit
} from "@my-wedding-invitation/shared/guestText";

type WishFormProps = {
  onWishSaved: () => void;
};

const WishForm = ({ onWishSaved }: WishFormProps) => {
  const { t } = useTranslation();
  const { guest, wishSubmission, submitWish, clearWishError } =
    useInviteContext();

  const isSubmitting = wishSubmission.status === "submitting";
  const [draftMessage, setDraftMessage] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<
    "confirmed.wishValidationError" | null
  >(null);
  const [savedFeedback, setSavedFeedback] = useState(false);
  const isMountedRef = useRef(true);

  const submittedMessage =
    wishSubmission.status !== "idle" ? wishSubmission.payload.message : null;
  const message = draftMessage ?? submittedMessage ?? guest.wish?.message ?? "";
  const measurement = measureGuestText(message, wishLimit);
  const limitError = measurement.tooLong
    ? t("errors.textTooLong", { count: wishLimit.characters })
    : measurement.tooLarge
      ? t("errors.textTooLarge")
      : null;
  const fieldError =
    limitError ?? (validationError ? t(validationError) : null);
  const formError =
    fieldError ??
    (wishSubmission.status === "error" ? t("confirmed.wishSubmitError") : null);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const handleSubmit = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting || !measurement.valid) return;

    const parsed = upsertWishRequestSchema.safeParse({ message });
    if (!parsed.success) {
      setValidationError("confirmed.wishValidationError");
      setSavedFeedback(false);
      return;
    }

    setValidationError(null);
    setSavedFeedback(false);
    setDraftMessage(null);

    const didSucceed = await submitWish(parsed.data);

    if (didSucceed && isMountedRef.current) {
      setSavedFeedback(true);
      onWishSaved();
    }
  };

  return (
    <form
      onSubmit={(event) => void handleSubmit(event)}
      noValidate
      className="mx-auto mt-6 max-w-sm text-left"
    >
      <label htmlFor="wedding-wish-input" className="sr-only">
        {t("confirmed.wishLabel")}
      </label>
      <textarea
        id="wedding-wish-input"
        rows={4}
        aria-invalid={!!fieldError}
        aria-describedby={
          fieldError ? "message-count message-error" : "message-count"
        }
        disabled={isSubmitting}
        value={message}
        onChange={(event) => {
          setDraftMessage(event.target.value);
          setValidationError(null);
          clearWishError();
          setSavedFeedback(false);
        }}
        placeholder={t("confirmed.wishPlaceholder")}
        className="w-full resize-none rounded-2xl border-2 border-muted bg-ink/4 px-4 py-3.5 text-sm font-medium text-ink placeholder:text-muted/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:cursor-not-allowed disabled:opacity-60"
      />
      <p
        id="message-count"
        className="mt-1 text-right text-xs text-muted tabular-nums"
      >
        {measurement.count}/{wishLimit.characters}
      </p>

      {formError && (
        <p
          id="message-error"
          role="alert"
          className="mt-2 rounded-xl border border-red-300 bg-red-50 px-3 py-2 text-center text-xs font-medium text-red-700"
        >
          {formError}
        </p>
      )}

      {savedFeedback && (
        <p
          role="status"
          className="mt-2 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2 text-center text-xs font-medium text-emerald-800"
        >
          {t("confirmed.wishSaved")}
        </p>
      )}

      <button
        type="submit"
        aria-busy={isSubmitting}
        disabled={isSubmitting || !measurement.valid}
        className="mt-3 flex w-full cursor-pointer items-center justify-between rounded-2xl bg-ink px-5 py-4 text-sm font-extrabold tracking-widest text-surface uppercase transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:cursor-not-allowed disabled:opacity-60"
      >
        <span>
          {isSubmitting
            ? t("confirmed.wishSubmitting")
            : guest.wish
              ? t("confirmed.wishUpdate")
              : t("confirmed.wishSubmit")}
        </span>
        <Mail aria-hidden="true" className="size-5" />
      </button>
    </form>
  );
};

export default WishForm;
