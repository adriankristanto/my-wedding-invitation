import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation } from "react-router";
import { useInviteContext } from "../hooks/useInviteContext";
import RsvpSummarySection from "../components/confirmed/RsvpSummarySection";
import WeddingWishesSection from "../components/confirmed/WeddingWishesSection";
import JoinGameSection from "../components/confirmed/JoinGameSection";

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

  const wishesSettled = settledToken === token;

  const handleInitialFeedSettle = useCallback(() => {
    setSettledToken(token);
  }, [token]);

  // Track intentional user scrolling/interaction while waiting for the wishes feed to settle
  useEffect(() => {
    if (!hash || wishesSettled) return;
    // while the wishes is not settled and there is a hash, we want to track if the user has interacted with the page (scrolling, touching, clicking, or pressing keys) so that we don't auto-scroll to the hash target if they have.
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
  }, [hash, wishesSettled]);

  useEffect(() => {
    if (!hash || !wishesSettled || userInteractedRef.current) return;

    // if there is a hash and the wishes feed has settled and the user hasn't interacted with the page, we want to scroll to the target element (if it exists) and focus it for accessibility.

    const target = document.getElementById(hash.slice(1));
    if (!target) return;
    const prefersReducedMotion =
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    target.scrollIntoView?.({
      behavior: prefersReducedMotion ? "auto" : "smooth"
    });
    target.focus({ preventScroll: true });
  }, [hash, wishesSettled]);

  return (
    <div className="mx-auto w-full max-w-md bg-ink wrap-anywhere">
      <RsvpSummarySection />
      <WeddingWishesSection onInitialFeedSettle={handleInitialFeedSettle} />
      <JoinGameSection />
    </div>
  );
};

export default ConfirmedPage;
