import heroMainUrl from "../assets/hero-main.webp";
import WeddingLogo from "../assets/wedding-logo.svg?react";
import { useTranslation } from "react-i18next";

const LoadingScreen = () => {
  const { t } = useTranslation();

  return (
    <div
      className="min-h-dvh bg-night relative overflow-hidden flex items-center justify-center"
      role="status"
      aria-live="polite"
    >
      <img
        className="absolute inset-0 size-full opacity-15 object-cover pointer-events-none"
        src={heroMainUrl}
        alt=""
        aria-hidden="true"
      />
      <WeddingLogo
        className="relative animate-pulse h-auto w-48 max-w-[60%]"
        aria-hidden="true"
      />
      <span className="sr-only">{t("loading.status")}</span>
    </div>
  );
};

export default LoadingScreen;
