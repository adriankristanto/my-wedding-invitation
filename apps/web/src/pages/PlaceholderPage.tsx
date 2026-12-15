import { Link } from "react-router";
import { useTranslation } from "react-i18next";
import { useInviteContext } from "../hooks/useInviteContext";

type PlaceholderPageProps = {
  variant: "confirmed" | "play";
};

const PlaceholderPage = ({ variant }: PlaceholderPageProps) => {
  const { t } = useTranslation();
  const { token } = useInviteContext();

  const title =
    variant === "confirmed"
      ? t("placeholders.confirmedTitle")
      : t("placeholders.playTitle");

  const body =
    variant === "confirmed"
      ? t("placeholders.confirmedBody")
      : t("placeholders.playBody");

  return (
    <section className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center px-6 text-center">
      <h1 className="font-display text-2xl text-ink">{title}</h1>
      <p className="mt-3 text-sm text-muted">{body}</p>
      <Link
        to={`/i/${encodeURIComponent(token)}`}
        className="mt-6 rounded-2xl border-2 border-ink px-6 py-3 text-xs font-extrabold tracking-widest text-ink uppercase focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
      >
        {t("placeholders.backHome")}
      </Link>
    </section>
  );
};

export default PlaceholderPage;
