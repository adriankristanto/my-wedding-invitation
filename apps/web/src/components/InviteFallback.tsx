import { useLayoutEffect } from "react";
import { useLocation } from "react-router";
import { applyInitialLanguage } from "../i18n";
import { useTranslation } from "react-i18next";
import NavigationBar from "./NavigationBar";

type FallbackVariant = "missing-token" | "not-found" | "error";

type InviteFallbackProps = {
  variant: FallbackVariant;
  onRetry?: () => void;
};

const InviteFallback = ({ variant, onRetry }: InviteFallbackProps) => {
  const { t } = useTranslation();
  const { search } = useLocation();
  useLayoutEffect(() => {
    applyInitialLanguage(search);
  }, [search]);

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
    <div className="flex min-h-dvh flex-col">
      <NavigationBar />
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center px-6 pb-14 text-center">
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
    </div>
  );
};

export default InviteFallback;
