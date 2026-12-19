import { useEffect } from "react";
import { useLocation } from "react-router";
import CoupleIntroSection from "../components/details/CoupleIntroSection";
import StoryGallerySection from "../components/details/StoryGallerySection";
import VenueScheduleSection from "../components/details/VenueScheduleSection";
import SaveTheDateSection from "../components/details/SaveTheDateSection";
import RsvpSection from "../components/details/RsvpSection";

const DetailsPage = () => {
  const { hash } = useLocation();

  useEffect(() => {
    if (!hash) return;
    const target = document.getElementById(hash.slice(1));
    if (!target) return;
    // in jsdom, window.matchMedia is not implemented, so we need to check if it exists before using it
    const prefersReducedMotion =
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    // if we only have "auto", this will override the @layer base @media (prefers-reduced-motion: reduce) settings since it will be applied after the base layer. So we need to check if we have "smooth" before using it.
    target.scrollIntoView?.({
      behavior: prefersReducedMotion ? "auto" : "smooth"
    });
    target.focus({ preventScroll: true });
  }, [hash]);

  return (
    <div className="@container mx-auto w-full max-w-md bg-surface">
      <CoupleIntroSection />
      <StoryGallerySection />
      <VenueScheduleSection />
      <SaveTheDateSection />
      <RsvpSection />
    </div>
  );
};

export default DetailsPage;
