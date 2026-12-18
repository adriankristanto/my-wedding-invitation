import { useState } from "react";
import { Link } from "react-router";
import { useTranslation } from "react-i18next";
import { useInviteContext } from "../../hooks/useInviteContext";
import {
  generateRandomAvatarConfig,
  parseAvatarConfig,
  type AvatarConfig
} from "../avatar/avatarConfig";
import AvatarRenderer from "../avatar/AvatarRenderer";

const SHELF_COUNT = 8;

const JoinGameSection = () => {
  const { t } = useTranslation();
  const { guest, token, characterSubmission } = useInviteContext();
  const [randomAvatars] = useState<AvatarConfig[]>(() =>
    Array.from({ length: SHELF_COUNT }, () => generateRandomAvatarConfig())
  );

  const hasAvatar = guest.character !== null;
  const isSavingAvatar = characterSubmission.status === "submitting";
  const hasAvatarError = characterSubmission.status === "error";

  const avatarCtaLabel = hasAvatarError
    ? t("confirmed.retryAvatarCta")
    : hasAvatar
      ? t("confirmed.editAvatarCta")
      : t("confirmed.createAvatarCta");
  const shelfAvatars: AvatarConfig[] = guest.character
    ? [
        parseAvatarConfig(guest.character.customisations),
        ...randomAvatars.slice(1)
      ]
    : randomAvatars;

  return (
    <section
      id="avatar"
      tabIndex={-1}
      aria-labelledby="join-game-heading"
      className="scroll-mt-14 bg-ink py-14 text-center text-surface focus:outline-none"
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

      {/* Auto-rotating seamless SVG avatar shelf moving to the right */}
      <div
        role="img"
        aria-label={t("confirmed.avatarShelfLabel")}
        className="relative mt-6 overflow-hidden pt-5 pb-2"
      >
        <div
          aria-hidden="true"
          className="animate-avatar-shelf flex w-max will-change-transform"
        >
          {[0, 1].map((copyIndex) => (
            <div key={copyIndex} className="flex shrink-0 items-end gap-5 pr-5">
              {shelfAvatars.map((avatarConfig, avatarIndex) => {
                const isGuestAvatar = hasAvatar && avatarIndex === 0;
                return (
                  <div
                    key={`${copyIndex}-${avatarIndex}`}
                    className="relative flex shrink-0 flex-col items-center justify-end"
                  >
                    {isGuestAvatar && (
                      <span className="mb-1 rounded-full bg-rosegold px-2 py-0.5 text-[10px] leading-none font-extrabold tracking-widest text-ink uppercase shadow-sm">
                        {t("confirmed.yourAvatarBadge")}
                      </span>
                    )}
                    <AvatarRenderer
                      config={avatarConfig}
                      className={`h-32 w-auto ${
                        isGuestAvatar
                          ? "drop-shadow-[0_0_12px_rgba(255,172,140,0.5)]"
                          : ""
                      }`}
                    />
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      <div className="px-8">
        <p className="mx-auto mt-7 max-w-xs font-accent text-base leading-relaxed text-surface/90 italic">
          {t("confirmed.avatarBody")}
        </p>

        {isSavingAvatar && (
          <p
            role="status"
            className="mx-auto mt-5 max-w-xs rounded-xl border border-surface/25 bg-surface/10 px-4 py-2.5 text-xs font-medium text-surface/90"
          >
            {t("confirmed.avatarPendingNotice")}
          </p>
        )}

        {hasAvatarError && (
          <p
            role="alert"
            className="mx-auto mt-5 max-w-xs rounded-xl border border-rosegold/60 bg-rosegold/15 px-4 py-2.5 text-xs font-medium text-rosegold"
          >
            {t("confirmed.avatarErrorNotice")}
          </p>
        )}

        <div className="mx-auto mt-8 flex max-w-xs flex-col gap-3.5">
          <Link
            to={`/i/${encodeURIComponent(token)}/avatar`}
            className="block w-full rounded-2xl border-2 border-surface bg-surface px-6 py-4 text-center text-sm font-extrabold tracking-[0.15em] text-ink uppercase transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rosegold"
          >
            <span className="inline-block">{avatarCtaLabel}</span>
          </Link>

          <Link
            to={`/i/${encodeURIComponent(token)}/play`}
            className="block w-full rounded-2xl border-2 border-surface/80 bg-transparent px-6 py-3.5 text-center text-sm font-bold tracking-wide text-surface transition-colors hover:bg-surface/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rosegold"
          >
            <span className="inline-block">{t("confirmed.playGameCta")}</span>
          </Link>
        </div>
      </div>
    </section>
  );
};

export default JoinGameSection;
