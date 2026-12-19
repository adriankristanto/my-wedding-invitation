import { useTranslation } from "react-i18next";
import {
  HAIR_STYLES,
  SKIN_TONES,
  type HairStyleId,
  type PaletteColorId,
  type SkinToneId
} from "./avatarConfig";
import HairStylePreview from "./HairStylePreview";
import ColorSwatchGrid from "./ColorSwatchGrid";
import SwatchButton from "./SwatchButton";

type SkinHairTabProps = {
  hidden: boolean;
  skinTone: SkinToneId;
  hairStyle: HairStyleId;
  hairColor: PaletteColorId;
  disabled: boolean;
  onSelectSkinTone: (skinTone: SkinToneId) => void;
  onSelectHairStyle: (hairStyle: HairStyleId) => void;
  onSelectHairColor: (hairColor: PaletteColorId) => void;
  onNext: () => void;
};

const SkinHairTab = ({
  hidden,
  skinTone,
  hairStyle,
  hairColor,
  disabled,
  onSelectSkinTone,
  onSelectHairStyle,
  onSelectHairColor,
  onNext
}: SkinHairTabProps) => {
  const { t } = useTranslation();

  return (
    <div
      id="avatar-panel-skin-hair"
      role="tabpanel"
      aria-labelledby="avatar-tab-skin-hair"
      hidden={hidden}
    >
      <h2 className="text-base font-extrabold text-surface">
        {t("avatar.skinToneHeading")}
      </h2>

      <div
        role="group"
        aria-label={t("avatar.skinToneHeading")}
        className="mt-4 flex flex-wrap items-center justify-center gap-3"
      >
        {SKIN_TONES.map((tone) => (
          <SwatchButton
            key={tone.id}
            hex={tone.hex}
            label={t(`avatar.tones.${tone.id}`)}
            selected={skinTone === tone.id}
            disabled={disabled}
            onClick={() => onSelectSkinTone(tone.id)}
          />
        ))}
      </div>

      <hr className="my-6 border-surface/25" />

      <h2 className="text-base font-extrabold text-surface">
        {t("avatar.hairHeading")}
      </h2>

      <div
        role="group"
        aria-label={t("avatar.hairStyleGroupLabel")}
        className="mx-auto mt-4 grid max-w-70 grid-cols-3 gap-3"
      >
        {HAIR_STYLES.map((style) => {
          const isSelected = hairStyle === style.id;
          return (
            <button
              key={style.id}
              type="button"
              disabled={disabled}
              aria-label={t(`avatar.hairStyles.${style.id}`)}
              aria-pressed={isSelected}
              onClick={() => onSelectHairStyle(style.id)}
              className={`press-option flex aspect-square cursor-pointer items-center justify-center rounded-2xl border-2 p-2 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rosegold disabled:cursor-not-allowed disabled:opacity-60 ${
                isSelected
                  ? "border-surface bg-[#f4eded]"
                  : "border-surface/45 bg-transparent hover:border-surface/75"
              }`}
            >
              <HairStylePreview hairStyle={style.id} className="size-full" />
            </button>
          );
        })}
      </div>

      <div className="mt-6">
        <ColorSwatchGrid
          selected={hairColor}
          onSelect={onSelectHairColor}
          disabled={disabled}
          groupLabel={t("avatar.hairColorGroupLabel")}
        />
      </div>

      <button
        type="button"
        onClick={onNext}
        className="mt-7 w-full cursor-pointer rounded-2xl border-2 border-surface/65 bg-transparent px-6 py-3.5 text-sm font-extrabold tracking-wide text-surface transition-colors hover:bg-surface/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rosegold"
      >
        <span className="inline-block">{t("avatar.nextCta")}</span>
      </button>
    </div>
  );
};

export default SkinHairTab;
