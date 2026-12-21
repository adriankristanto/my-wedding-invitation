import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation } from "react-router";
import { useInviteContext } from "../hooks/useInviteContext";
import RsvpSummarySection from "../components/confirmed/RsvpSummarySection";
import WeddingWishesSection from "../components/confirmed/WeddingWishesSection";
import JoinGameSection from "../components/confirmed/JoinGameSection";
import Credits from "../components/Credits";

const SCROLL_INTERACTION_KEYS = new Set([
  "ArrowDown",
  "ArrowUp",
  "PageDown",
  "PageUp",
  "Home",
  "End",
  " ",
  "Tab"
]);

const ConfirmedPage = () => {
  const { hash } = useLocation();
  const { token } = useInviteContext();
  const [settledToken, setSettledToken] = useState<string | null>(null);
  const userInteractedRef = useRef(false);

  // Only the avatar anchor sits below the feed. Reviewing a wish can scroll and
  // focus immediately, without a second jump when the request settles.
  const waitingForFeed = hash === "#avatar" && settledToken !== token;

  const handleInitialFeedSettle = useCallback(() => {
    setSettledToken(token);
  }, [token]);

  useEffect(() => {
    if (!waitingForFeed) return;
    userInteractedRef.current = false;

    const markUserInteracted = () => {
      userInteractedRef.current = true;
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (SCROLL_INTERACTION_KEYS.has(event.key)) {
        userInteractedRef.current = true;
      }
    };

    window.addEventListener("wheel", markUserInteracted, { passive: true });
    window.addEventListener("touchmove", markUserInteracted, { passive: true });
    window.addEventListener("pointerdown", markUserInteracted, {
      passive: true
    });
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("wheel", markUserInteracted);
      window.removeEventListener("touchmove", markUserInteracted);
      window.removeEventListener("pointerdown", markUserInteracted);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [waitingForFeed]);

  useEffect(() => {
    if (!hash || waitingForFeed) return;
    if (hash === "#avatar" && userInteractedRef.current) return;

    const target = document.getElementById(hash.slice(1));
    if (!target) return;
    const prefersReducedMotion =
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    target.scrollIntoView?.({
      behavior: prefersReducedMotion ? "auto" : "smooth"
    });
    target.focus({ preventScroll: true });
  }, [hash, waitingForFeed]);

  return (
    <div className="mx-auto w-full max-w-md bg-ink wrap-anywhere">
      <RsvpSummarySection />
      <WeddingWishesSection onInitialFeedSettle={handleInitialFeedSettle} />
      <JoinGameSection />
      <div className="px-6 pb-10">
        <Credits />
      </div>
    </div>
  );
};

export default ConfirmedPage;
