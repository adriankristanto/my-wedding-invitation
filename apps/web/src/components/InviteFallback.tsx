import { useTranslation } from "react-i18next";
import WeddingLogo from "../assets/wedding-logo.svg?react";

type FallbackVariant = "missing-token" | "not-found" | "error";

type InviteFallbackProps = {
  variant: FallbackVariant;
  onRetry?: () => void;
};

const InviteFallback = ({ variant, onRetry }: InviteFallbackProps) => {
  const { t } = useTranslation();

  const title =
    variant === "missing-token"
      ? t("errors.missingTokenTitle")
      : variant === "not-found"
        ? t("errors.notFoundTitle")
        : t("errors.genericTitle");

  const body =
    variant === "missing-token"
      ? t("errors.missingTokenBody")
      : variant === "not-found"
        ? t("errors.notFoundBody")
        : t("errors.genericBody");

  return (
    // with flex-col, justify-center will center the content vertically while items-center will center the content horizontally (swap the axis; justify-center is always for the main axis)
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-6 text-center">
      <WeddingLogo aria-hidden="true" className="mb-8 h-auto w-32" />
      <h1 className="font-display text-2xl text-ink">{title}</h1>
      <p className="mt-3 text-sm leading-relaxed text-muted">{body}</p>
      {variant === "error" && onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-6 cursor-pointer rounded-2xl border-2 border-rosegold bg-ink px-6 py-3 text-xs font-extrabold tracking-widest text-surface uppercase focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
        >
          {t("errors.retry")}
        </button>
      )}
    </main>
  );
};

export default InviteFallback;
