import { useInviteContext } from "../../hooks/useInviteContext";
import { useTranslation } from "react-i18next";
import WishForm from "./WishForm";
import WishesFeed from "./WishesFeed";

type WeddingWishesSectionProps = {
  onInitialFeedSettle?: () => void;
};

const WeddingWishesSection = ({
  onInitialFeedSettle
}: WeddingWishesSectionProps) => {
  const { t } = useTranslation();
  const { guest } = useInviteContext();

  return (
    <section
      id="wishes"
      tabIndex={-1}
      aria-labelledby="wedding-wish-heading"
      className="scroll-mt-14 focus:outline-none bg-[#f0efed] px-[min(1.75rem,7vw)] py-14 text-center text-ink"
    >
      <p className="text-xs font-medium tracking-[0.28em] text-ink uppercase">
        {t("confirmed.wishEyebrow")}
      </p>

      <h2
        id="wedding-wish-heading"
        className="mt-2 font-display text-3xl text-ink"
      >
        {t("confirmed.wishTitle")}
      </h2>

      <p className="mx-auto mt-3 max-w-xs font-accent text-base leading-relaxed text-ink italic">
        {t("confirmed.wishSubtitle")}
      </p>

      <WishForm />

      <hr className="mx-auto my-10 max-w-sm border-ink/20" />

      {/* One fresh first page per saved wish, including saves completed on another route. */}
      <WishesFeed
        key={guest.wish?.updatedAt ?? "no-wish"}
        onInitialSettle={onInitialFeedSettle}
      />
    </section>
  );
};

export default WeddingWishesSection;
