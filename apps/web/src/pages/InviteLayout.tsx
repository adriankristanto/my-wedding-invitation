import { useCallback, useEffect, useRef, useState } from "react";
import { Outlet, useLocation, useParams } from "react-router";
import { useTranslation } from "react-i18next";
import type {
  GuestDto,
  UpsertRsvpRequest,
  UpsertWishRequest
} from "@my-wedding-invitation/shared";
import { ApiError, getInvite, upsertRsvp, upsertWish } from "../api/client";
import LoadingScreen from "../components/LoadingScreen";
import NavigationBar from "../components/NavigationBar";
import InviteFallback from "../components/InviteFallback";
import type {
  InviteOutletContext,
  SubmissionState
} from "../hooks/useInviteContext";

type FetchResult =
  | { requestKey: string; status: "loaded"; guest: GuestDto }
  | { requestKey: string; status: "not-found" }
  | { requestKey: string; status: "error" };

const InviteLayout = () => {
  const { token } = useParams();
  const { pathname, hash } = useLocation();
  const { t } = useTranslation();
  const [retryCount, setRetryCount] = useState(0);
  const [result, setResult] = useState<FetchResult | null>(null);
  const [rsvpSubmissionEntry, setRsvpSubmissionEntry] = useState<{
    requestKey: string;
    state: SubmissionState<UpsertRsvpRequest>;
  } | null>(null);
  const [wishSubmissionEntry, setWishSubmissionEntry] = useState<{
    requestKey: string;
    state: SubmissionState<UpsertWishRequest>;
  } | null>(null);
  const mainRef = useRef<HTMLElement>(null);
  const prevPathnameRef = useRef(pathname);

  const requestKey = `${token ?? ""}:${retryCount}`;
  const isLoaded =
    result?.requestKey === requestKey && result.status === "loaded";
  const rsvpSubmission: SubmissionState<UpsertRsvpRequest> =
    rsvpSubmissionEntry?.requestKey === requestKey
      ? rsvpSubmissionEntry.state
      : { status: "idle" };
  const wishSubmission: SubmissionState<UpsertWishRequest> =
    wishSubmissionEntry?.requestKey === requestKey
      ? wishSubmissionEntry.state
      : { status: "idle" };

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

    getInvite(token)
      .then((guest) => {
        if (!isCancelled) {
          setResult({ requestKey, status: "loaded", guest });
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
    };
  }, [token, requestKey]);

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

  if (!token) {
    return (
      <>
        <meta name="robots" content="noindex, nofollow" />
        <InviteFallback variant="missing-token" />
      </>
    );
  }

  if (result?.requestKey !== requestKey) {
    return (
      <>
        <meta name="robots" content="noindex, nofollow" />
        <LoadingScreen />
      </>
    );
  }

  if (result.status === "not-found") {
    return (
      <>
        <meta name="robots" content="noindex, nofollow" />
        <InviteFallback variant="not-found" />
      </>
    );
  }

  if (result.status === "error") {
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

  const homeTo = `/i/${encodeURIComponent(token)}`;
  const outletContext: InviteOutletContext = {
    guest: result.guest,
    token,
    updateGuest,
    rsvpSubmission,
    submitRsvp,
    clearRsvpError,
    wishSubmission,
    submitWish,
    clearWishError
  };

  return (
    <>
      <meta name="robots" content="noindex, nofollow" />
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-ink focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-surface"
      >
        {t("skipToContent")}
      </a>
      <div className="flex min-h-dvh flex-col">
        <NavigationBar homeTo={homeTo} />
        <main
          ref={mainRef}
          id="main-content"
          tabIndex={-1}
          className="flex flex-1 flex-col focus:outline-none"
        >
          <Outlet context={outletContext} />
        </main>
      </div>
    </>
  );
};

export default InviteLayout;
