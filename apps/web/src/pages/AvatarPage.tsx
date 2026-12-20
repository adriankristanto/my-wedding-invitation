import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Link, useNavigate } from "react-router";
import { useTranslation } from "react-i18next";
import { Shuffle, X } from "lucide-react";
import { upsertCharacterRequestSchema } from "@my-wedding-invitation/shared";
import { useInviteContext } from "../hooks/useInviteContext";
import {
  generateRandomAvatarConfig,
  parseAvatarConfig,
  serializeAvatarConfig,
  toggleAvatarAccessory,
  type AccessoryId,
  type AvatarConfig
} from "../components/avatar/avatarConfig";
import "./avatar.css";
import AvatarRenderer from "../components/avatar/AvatarRenderer";
import SkinHairTab from "../components/avatar/SkinHairTab";
import OutfitTab from "../components/avatar/OutfitTab";
import AccessoriesTab from "../components/avatar/AccessoriesTab";

type CustomizerTab = "skin-hair" | "outfit" | "accessories";

const TABS: readonly CustomizerTab[] = ["skin-hair", "outfit", "accessories"];

const AvatarPage = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const {
    guest,
    paths,
    characterSubmission,
    submitCharacter,
    clearCharacterError
  } = useInviteContext();

  const [activeTab, setActiveTab] = useState<CustomizerTab>("skin-hair");
  const [draft, setDraft] = useState<AvatarConfig | null>(null);
  const [validationError, setValidationError] = useState<
    "avatar.validationError" | null
  >(null);
  const isMountedRef = useRef(true);
  const cardRef = useRef<HTMLDivElement>(null);
  const errorRef = useRef<HTMLParagraphElement>(null);
  const tabRefs = useRef<Record<CustomizerTab, HTMLButtonElement | null>>({
    "skin-hair": null,
    outfit: null,
    accessories: null
  });

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    const card = cardRef.current;
    if (!card) return;

    // Keep the controls in document flow as the preview shrinks under the navbar.
    let lastShrink = -1;
    const updatePreview = () => {
      const shrink = Math.min(64, Math.max(0, window.scrollY - 12));
      if (shrink === lastShrink) return;
      lastShrink = shrink;
      card.style.setProperty("--preview-shrink", shrink + "px");
    };
    updatePreview();
    window.addEventListener("scroll", updatePreview, { passive: true });
    return () => window.removeEventListener("scroll", updatePreview);
  }, []);

  const isSubmitting = characterSubmission.status === "submitting";
  const hasSavedAvatar = guest.character !== null;
  const submittedPayload =
    characterSubmission.status !== "idle" ? characterSubmission.payload : null;

  const config: AvatarConfig = draft
    ? draft
    : submittedPayload
      ? parseAvatarConfig(submittedPayload.customisations)
      : parseAvatarConfig(guest.character?.customisations);

  const errorMessage = validationError
    ? t(validationError)
    : characterSubmission.status === "error"
      ? t("avatar.submitError")
      : null;

  useEffect(() => {
    if (errorMessage) errorRef.current?.scrollIntoView?.({ block: "start" });
  }, [errorMessage]);

  const updateConfig = (updater: (prev: AvatarConfig) => AvatarConfig) => {
    setValidationError(null);
    clearCharacterError();
    setDraft(updater(config));
  };

  const toggleAccessory = (accessoryId: AccessoryId) => {
    updateConfig((prev) => ({
      ...prev,
      accessories: toggleAvatarAccessory(prev.accessories, accessoryId)
    }));
  };

  const handleRandomize = () => {
    updateConfig(() => generateRandomAvatarConfig());
  };

  const advanceToTab = (nextTab: CustomizerTab) => {
    setActiveTab(nextTab);
    tabRefs.current[nextTab]?.focus({ preventScroll: true });
    const prefersReducedMotion =
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    cardRef.current?.scrollIntoView?.({
      behavior: prefersReducedMotion ? "auto" : "smooth",
      // Aligns the top edge of the card with the top of the viewport
      block: "start"
    });
  };

  const handleTabKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    currentIndex: number
  ) => {
    let nextIndex: number | null = null;
    if (event.key === "ArrowRight") {
      nextIndex = (currentIndex + 1) % TABS.length;
    } else if (event.key === "ArrowLeft") {
      nextIndex = (currentIndex - 1 + TABS.length) % TABS.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = TABS.length - 1;
    }

    if (nextIndex !== null) {
      event.preventDefault();
      const nextTab = TABS[nextIndex];
      if (nextTab) {
        advanceToTab(nextTab);
      }
    }
  };

  const confirmedTo = `${paths.confirmed}#avatar`;

  const handleSave = async () => {
    const parsed = upsertCharacterRequestSchema.safeParse({
      customisations: serializeAvatarConfig(config)
    });

    if (!parsed.success) {
      setValidationError("avatar.validationError");
      return;
    }

    setValidationError(null);
    const saved = await submitCharacter(parsed.data);
    if (saved) {
      if (isMountedRef.current) {
        setDraft(null);
        void navigate(confirmedTo);
      }
    } else if (isMountedRef.current) {
      setDraft(null);
    }
  };

  const tabLabel = (tab: CustomizerTab) => {
    if (tab === "skin-hair") return t("avatar.tabSkinHair");
    if (tab === "outfit") return t("avatar.tabOutfit");
    return t("avatar.tabAccessories");
  };

  const errorNotice = errorMessage && (
    <p
      ref={errorRef}
      role="alert"
      className="mb-[12px] rounded-xl border border-rosegold/60 bg-rosegold/15 px-[12px] py-[8px] text-xs font-medium text-rosegold"
    >
      {errorMessage}
    </p>
  );

  return (
    <div className="avatar-editor mx-auto flex w-full max-w-md flex-1 flex-col bg-ink px-[16px] pt-[24px] pb-[12px] tall:pb-8">
      <div
        ref={cardRef}
        // scroll-mt-20 to clear both the h-14 navbar and the floating close button
        className="avatar-card relative w-full scroll-mt-20 rounded-3xl bg-[#353548] shadow-2xl"
      >
        <div className="avatar-preview">
          <Link
            to={confirmedTo}
            aria-label={t("avatar.closeLabel")}
            className="press-icon absolute -top-[12px] -right-[12px] z-10 flex size-[44px] items-center justify-center rounded-full border-2 border-ink/15 bg-surface text-muted shadow-md transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rosegold"
          >
            <X aria-hidden="true" className="size-[20px] stroke-[2.5]" />
          </Link>

          <h1 className="sr-only">
            {hasSavedAvatar ? t("avatar.editTitle") : t("avatar.createTitle")}
          </h1>

          <div
            role="tablist"
            aria-label={t("avatar.tabsLabel")}
            className="flex flex-wrap items-center justify-center gap-x-[6px] gap-y-[10px]"
          >
            {TABS.map((tab, index) => {
              const isSelected = activeTab === tab;
              return (
                <button
                  key={tab}
                  ref={(node) => {
                    tabRefs.current[tab] = node;
                  }}
                  id={`avatar-tab-${tab}`}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  aria-controls={`avatar-panel-${tab}`}
                  tabIndex={isSelected ? 0 : -1}
                  onClick={() => advanceToTab(tab)}
                  onKeyDown={(event) => handleTabKeyDown(event, index)}
                  className={`tap-area press-option min-w-0 cursor-pointer rounded-full border-2 border-[#353548] px-[8px] py-[6px] text-[clamp(11px,0.75rem,16px)] font-extrabold wrap-anywhere transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#353548] ${
                    isSelected
                      ? "bg-[#353548] text-surface"
                      : "bg-transparent text-[#353548] hover:bg-[#353548]/10"
                  }`}
                >
                  <span className="inline-block">{tabLabel(tab)}</span>
                </button>
              );
            })}
          </div>
          <AvatarRenderer
            config={config}
            label={t("avatar.previewLabel")}
            className="mx-auto mt-[8px] w-auto drop-shadow-sm"
          />
        </div>
        <button
          type="button"
          disabled={isSubmitting}
          onClick={handleRandomize}
          className="avatar-randomize tap-area mx-auto flex cursor-pointer items-center gap-1.5 rounded-full border border-surface/25 bg-ink/35 px-3 py-1 text-[11px] font-bold tracking-wide text-surface/90 transition-colors hover:border-surface/50 hover:bg-ink/55 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rosegold disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Shuffle aria-hidden="true" className="size-3" />
          <span>{t("avatar.randomize")}</span>
        </button>

        {/* Lower Dark Controls */}
        <div className="avatar-options min-w-0 px-[min(6vw,24px)] pt-6 pb-[min(4svh,32px)] text-center text-surface wrap-anywhere">
          {/* A pending save can fail after switching tabs or reopening the editor. */}
          {activeTab !== "accessories" && errorNotice}

          <SkinHairTab
            hidden={activeTab !== "skin-hair"}
            skinTone={config.skinTone}
            hairStyle={config.hairStyle}
            hairColor={config.hairColor}
            disabled={isSubmitting}
            onSelectSkinTone={(skinTone) =>
              updateConfig((prev) => ({ ...prev, skinTone }))
            }
            onSelectHairStyle={(hairStyle) =>
              updateConfig((prev) => ({ ...prev, hairStyle }))
            }
            onSelectHairColor={(hairColor) =>
              updateConfig((prev) => ({ ...prev, hairColor }))
            }
            onNext={() => advanceToTab("outfit")}
          />

          <OutfitTab
            hidden={activeTab !== "outfit"}
            topColor={config.topColor}
            bottomType={config.bottomType}
            bottomColor={config.bottomColor}
            shoeColor={config.shoeColor}
            disabled={isSubmitting}
            onSelectTopColor={(topColor) =>
              updateConfig((prev) => ({ ...prev, topColor }))
            }
            onSelectBottomType={(bottomType) =>
              updateConfig((prev) => ({ ...prev, bottomType }))
            }
            onSelectBottomColor={(bottomColor) =>
              updateConfig((prev) => ({ ...prev, bottomColor }))
            }
            onSelectShoeColor={(shoeColor) =>
              updateConfig((prev) => ({ ...prev, shoeColor }))
            }
            onNext={() => advanceToTab("accessories")}
          />

          <AccessoriesTab
            hidden={activeTab !== "accessories"}
            errorNotice={activeTab === "accessories" && errorNotice}
            selectedAccessories={config.accessories}
            hasSavedAvatar={hasSavedAvatar}
            isSubmitting={isSubmitting}
            onToggleAccessory={toggleAccessory}
            onSave={() => void handleSave()}
          />
        </div>
      </div>
    </div>
  );
};

export default AvatarPage;
