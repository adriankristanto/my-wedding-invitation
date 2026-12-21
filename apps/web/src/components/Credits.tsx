import { useTranslation } from "react-i18next";
import adrianLogo from "../assets/akadrian.svg";
import ferdinanfivLogo from "../assets/ferdinanfiv.svg";
import weddingLogo from "../assets/wedding-logo.svg";

export default function Credits({ compact = false }: { compact?: boolean }) {
  const { t } = useTranslation();

  return (
    <section
      aria-label={t("credits.label")}
      className="@container mx-auto w-full max-w-xs text-center text-surface wrap-anywhere"
    >
      <div
        className={`flex items-center gap-4 before:h-px before:flex-1 before:bg-rosegold/35 after:h-px after:flex-1 after:bg-rosegold/35 ${compact ? "mb-3" : "mb-6"}`}
      >
        <img
          src={weddingLogo}
          alt=""
          width="517"
          height="301"
          className="h-auto w-10"
        />
      </div>
      {/* Both wordmarks are 300 units tall. Match the columns to their widths. */}
      <dl className="grid grid-cols-[714fr_834fr] items-end gap-x-[10%] gap-y-5 text-xs text-surface/80 @max-[16rem]:grid-cols-1">
        <div className="min-w-0">
          <dt>{t("credits.builtBy")}</dt>
          <dd className="mt-3">
            <img
              src={adrianLogo}
              alt="Adrian Kristanto (AKAdrian)"
              width="714"
              height="300"
              className="h-auto w-full object-contain @max-[16rem]:max-h-[24cqi]"
            />
          </dd>
        </div>
        <div className="min-w-0">
          <dt>{t("credits.designedBy")}</dt>
          <dd className="mt-3">
            <img
              src={ferdinanfivLogo}
              alt="Ferdinanfiv"
              width="834"
              height="300"
              className="h-auto w-full object-contain @max-[16rem]:max-h-[24cqi]"
            />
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
