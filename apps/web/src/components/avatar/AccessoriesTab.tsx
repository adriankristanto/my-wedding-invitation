import { useTranslation } from "react-i18next";
import { ACCESSORIES, type AccessoryId } from "./avatarConfig";

type AccessoriesTabProps = {
  hidden: boolean;
  selectedAccessories: readonly AccessoryId[];
  hasSavedAvatar: boolean;
  isSubmitting: boolean;
  onToggleAccessory: (accessoryId: AccessoryId) => void;
  onSave: () => void;
};

const AccessoriesTab = ({
  hidden,
  selectedAccessories,
  hasSavedAvatar,
  isSubmitting,
  onToggleAccessory,
  onSave
}: AccessoriesTabProps) => {
  const { t } = useTranslation();

  return (
    <div
      id="avatar-panel-accessories"
      role="tabpanel"
      aria-labelledby="avatar-tab-accessories"
      hidden={hidden}
    >
      <h2 className="text-base font-extrabold text-surface">
        {t("avatar.accessoriesHeading")}
      </h2>
      <p className="mt-1 text-xs text-surface/70">
        {t("avatar.accessoriesHint")}
      </p>

      <div
        role="group"
        aria-label={t("avatar.accessoriesHeading")}
        className="mx-auto mt-4 grid max-w-65 grid-cols-2 gap-3"
      >
        {ACCESSORIES.map((accessory) => {
          const isSelected = selectedAccessories.includes(accessory.id);
          return (
            <button
              key={accessory.id}
              type="button"
              disabled={isSubmitting}
              aria-pressed={isSelected}
              onClick={() => onToggleAccessory(accessory.id)}
              className={`cursor-pointer rounded-full border-2 px-4 py-2 text-xs font-extrabold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rosegold disabled:cursor-not-allowed disabled:opacity-60 ${
                isSelected
                  ? "border-surface bg-surface text-[#353548]"
                  : "border-surface/55 bg-transparent text-surface hover:border-surface/85"
              }`}
            >
              {accessory.label}
            </button>
          );
        })}
      </div>

      <button
        type="button"
        disabled={isSubmitting}
        onClick={onSave}
        className="mt-8 w-full cursor-pointer rounded-2xl border-2 border-surface bg-surface px-6 py-4 text-sm font-extrabold tracking-[0.12em] text-ink uppercase transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rosegold disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isSubmitting
          ? t("avatar.savingCta")
          : hasSavedAvatar
            ? t("avatar.saveCta")
            : t("avatar.createCta")}
      </button>
    </div>
  );
};

export default AccessoriesTab;
