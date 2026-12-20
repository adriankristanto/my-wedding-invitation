import { mountSound, unlock } from "../audio/sound";
import {
  Suspense,
  useCallback,
  useEffect,
  useEffectEvent,
  useRef,
  useState
} from "react";
import { Outlet, useLocation, useNavigate, useParams } from "react-router";
import { useTranslation } from "react-i18next";
import type {
  GuestDto,
  UpsertCharacterRequest,
  UpsertRsvpRequest,
  UpsertWishRequest
} from "@my-wedding-invitation/shared";
import {
  ApiError,
  getInvite,
  upsertCharacter,
  upsertRsvp,
  upsertWish
} from "../api/client";
import { applyExperienceReset } from "../experience";
import { createInvitePaths } from "../invitePaths";
import { applyInitialLanguage, languageHint } from "../i18n";
import heroMainUrl from "../assets/hero-main.webp";
import WeddingLogo from "../assets/wedding-logo.svg?react";
import ResetNotice from "../components/ResetNotice";
import LoadingScreen from "../components/LoadingScreen";
import NavigationBar from "../components/NavigationBar";
import InviteFallback from "../components/InviteFallback";
import RouteErrorBoundary from "../components/RouteErrorBoundary";
import type {
  InviteOutletContext,
  SubmissionState
} from "../hooks/useInviteContext";

type FetchResult =
  | {
      requestKey: string;
      status: "loaded";
      guest: GuestDto;
      resetFailed: boolean;
      startsOnHero: boolean;
      playIntro: boolean;
    }
  | { requestKey: string; status: "not-found" }
  | { requestKey: string; status: "error" };

type ImageResult = "ready" | "error" | "timeout";

const HERO_IMAGE_MAX_WAIT_MS = 4000;

const waitForImageReady = (
  src: string,
  maxWaitMs: number,
  onResult: (result: ImageResult) => void
): (() => void) => {
  let settled = false;
  const finish = (outcome: ImageResult) => {
    if (settled) return;
    settled = true;
    window.clearTimeout(timeoutId);
    onResult(outcome);
  };

  const timeoutId = window.setTimeout(() => finish("timeout"), maxWaitMs);

  const img = new Image();
  img.onerror = () => finish("error");
  img.src = src;

  if (typeof img.decode === "function") {
    img.decode().then(
      () => finish("ready"),
      () => finish("error")
    );
  } else if (img.complete) {
    // if the image is already cached, wait for one microtask to make the function consistently asynchronous instead of sometimes synchronous and sometimes asynchronous
    // also, if we don't wait by one microtask, finish will call onResult, which calls setState synchronously, triggering React 19's set-state-in-effect error
    void Promise.resolve().then(() =>
      finish(img.naturalWidth > 0 ? "ready" : "error")
    );
  } else {
    img.onload = () => finish("ready");
  }

  return () => {
    settled = true;
    window.clearTimeout(timeoutId);
    img.onload = null;
    img.onerror = null;
  };
};

const isHeroPath = (pathname: string, token: string): boolean => {
  // strips trailing slashes, e.g., `/i/token/` → `/i/token`
  const normalized = pathname.replace(/\/+$/, "");
  return (
    normalized === `/i/${encodeURIComponent(token)}` ||
    normalized === `/i/${token}`
  );
};

const prefersReducedMotion = (): boolean =>
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

const InviteLayout = () => {
  const { token } = useParams();
  const { pathname, hash, search } = useLocation();
  const navigate = useNavigate();
  // Read the current query without refetching on language or POV changes.
  const prepareVisit = useEffectEvent((guest: GuestDto) => {
    const params = new URLSearchParams(search);
    const reset =
      token && isHeroPath(pathname, token) && params.has("reset")
        ? applyExperienceReset(params)
        : undefined;
    if (reset === "complete") {
      params.delete("reset");
      void navigate(
        { pathname, search: params.toString(), hash },
        { replace: true }
      );
    }
    applyInitialLanguage(search, guest.defaultLanguage);
    return reset === "failed";
  });
  const { t } = useTranslation();
  const [retryCount, setRetryCount] = useState(0);
  const [result, setResult] = useState<FetchResult | null>(null);
  const [openedKey, setOpenedKey] = useState<string | null>(null);
  const [heroImageEntry, setHeroImageEntry] = useState<{
    requestKey: string;
    status: ImageResult;
  } | null>(null);
  const [introDoneKey, setIntroDoneKey] = useState<string | null>(null);
  const [rsvpSubmissionEntry, setRsvpSubmissionEntry] = useState<{
    requestKey: string;
    state: SubmissionState<UpsertRsvpRequest>;
  } | null>(null);
  const [wishSubmissionEntry, setWishSubmissionEntry] = useState<{
    requestKey: string;
    state: SubmissionState<UpsertWishRequest>;
  } | null>(null);
  const [characterSubmissionEntry, setCharacterSubmissionEntry] = useState<{
    requestKey: string;
    state: SubmissionState<UpsertCharacterRequest>;
  } | null>(null);
  const mainRef = useRef<HTMLElement>(null);
  const prevPathnameRef = useRef(pathname);
  const pathnameRef = useRef(pathname);

  const requestKey = `${token ?? ""}:${retryCount}`;
  const activeResult = result?.requestKey === requestKey ? result : null;
  const isLoading = activeResult === null;
  const loadedGuest =
    activeResult?.status === "loaded" ? activeResult.guest : null;
  const isLoaded = loadedGuest !== null;
  const isOnHero = Boolean(token && isHeroPath(pathname, token));
  const needsOpening =
    activeResult?.status === "loaded" &&
    activeResult.startsOnHero &&
    isOnHero &&
    openedKey !== requestKey;
  useEffect(() => {
    if (isLoaded && !needsOpening) return mountSound();
  }, [isLoaded, needsOpening]);

  function openInvitation() {
    // Mobile browsers need the audio context unlocked inside the tap itself.
    unlock();
    setOpenedKey(requestKey);
  }

  const heroImageStatus =
    heroImageEntry?.requestKey === requestKey ? heroImageEntry.status : null;
  const isHeroImageUnavailable =
    heroImageStatus === "error" || heroImageStatus === "timeout";
  const isSplashActive =
    needsOpening ||
    Boolean(
      activeResult?.status === "loaded" &&
      activeResult.playIntro &&
      introDoneKey !== requestKey &&
      !isHeroImageUnavailable &&
      isOnHero
    );
  const isRevealingIntro =
    isSplashActive && !needsOpening && heroImageStatus === "ready";
  const rsvpSubmission: SubmissionState<UpsertRsvpRequest> =
    rsvpSubmissionEntry?.requestKey === requestKey
      ? rsvpSubmissionEntry.state
      : { status: "idle" };
  const wishSubmission: SubmissionState<UpsertWishRequest> =
    wishSubmissionEntry?.requestKey === requestKey
      ? wishSubmissionEntry.state
      : { status: "idle" };
  const characterSubmission: SubmissionState<UpsertCharacterRequest> =
    characterSubmissionEntry?.requestKey === requestKey
      ? characterSubmissionEntry.state
      : { status: "idle" };

  useEffect(() => {
    // pathname change should not re-trigger getInvite useEffect, so we store it in useRef
    pathnameRef.current = pathname;
  }, [pathname]);

  useEffect(() => {
    // handles switching to a different token (/i/tokenA → /i/tokenB): pathname changes while tokenB is still loading
    // while loading, mainRef.current is null
    if (!isLoaded) return;
    if (prevPathnameRef.current !== pathname) {
      prevPathnameRef.current = pathname;
      if (!hash) {
        window.scrollTo(0, 0);
        mainRef.current?.focus({ preventScroll: true });
      }
    }
  }, [pathname, hash, isLoaded]);

  useEffect(() => {
    if (!token) return;

    let isCancelled = false;
    const startsOnHero = isHeroPath(pathnameRef.current, token);
    const shouldPlayIntro = startsOnHero && !prefersReducedMotion();

    const cancelImageWait = shouldPlayIntro
      ? waitForImageReady(heroMainUrl, HERO_IMAGE_MAX_WAIT_MS, (status) => {
          if (!isCancelled) {
            setHeroImageEntry({ requestKey, status });
          }
        })
      : undefined;

    getInvite(token)
      .then((guest) => {
        if (!isCancelled) {
          const resetFailed = prepareVisit(guest);
          setResult({
            resetFailed,
            requestKey,
            status: "loaded",
            guest,
            startsOnHero,
            playIntro: shouldPlayIntro
          });
        }
      })
      .catch((error: unknown) => {
        if (isCancelled) return;
        if (error instanceof ApiError && error.status === 404) {
          setResult({ requestKey, status: "not-found" });
        } else {
          setResult({ requestKey, status: "error" });
        }
      });

    return () => {
      isCancelled = true;
      cancelImageWait?.();
    };
  }, [token, requestKey]);

  const handleIntroRevealComplete = useCallback(() => {
    setIntroDoneKey(requestKey);
  }, [requestKey]);

  const updateGuest = useCallback(
    (updater: (prev: GuestDto) => GuestDto) => {
      setResult((prev) => {
        if (
          !prev ||
          prev.requestKey !== requestKey ||
          prev.status !== "loaded"
        ) {
          return prev;
        }
        return {
          ...prev,
          guest: updater(prev.guest)
        };
      });
    },
    [requestKey]
  );

  const clearRsvpError = useCallback(() => {
    setRsvpSubmissionEntry((current) =>
      current?.requestKey === requestKey && current.state.status === "error"
        ? null
        : current
    );
  }, [requestKey]);

  const submitRsvp = useCallback(
    async (payload: UpsertRsvpRequest): Promise<boolean> => {
      if (!token) return false;
      setRsvpSubmissionEntry({
        requestKey,
        state: { status: "submitting", payload }
      });
      try {
        const updatedRsvp = await upsertRsvp(token, payload);
        updateGuest((prev) => ({
          ...prev,
          rsvp: updatedRsvp
        }));
        /**
         * Trace tokenA finishing late while tokenB is active:
         * 1. tokenA clicks Submit (slow network).
         * 2. URL switches to tokenB, and tokenB also clicks Submit → current in state is now tokenB's submission!
         * 3. Slow tokenA finally finishes and checks current?.requestKey === requestKey ("tokenB:0" === "tokenA:0"→ false).
         * 4. Returning current leaves tokenB's active submission untouched instead of accidentally wiping it! (And if tokenB hadn't submitted yet, tokenB already derives { status: "idle" } anyway because "tokenA:0" !== "tokenB:0"!)
         * So, we need to return current instead of null if the two tokens don't match
         */
        setRsvpSubmissionEntry((current) =>
          current?.requestKey === requestKey ? null : current
        );
        return true;
      } catch {
        setRsvpSubmissionEntry((current) =>
          current?.requestKey === requestKey
            ? { requestKey, state: { status: "error", payload } }
            : current
        );
        return false;
      }
    },
    [token, requestKey, updateGuest]
  );

  const clearWishError = useCallback(() => {
    setWishSubmissionEntry((current) =>
      current?.requestKey === requestKey && current.state.status === "error"
        ? null
        : current
    );
  }, [requestKey]);

  const submitWish = useCallback(
    async (payload: UpsertWishRequest): Promise<boolean> => {
      if (!token) return false;
      setWishSubmissionEntry({
        requestKey,
        state: { status: "submitting", payload }
      });
      try {
        const savedWish = await upsertWish(token, payload);
        updateGuest((prev) => ({
          ...prev,
          wish: savedWish
        }));
        setWishSubmissionEntry((current) =>
          current?.requestKey === requestKey ? null : current
        );
        return true;
      } catch {
        setWishSubmissionEntry((current) =>
          current?.requestKey === requestKey
            ? { requestKey, state: { status: "error", payload } }
            : current
        );
        return false;
      }
    },
    [token, requestKey, updateGuest]
  );

  const clearCharacterError = useCallback(() => {
    setCharacterSubmissionEntry((current) =>
      current?.requestKey === requestKey && current.state.status === "error"
        ? null
        : current
    );
  }, [requestKey]);

  const submitCharacter = useCallback(
    async (payload: UpsertCharacterRequest): Promise<boolean> => {
      if (!token) return false;
      setCharacterSubmissionEntry({
        requestKey,
        state: { status: "submitting", payload }
      });
      try {
        const savedCharacter = await upsertCharacter(token, payload);
        updateGuest((prev) => ({
          ...prev,
          character: savedCharacter
        }));
        setCharacterSubmissionEntry((current) =>
          current?.requestKey === requestKey ? null : current
        );
        return true;
      } catch {
        setCharacterSubmissionEntry((current) =>
          current?.requestKey === requestKey
            ? { requestKey, state: { status: "error", payload } }
            : current
        );
        return false;
      }
    },
    [token, requestKey, updateGuest]
  );

  if (!token) {
    return (
      <>
        <meta name="robots" content="noindex, nofollow" />
        <InviteFallback variant="missing-token" />
      </>
    );
  }

  if (activeResult?.status === "not-found") {
    return (
      <>
        <meta name="robots" content="noindex, nofollow" />
        <InviteFallback variant="not-found" />
      </>
    );
  }

  if (activeResult?.status === "error") {
    return (
      <>
        <meta name="robots" content="noindex, nofollow" />
        <InviteFallback
          variant="error"
          onRetry={() => setRetryCount((count) => count + 1)}
        />
      </>
    );
  }

  const paths = createInvitePaths(token, languageHint(search));
  const outletContext: InviteOutletContext | null = loadedGuest
    ? {
        guest: loadedGuest,
        token,
        paths,
        isIntroActive: isSplashActive,
        updateGuest,
        rsvpSubmission,
        submitRsvp,
        clearRsvpError,
        wishSubmission,
        submitWish,
        clearWishError,
        characterSubmission,
        submitCharacter,
        clearCharacterError
      }
    : null;

  return (
    <>
      <meta name="robots" content="noindex, nofollow" />
      {outletContext && (
        <div
          inert={isSplashActive}
          aria-hidden={isSplashActive || undefined}
          className={isSplashActive ? "h-dvh overflow-hidden" : undefined}
        >
          <a
            href="#main-content"
            className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-ink focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-surface"
          >
            {t("skipToContent")}
          </a>
          <div className="flex min-h-dvh flex-col">
            <NavigationBar homeTo={paths.home} />
            <main
              ref={mainRef}
              id="main-content"
              tabIndex={-1}
              className="flex flex-1 flex-col focus:outline-none"
            >
              {/* require pathname to reset the error boundary. without it, clicking "back to home" button will just change the outlet, but never unmount the error boundary since the error boundary is the parent of the outlet */}
              <RouteErrorBoundary homeTo={paths.home} resetKey={pathname}>
                <Suspense
                  key={pathname}
                  fallback={
                    <div
                      role="status"
                      aria-live="polite"
                      className="mx-auto flex w-full max-w-md flex-1 items-center justify-center bg-ink"
                    >
                      <WeddingLogo
                        aria-hidden="true"
                        className="h-auto w-20 animate-pulse"
                      />
                      <span className="sr-only">{t("loading.status")}</span>
                    </div>
                  }
                >
                  <Outlet context={outletContext} />
                </Suspense>
              </RouteErrorBoundary>
            </main>
          </div>
        </div>
      )}
      {(isLoading || isSplashActive) && (
        <LoadingScreen
          key={requestKey}
          onOpen={needsOpening ? openInvitation : undefined}
          mode={isRevealingIntro ? "revealing" : "loading"}
          onRevealComplete={handleIntroRevealComplete}
        />
      )}
      {activeResult?.status === "loaded" && (
        <ResetNotice
          key={`reset-${requestKey}`}
          failed={activeResult.resetFailed}
        />
      )}
    </>
  );
};

export default InviteLayout;
