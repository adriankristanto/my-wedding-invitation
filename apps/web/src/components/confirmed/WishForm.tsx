import SubmitLabel from "../SubmitLabel";
import { useState, type SubmitEvent } from "react";
import { useTranslation } from "react-i18next";
import { Mail } from "lucide-react";
import { upsertWishRequestSchema } from "@my-wedding-invitation/shared";
import FieldFeedback from "../FieldFeedback";
import { useInviteContext } from "../../hooks/useInviteContext";

import {
  measureGuestText,
  wishLimit
} from "@my-wedding-invitation/shared/guestText";

const WishForm = () => {
  const { t } = useTranslation();
  const { guest, wishSubmission, submitWish, clearWishError } =
    useInviteContext();

  const isSubmitting = wishSubmission.status === "submitting";
  const [draftMessage, setDraftMessage] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<
    "confirmed.wishValidationError" | null
  >(null);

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
  const handleSubmit = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting || !measurement.valid) return;

    const parsed = upsertWishRequestSchema.safeParse({ message });
    if (!parsed.success) {
      setValidationError("confirmed.wishValidationError");
      return;
    }

    setValidationError(null);
    setDraftMessage(null);

    await submitWish(parsed.data);
  };

  return (
    <form
      id="wish-form"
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
        }}
        placeholder={t("confirmed.wishPlaceholder")}
        className="w-full resize-none rounded-2xl border-2 border-muted aria-invalid:border-red-700 bg-ink/4 px-4 py-3.5 text-sm font-medium text-ink placeholder:text-muted/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:cursor-not-allowed disabled:opacity-60"
      />
      <FieldFeedback
        field="message"
        count={measurement.count}
        limit={wishLimit.characters}
        error={fieldError}
      />

      <button
        type="submit"
        aria-busy={isSubmitting}
        disabled={isSubmitting || !measurement.valid}
        className="relative mt-3 flex w-full cursor-pointer items-center justify-between gap-2 rounded-2xl bg-ink px-[min(1.25rem,5vw)] py-4 text-sm font-extrabold tracking-widest text-surface uppercase transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:cursor-not-allowed disabled:opacity-60"
      >
        <SubmitLabel
          pending={isSubmitting ? t("confirmed.wishSubmitting") : null}
        >
          {guest.wish ? t("confirmed.wishUpdate") : t("confirmed.wishSubmit")}
        </SubmitLabel>
        <Mail
          aria-hidden="true"
          className={
            isSubmitting ? "invisible size-5 shrink-0" : "size-5 shrink-0"
          }
        />
      </button>
    </form>
  );
};

export default WishForm;
