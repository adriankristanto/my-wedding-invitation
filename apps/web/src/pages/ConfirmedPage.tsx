import { useEffect } from "react";
import { useLocation } from "react-router";
import RsvpSummarySection from "../components/confirmed/RsvpSummarySection";
import WeddingWishesSection from "../components/confirmed/WeddingWishesSection";
import JoinGameSection from "../components/confirmed/JoinGameSection";

const ConfirmedPage = () => {
  const { hash } = useLocation();

  useEffect(() => {
    if (!hash) return;
    const target = document.getElementById(hash.slice(1));
    if (!target) return;
    const prefersReducedMotion =
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    target.scrollIntoView?.({
      behavior: prefersReducedMotion ? "auto" : "smooth"
    });
    target.focus({ preventScroll: true });
  }, [hash]);

  return (
    <div className="mx-auto w-full max-w-md bg-ink">
      <RsvpSummarySection />
      <WeddingWishesSection />
      <JoinGameSection />
    </div>
  );
};

export default ConfirmedPage;
