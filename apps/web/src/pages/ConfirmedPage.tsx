import RsvpSummarySection from "../components/confirmed/RsvpSummarySection";
import WeddingWishesSection from "../components/confirmed/WeddingWishesSection";
import JoinGameSection from "../components/confirmed/JoinGameSection";

const ConfirmedPage = () => {
  return (
    <div className="mx-auto w-full max-w-md bg-ink">
      <RsvpSummarySection />
      <WeddingWishesSection />
      <JoinGameSection />
    </div>
  );
};

export default ConfirmedPage;
