import { useTranslation } from "react-i18next";
import {
  BOTTOM_TYPES,
  type BottomType,
  type PaletteColorId
} from "./avatarConfig";
import ColorSwatchGrid from "./ColorSwatchGrid";

type OutfitTabProps = {
  hidden: boolean;
  topColor: PaletteColorId;
  bottomType: BottomType;
  bottomColor: PaletteColorId;
  shoeColor: PaletteColorId;
  disabled: boolean;
  onSelectTopColor: (topColor: PaletteColorId) => void;
  onSelectBottomType: (bottomType: BottomType) => void;
  onSelectBottomColor: (bottomColor: PaletteColorId) => void;
  onSelectShoeColor: (shoeColor: PaletteColorId) => void;
  onNext: () => void;
};

const OutfitTab = ({
  hidden,
  topColor,
  bottomType,
  bottomColor,
  shoeColor,
  disabled,
  onSelectTopColor,
  onSelectBottomType,
  onSelectBottomColor,
  onSelectShoeColor,
  onNext
}: OutfitTabProps) => {
  const { t } = useTranslation();

  return (
    <div
      id="avatar-panel-outfit"
      role="tabpanel"
      aria-labelledby="avatar-tab-outfit"
      hidden={hidden}
    >
      <h2 className="text-base font-extrabold text-surface">
        {t("avatar.topColorHeading")}
      </h2>
      <ColorSwatchGrid
        selected={topColor}
        onSelect={onSelectTopColor}
        disabled={disabled}
        groupLabel={t("avatar.topColorHeading")}
      />

      <hr className="my-6 border-surface/25" />

      <h2 className="text-base font-extrabold text-surface">
        {t("avatar.bottomHeading")}
      </h2>

      <div
        role="group"
        aria-label={t("avatar.bottomTypeGroupLabel")}
        className="mx-auto mt-4 grid max-w-65 grid-cols-2 gap-3"
      >
        {BOTTOM_TYPES.map((typeOption) => {
          const isSelected = bottomType === typeOption;
          return (
            <button
              key={typeOption}
              type="button"
              disabled={disabled}
              aria-pressed={isSelected}
              onClick={() => onSelectBottomType(typeOption)}
              className={`cursor-pointer rounded-full border-2 px-4 py-2 text-xs font-extrabold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rosegold disabled:cursor-not-allowed disabled:opacity-60 ${
                isSelected
                  ? "border-surface bg-surface text-[#353548]"
                  : "border-surface/55 bg-transparent text-surface hover:border-surface/85"
              }`}
            >
              {typeOption === "trousers"
                ? t("avatar.bottomTrousers")
                : t("avatar.bottomSkirt")}
            </button>
          );
        })}
      </div>

      <div className="mt-5">
        <ColorSwatchGrid
          selected={bottomColor}
          onSelect={onSelectBottomColor}
          disabled={disabled}
          groupLabel={t("avatar.bottomColorGroupLabel")}
        />
      </div>

      <hr className="my-6 border-surface/25" />

      <h2 className="text-base font-extrabold text-surface">
        {t("avatar.shoesColorHeading")}
      </h2>
      <ColorSwatchGrid
        selected={shoeColor}
        onSelect={onSelectShoeColor}
        disabled={disabled}
        groupLabel={t("avatar.shoesColorHeading")}
      />

      <button
        type="button"
        onClick={onNext}
        className="mt-7 w-full cursor-pointer rounded-2xl border-2 border-surface/65 bg-transparent px-6 py-3.5 text-sm font-extrabold tracking-wide text-surface transition-colors hover:bg-surface/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rosegold"
      >
        {t("avatar.nextCta")}
      </button>
    </div>
  );
};

export default OutfitTab;
