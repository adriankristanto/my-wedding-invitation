import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import heroMainUrl from "../assets/hero-main.webp";
import WeddingLogo from "../assets/wedding-logo.svg?react";

type LoadingScreenProps = {
  mode?: "loading" | "revealing";
  onRevealComplete?: () => void;
};

// logo glide + dark backdrop fade
const REVEAL_TRANSITION_MS = 1200;
// gold → white SVG cross-fade
const LOGO_MORPH_DURATION_MS = 900;
// small safety cushion before unmounting.
const REVEAL_COMPLETE_BUFFER_MS = 50;
const REVEAL_DURATION_MS =
  Math.max(REVEAL_TRANSITION_MS, LOGO_MORPH_DURATION_MS) +
  REVEAL_COMPLETE_BUFFER_MS;

const LoadingScreen = ({
  mode = "loading",
  onRevealComplete
}: LoadingScreenProps) => {
  const { t } = useTranslation();
  const logoRef = useRef<HTMLDivElement>(null);
  // we use ref here to avoid re-rendering the component when onRevealComplete changes, which would reset the reveal animation timer
  const onRevealCompleteRef = useRef(onRevealComplete);
  const [revealState, setRevealState] = useState<{
    started: boolean;
    transform: string | null;
  }>({ started: false, transform: null });

  // keeps onRevealCompleteRef up to date with the latest onRevealComplete prop value
  useEffect(() => {
    onRevealCompleteRef.current = onRevealComplete;
  }, [onRevealComplete]);

  useEffect(() => {
    if (mode !== "revealing") return;

    const frameId = window.requestAnimationFrame(() => {
      const logoEl = logoRef.current;
      // the actual logo in the hero page
      const targetEl = document.querySelector("[data-hero-logo]");
      let transform: string | null = null;

      if (logoEl && targetEl) {
        const logoRect = logoEl.getBoundingClientRect();
        const targetRect = targetEl.getBoundingClientRect();

        if (logoRect.width > 0 && targetRect.width > 0) {
          const dx =
            targetRect.left +
            targetRect.width / 2 -
            (logoRect.left + logoRect.width / 2);
          const dy =
            targetRect.top +
            targetRect.height / 2 -
            (logoRect.top + logoRect.height / 2);
          const scale = targetRect.width / logoRect.width;
          transform = `translate3d(${dx}px, ${dy}px, 0) scale(${scale})`;
        }
      }

      setRevealState({ started: true, transform });
    });

    // this gets called when the animation is done, not indicate when the animation should start
    const timeoutId = window.setTimeout(() => {
      onRevealCompleteRef.current?.();
    }, REVEAL_DURATION_MS);

    return () => {
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(timeoutId);
    };
  }, [mode]);

  const isRevealing = mode === "revealing";
  const isAnimatingReveal = isRevealing && revealState.started;

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center overflow-hidden ${
        isRevealing ? "pointer-events-none" : ""
      }`}
      role={isRevealing ? undefined : "status"}
      aria-live={isRevealing ? undefined : "polite"}
      aria-hidden={isRevealing || undefined}
    >
      <div
        style={{ transitionDuration: `${REVEAL_TRANSITION_MS}ms` }}
        className={`absolute inset-0 bg-night transition-opacity ease-out ${
          isAnimatingReveal ? "opacity-0" : "opacity-100"
        }`}
      >
        <img
          className="pointer-events-none size-full object-cover opacity-15"
          src={heroMainUrl}
          alt=""
          aria-hidden="true"
        />
      </div>

      <div
        ref={logoRef}
        style={{
          transitionDuration: isRevealing
            ? `${REVEAL_TRANSITION_MS}ms`
            : undefined,
          transform:
            isAnimatingReveal && revealState.transform
              ? revealState.transform
              : undefined
        }}
        className={`relative w-48 max-w-[60%] will-change-transform ${
          isRevealing
            ? "transition-[transform,opacity] ease-[cubic-bezier(0.22,1,0.36,1)]"
            : "animate-pulse"
        } ${isAnimatingReveal && !revealState.transform ? "opacity-0" : "opacity-100"}`}
      >
        {/* two logos for colour transition; since the original gold logo has a gradient, we can't use color-transition */}
        <WeddingLogo
          aria-hidden="true"
          style={{ transitionDuration: `${LOGO_MORPH_DURATION_MS}ms` }}
          className={`block h-auto w-full transition-opacity ease-out ${
            isAnimatingReveal ? "opacity-0" : "opacity-100"
          }`}
        />
        <WeddingLogo
          aria-hidden="true"
          style={{ transitionDuration: `${LOGO_MORPH_DURATION_MS}ms` }}
          className={`pointer-events-none absolute inset-0 size-full transition-opacity ease-out [&_path]:fill-white ${
            isAnimatingReveal ? "opacity-100" : "opacity-0"
          }`}
        />
      </div>

      {!isRevealing && <span className="sr-only">{t("loading.status")}</span>}
    </div>
  );
};

export default LoadingScreen;
