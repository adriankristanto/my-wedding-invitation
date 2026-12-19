import { useTranslation } from "react-i18next";
import { ACCESSORIES, type AccessoryId } from "./avatarConfig";
import OptionPillButton from "./OptionPillButton";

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
        {ACCESSORIES.map((accessory) => (
          <OptionPillButton
            key={accessory.id}
            selected={selectedAccessories.includes(accessory.id)}
            disabled={isSubmitting}
            onClick={() => onToggleAccessory(accessory.id)}
          >
            {t(`avatar.accessories.${accessory.id}`)}
          </OptionPillButton>
        ))}
      </div>

      <button
        type="button"
        aria-busy={isSubmitting}
        disabled={isSubmitting}
        onClick={onSave}
        className="mt-8 w-full cursor-pointer rounded-2xl border-2 border-surface bg-surface px-6 py-4 text-sm font-extrabold tracking-[0.12em] text-ink uppercase transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rosegold disabled:cursor-not-allowed disabled:opacity-60"
      >
        <span className="inline-block">
          {isSubmitting
            ? t("avatar.savingCta")
            : hasSavedAvatar
              ? t("avatar.saveCta")
              : t("avatar.createCta")}
        </span>
      </button>
    </div>
  );
};

export default AccessoriesTab;
