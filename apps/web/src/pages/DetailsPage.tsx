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
    target.scrollIntoView?.({ behavior: "smooth" });
    target.focus({ preventScroll: true });
  }, [hash]);

  return (
    <div className="mx-auto w-full max-w-md bg-surface">
      <CoupleIntroSection />
      <StoryGallerySection />
      <VenueScheduleSection />
      <SaveTheDateSection />
      <RsvpSection />
    </div>
  );
};

export default DetailsPage;
