import { useState } from "react";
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
  const [page, setPage] = useState(1);
  const [refreshVersion, setRefreshVersion] = useState(0);

  return (
    <section
      aria-labelledby="wedding-wish-heading"
      className="bg-[#f0efed] px-7 py-14 text-center text-ink"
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

      <WishForm
        onWishSaved={() => {
          setPage(1);
          // will force the WishesFeed to re-render, since the guest's wish has changed
          setRefreshVersion((count) => count + 1);
        }}
      />

      <hr className="mx-auto my-10 max-w-sm border-ink/20" />

      <WishesFeed
        page={page}
        refreshVersion={refreshVersion}
        onPageChange={setPage}
        onRetry={() => setRefreshVersion((count) => count + 1)}
        onInitialSettle={onInitialFeedSettle}
      />
    </section>
  );
};

export default WeddingWishesSection;
