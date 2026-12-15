import { Link } from "react-router";
import { useTranslation } from "react-i18next";
import avatarParadeUrl from "../../assets/avatar-parade.webp";
import { useInviteContext } from "../../hooks/useInviteContext";

const JoinGameSection = () => {
  const { t } = useTranslation();
  const { guest, token } = useInviteContext();

  const hasAvatar = guest.character !== null;

  return (
    <section
      aria-labelledby="join-game-heading"
      className="bg-ink py-14 text-center text-surface"
    >
      <div className="px-8">
        <p className="text-xs font-medium tracking-[0.28em] text-surface/85 uppercase">
          {t("confirmed.avatarEyebrow")}
        </p>

        <h2
          id="join-game-heading"
          className="mt-2 font-display text-3xl text-surface"
        >
          {t("confirmed.avatarTitle")}
        </h2>
      </div>

      <img
        src={avatarParadeUrl}
        alt="Preview of customizable guest avatars alongside Adrian and Josephine"
        loading="lazy"
        className="mt-7 w-full object-cover"
      />

      <div className="px-8">
        <p className="mx-auto mt-7 max-w-xs font-accent text-base leading-relaxed text-surface/90 italic">
          {t("confirmed.avatarBody")}
        </p>

        <div className="mx-auto mt-8 flex max-w-xs flex-col gap-3.5">
          <Link
            to={`/i/${encodeURIComponent(token)}/avatar`}
            className="block w-full rounded-2xl border-2 border-surface bg-surface px-6 py-4 text-center text-sm font-extrabold tracking-[0.15em] text-ink uppercase transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rosegold"
          >
            {hasAvatar
              ? t("confirmed.editAvatarCta")
              : t("confirmed.createAvatarCta")}
          </Link>

          <Link
            to={`/i/${encodeURIComponent(token)}/play`}
            className="block w-full rounded-2xl border-2 border-surface/80 bg-transparent px-6 py-3.5 text-center text-sm font-bold tracking-wide text-surface transition-colors hover:bg-surface/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rosegold"
          >
            {t("confirmed.playGameCta")}
          </Link>
        </div>
      </div>
    </section>
  );
};

export default JoinGameSection;
