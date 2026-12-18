import { Mail, Volume2, VolumeX } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useAudioStore } from "../stores/useAudioStore";
import heroMainUrl from "../assets/hero-main.webp";
import WeddingLogo from "../assets/wedding-logo.svg?react";

type LoadingScreenProps = {
  mode?: "loading" | "revealing";
  onOpen?: () => void;
  onRevealComplete?: () => void;
};

type RevealState = {
  started: boolean;
  logoTransform: string | null;
  imageTransform: string | null;
  imageClipPath: string | null;
};

const REVEAL_TRANSITION_MS = 1200;
const LOGO_MORPH_DURATION_MS = 900;
const REVEAL_COMPLETE_BUFFER_MS = 50;
const REVEAL_DURATION_MS =
  Math.max(REVEAL_TRANSITION_MS, LOGO_MORPH_DURATION_MS) +
  REVEAL_COMPLETE_BUFFER_MS;

const LoadingScreen = ({
  mode = "loading",
  onOpen,
  onRevealComplete
}: LoadingScreenProps) => {
  const { t } = useTranslation();
  const { isMuted, toggleMute } = useAudioStore();
  const SoundIcon = isMuted ? VolumeX : Volume2;
  const openRef = useRef<HTMLButtonElement>(null);
  const waitingForTap = Boolean(onOpen);
  useEffect(() => {
    // The invitation behind the cover is inert until this button is activated.
    if (waitingForTap && document.activeElement === document.body) {
      openRef.current?.focus({ preventScroll: true });
    }
  }, [waitingForTap]);

  const overlayRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const logoRef = useRef<HTMLDivElement>(null);
  // we use ref here to avoid useEffect being run on every re-render when onRevealComplete changes, which would reset the reveal animation timer
  const onRevealCompleteRef = useRef(onRevealComplete);
  const [revealState, setRevealState] = useState<RevealState>({
    started: false,
    logoTransform: null,
    imageTransform: null,
    imageClipPath: null
  });

  // keeps onRevealCompleteRef up to date with the latest onRevealComplete prop value
  useEffect(() => {
    onRevealCompleteRef.current = onRevealComplete;
  }, [onRevealComplete]);

  useEffect(() => {
    if (mode !== "revealing") return;

    const frameId = window.requestAnimationFrame(() => {
      const overlayEl = overlayRef.current;
      const imageEl = imageRef.current;
      const logoEl = logoRef.current;
      // the actual hero image and logo in the hero page
      const targetImageEl = document.querySelector("[data-hero-image]");
      const targetLogoEl = document.querySelector("[data-hero-logo]");

      let logoTransform: string | null = null;
      let imageTransform: string | null = null;
      let imageClipPath: string | null = null;

      if (logoEl && targetLogoEl) {
        const logoRect = logoEl.getBoundingClientRect();
        const targetRect = targetLogoEl.getBoundingClientRect();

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
          logoTransform = `translate3d(${dx}px, ${dy}px, 0) scale(${scale})`;
        }
      }

      if (overlayEl && imageEl && targetImageEl) {
        const overlayRect = overlayEl.getBoundingClientRect();
        const imageRect = imageEl.getBoundingClientRect();
        const targetRect = targetImageEl.getBoundingClientRect();

        if (
          overlayRect.width > 0 &&
          imageRect.width > 0 &&
          imageRect.height > 0 &&
          targetRect.width > 0 &&
          targetRect.height > 0
        ) {
          const dx =
            targetRect.left +
            targetRect.width / 2 -
            (imageRect.left + imageRect.width / 2);
          const dy =
            targetRect.top +
            targetRect.height / 2 -
            (imageRect.top + imageRect.height / 2);
          const scale = Math.max(
            targetRect.width / imageRect.width,
            targetRect.height / imageRect.height
          );
          imageTransform = `translate3d(${dx}px, ${dy}px, 0) scale(${scale})`;

          const clipTop = Math.max(0, targetRect.top - overlayRect.top);
          const clipRight = Math.max(0, overlayRect.right - targetRect.right);
          const clipBottom = Math.max(
            0,
            overlayRect.bottom - targetRect.bottom
          );
          const clipLeft = Math.max(0, targetRect.left - overlayRect.left);
          imageClipPath = `inset(${clipTop}px ${clipRight}px ${clipBottom}px ${clipLeft}px)`;
        }
      }

      setRevealState({
        started: true,
        logoTransform,
        imageTransform,
        imageClipPath
      });
    });

    // this gets called when the animation is done, not indicate when the animation should start
    const timeoutId = window.setTimeout(() => {
      onRevealCompleteRef.current?.();
    }, REVEAL_DURATION_MS);

    // Finish immediately if the viewport resizes/rotates mid-reveal so stale coordinates never misplace the photo or logo
    const handleViewportChange = () => {
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(timeoutId);
      // immediately call onRevealCompleteRef.current() to set the intro done key, making isSplashActive false, unmounting the LoadingScreen component, and revealing the hero page
      onRevealCompleteRef.current?.();
    };
    window.addEventListener("resize", handleViewportChange);
    window.addEventListener("orientationchange", handleViewportChange);

    return () => {
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(timeoutId);
      window.removeEventListener("resize", handleViewportChange);
      window.removeEventListener("orientationchange", handleViewportChange);
    };
  }, [mode]);

  const isRevealing = mode === "revealing";
  const isAnimatingReveal = isRevealing && revealState.started;

  return (
    <div
      ref={overlayRef}
      className={`fixed inset-0 z-50 flex items-center justify-center overflow-hidden ${
        isRevealing ? "pointer-events-none" : ""
      }`}
      role={isRevealing || onOpen ? undefined : "status"}
      aria-live={isRevealing || onOpen ? undefined : "polite"}
      aria-hidden={isRevealing || undefined}
    >
      {/* Solid dark curtain that fades out to reveal the navbar and greeting */}
      <div
        style={{ transitionDuration: `${REVEAL_TRANSITION_MS}ms` }}
        className={`absolute inset-0 bg-night transition-opacity ease-out ${
          isAnimatingReveal ? "opacity-0" : "opacity-100"
        }`}
      />

      {/* Hero photo layer: zooms out, glides, clips into [data-hero-image], and brightens 15% -> 100% */}
      <div
        style={{
          transitionDuration: isRevealing
            ? `${REVEAL_TRANSITION_MS}ms`
            : undefined,
          clipPath:
            isAnimatingReveal && revealState.imageClipPath
              ? revealState.imageClipPath
              : "inset(0px 0px 0px 0px)"
        }}
        className={`pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden ${
          isRevealing
            ? "transition-[clip-path,opacity] ease-[cubic-bezier(0.22,1,0.36,1)]"
            : ""
        } ${isAnimatingReveal && !revealState.imageTransform ? "opacity-0" : "opacity-100"}`}
      >
        <img
          ref={imageRef}
          style={{
            transitionDuration: isRevealing
              ? `${REVEAL_TRANSITION_MS}ms`
              : undefined,
            transform:
              isAnimatingReveal && revealState.imageTransform
                ? revealState.imageTransform
                : undefined
          }}
          className={`aspect-3/2 w-[max(100vw,150dvh)] max-w-none shrink-0 will-change-transform ${
            isRevealing
              ? "transition-[transform,opacity] ease-[cubic-bezier(0.22,1,0.36,1)]"
              : ""
          } ${isAnimatingReveal && revealState.imageTransform ? "opacity-100" : "opacity-15"}`}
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
            isAnimatingReveal && revealState.logoTransform
              ? revealState.logoTransform
              : undefined
        }}
        className={`relative w-48 max-w-[60%] will-change-transform ${
          isRevealing
            ? "transition-[transform,opacity] ease-[cubic-bezier(0.22,1,0.36,1)]"
            : onOpen
              ? ""
              : "motion-safe:animate-pulse"
        } ${isAnimatingReveal && !revealState.logoTransform ? "opacity-0" : "opacity-100"}`}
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

      {onOpen && (
        <div className="absolute inset-0 flex flex-col items-center gap-1.5 overflow-y-auto text-white">
          <button
            type="button"
            ref={openRef}
            onClick={onOpen}
            className="press-fade mt-[min(calc(50dvh+5rem),calc(100dvh-8rem))] flex shrink-0 cursor-pointer items-center gap-2 rounded-full border border-white/70 bg-night/40 px-5 py-3 text-sm font-semibold transition-colors after:absolute after:inset-0 hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-offset-4"
          >
            <Mail aria-hidden="true" size={18} />
            {t("loading.open")}
          </button>
          <button
            type="button"
            onClick={toggleMute}
            className="relative flex items-center gap-1.5 min-h-12 min-w-32 cursor-pointer rounded-full border border-white/80 bg-white/10 px-4 text-sm font-semibold transition-colors hover:bg-white/20 active:bg-white/30 focus-visible:outline-2 focus-visible:outline-offset-4"
            aria-label={isMuted ? t("loading.unmute") : t("loading.mute")}
          >
            <SoundIcon aria-hidden="true" size={16} />
            {isMuted ? t("loading.muted") : t("loading.withMusic")}
          </button>
        </div>
      )}
      {!onOpen && !isRevealing && (
        <span className="sr-only">{t("loading.status")}</span>
      )}
    </div>
  );
};

export default LoadingScreen;
