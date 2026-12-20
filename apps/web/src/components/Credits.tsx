import { useTranslation } from "react-i18next";
import adrianLogo from "../assets/akadrian.svg";
import weddingLogo from "../assets/wedding-logo.svg";

export default function Credits({ compact = false }: { compact?: boolean }) {
  const { t } = useTranslation();

  return (
    <section
      aria-label={t("credits.label")}
      className="@container mx-auto w-full max-w-xs text-center text-surface wrap-anywhere"
    >
      {!compact && (
        <div className="mb-6 flex items-center gap-4 before:h-px before:flex-1 before:bg-rosegold/35 after:h-px after:flex-1 after:bg-rosegold/35">
          <img
            src={weddingLogo}
            alt=""
            width="517"
            height="301"
            className="h-auto w-10"
          />
        </div>
      )}
      <dl className="grid grid-cols-2 gap-4 text-xs text-surface/80 @max-[16rem]:grid-cols-1">
        <div>
          <dt>
            <img
              src={adrianLogo}
              alt=""
              className="mx-auto mb-2 size-9 object-contain"
            />
            {t("credits.builtBy")}
          </dt>
          <dd className="mt-0.5 text-sm font-semibold text-rosegold">
            akadrian
          </dd>
        </div>
        <div>
          <dt>
            {/* Temporary monogram until ferdinanfiv supplies his logo. */}
            <span
              aria-hidden="true"
              className="mx-auto mb-2 grid size-9 place-items-center bg-rosegold font-accent text-[1.75rem] leading-none text-ink italic"
            >
              f
            </span>
            {t("credits.artBy")}
          </dt>
          <dd className="mt-0.5 text-sm font-semibold text-rosegold">
            ferdinanfiv
          </dd>
        </div>
      </dl>
      {!compact && (
        <p className="mt-6 font-accent text-sm text-surface/80 italic">
          {t("credits.madeWithLove")}
        </p>
      )}
    </section>
  );
}
