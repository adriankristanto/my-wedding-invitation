import { useEffect, useRef, type KeyboardEvent } from "react";
import { useTranslation } from "react-i18next";
import adrianPovUrl from "../../assets/game/adrian-pov.svg";
import josephinePovUrl from "../../assets/game/josephine-pov.svg";
import foxOutline from "../../assets/game/fox-outline.svg";
import foxSelected from "../../assets/game/fox-selected.svg";
import quokkaOutline from "../../assets/game/quokka-outline.svg";
import quokkaSelected from "../../assets/game/quokka-selected.svg";
import type { StoryPov } from "../../game/types";
import PillLink from "../PillLink";

type PovSelectionScreenProps = {
  selectedPov: StoryPov;
  homeTo: string;
  autoFocusSelected?: boolean;
  onSelectPov: (pov: StoryPov) => void;
  onStart: () => void;
};

type PovOption = {
  id: StoryPov;
  characterUrl: string;
  labelKey: "game.adrianName" | "game.josephineName";
  crestUrl: string;
  selectedCrestUrl: string;
};

// Unified rounded-rectangle + top-center semicircular arch card outlines
// Compact portrait (short screens < 740px height) vs full-body (tall screens >= 740px)
const POV_CARD_COMPACT_PATH =
  "M 26 38 L 68 38 A 32 32 0 0 1 132 38 L 174 38 A 22 22 0 0 1 196 60 L 196 234 A 22 22 0 0 1 174 256 L 26 256 A 22 22 0 0 1 4 234 L 4 60 A 22 22 0 0 1 26 38 Z";

const POV_CARD_FULL_PATH =
  "M 26 38 L 68 38 A 32 32 0 0 1 132 38 L 174 38 A 22 22 0 0 1 196 60 L 196 364 A 22 22 0 0 1 174 386 L 26 386 A 22 22 0 0 1 4 364 L 4 60 A 22 22 0 0 1 26 38 Z";

const CHARACTER_HEIGHTS = {
  SHORT: 260,
  TALL: 392
};

type PovCardShellProps = {
  height: number;
  outlinePath: string;
  crestUrl: string;
  isSelected: boolean;
  className: string;
};

const PovCardShell = ({
  height,
  outlinePath,
  crestUrl,
  isSelected,
  className
}: PovCardShellProps) => (
  <svg
    viewBox={`0 0 200 ${height}`}
    aria-hidden="true"
    className={`pointer-events-none absolute inset-0 size-full ${className}`}
  >
    <path
      d={outlinePath}
      strokeWidth="3.5"
      strokeLinejoin="round"
      className={
        isSelected
          ? "fill-white stroke-rosegold transition-colors duration-150"
          : "fill-[#353545] stroke-[#7d7e8c] transition-colors duration-150 group-hover:stroke-surface/70"
      }
    />

    <image
      href={crestUrl}
      x={isSelected ? 77 : 85}
      y={isSelected ? 15 : 23}
      width={isSelected ? 46 : 30}
      height={isSelected ? 46 : 30}
    />
  </svg>
);

const POV_OPTIONS: readonly PovOption[] = [
  {
    id: "adrian",
    characterUrl: adrianPovUrl,
    labelKey: "game.adrianName",
    crestUrl: quokkaOutline,
    selectedCrestUrl: quokkaSelected
  },
  {
    id: "josephine",
    characterUrl: josephinePovUrl,
    labelKey: "game.josephineName",
    crestUrl: foxOutline,
    selectedCrestUrl: foxSelected
  }
];

const PovSelectionScreen = ({
  selectedPov,
  homeTo,
  autoFocusSelected = false,
  onSelectPov,
  onStart
}: PovSelectionScreenProps) => {
  const { t } = useTranslation();
  const radioRefs = useRef<Record<StoryPov, HTMLButtonElement | null>>({
    adrian: null,
    josephine: null
  });
  const hasAutoFocusedRef = useRef(false);

  useEffect(() => {
    if (autoFocusSelected && !hasAutoFocusedRef.current) {
      hasAutoFocusedRef.current = true;
      radioRefs.current[selectedPov]?.focus();
    }
  }, [autoFocusSelected, selectedPov]);

  const handleRadioKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    currentIndex: number
  ) => {
    if (
      event.key !== "ArrowLeft" &&
      event.key !== "ArrowRight" &&
      event.key !== "ArrowUp" &&
      event.key !== "ArrowDown"
    ) {
      return;
    }

    event.preventDefault();
    const nextIndex = (currentIndex + 1) % POV_OPTIONS.length;
    const nextOption = POV_OPTIONS[nextIndex];
    if (nextOption) {
      onSelectPov(nextOption.id);
      radioRefs.current[nextOption.id]?.focus();
    }
  };

  return (
    <section
      aria-labelledby="pov-selection-heading"
      className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center bg-linear-to-b from-ink to-[#353548] px-6 py-5 text-center text-surface"
    >
      <h1
        id="pov-selection-heading"
        className="text-sm leading-snug font-extrabold tracking-[0.26em] text-surface uppercase"
      >
        <span className="block">{t("game.selectEyebrow")}</span>{" "}
        <span className="block">{t("game.selectTitle")}</span>
      </h1>

      <div
        role="radiogroup"
        aria-labelledby="pov-selection-heading"
        className="mt-5 grid w-full grid-cols-2 gap-4"
      >
        {POV_OPTIONS.map((option, index) => {
          const isSelected = selectedPov === option.id;
          return (
            <button
              key={option.id}
              ref={(node) => {
                radioRefs.current[option.id] = node;
              }}
              type="button"
              role="radio"
              aria-checked={isSelected}
              tabIndex={isSelected ? 0 : -1}
              onClick={() => onSelectPov(option.id)}
              onKeyDown={(event) => handleRadioKeyDown(event, index)}
              className="group relative block aspect-200/260 w-full cursor-pointer rounded-3xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-rosegold tall:aspect-200/392"
            >
              <span className="relative flex size-full flex-col items-center">
                {/* Unified arched card shell + crest medallion (compact portrait vs full-body on tall screens) */}
                <PovCardShell
                  height={CHARACTER_HEIGHTS.SHORT}
                  outlinePath={POV_CARD_COMPACT_PATH}
                  crestUrl={
                    isSelected ? option.selectedCrestUrl : option.crestUrl
                  }
                  isSelected={isSelected}
                  className="tall:hidden"
                />
                <PovCardShell
                  height={CHARACTER_HEIGHTS.TALL}
                  outlinePath={POV_CARD_FULL_PATH}
                  crestUrl={
                    isSelected ? option.selectedCrestUrl : option.crestUrl
                  }
                  isSelected={isSelected}
                  className="hidden tall:block"
                />

                {/* Chest-up portrait on short screens; full-body on tall screens */}
                <span className="relative z-10 flex min-h-0 w-full flex-1 flex-col px-3 pt-[35%] tall:px-[14%] tall:pt-[40%] tall:pb-[4%]">
                  <span
                    className={`flex min-h-0 w-full flex-1 items-start justify-center overflow-hidden border-b tall:items-end tall:border-b-0 ${
                      isSelected ? "border-ink/10" : "border-surface/15"
                    }`}
                  >
                    <img
                      src={option.characterUrl}
                      alt=""
                      aria-hidden="true"
                      className="h-[185%] w-auto max-w-none shrink-0 tall:h-full tall:w-auto tall:max-w-full tall:shrink tall:object-contain"
                    />
                  </span>
                </span>

                {/* Character name */}
                <span
                  className={`relative z-10 py-[7%] text-sm font-bold tracking-wide transition-colors duration-150 tall:pt-0 tall:pb-[10%] ${
                    isSelected ? "text-ink" : "text-surface"
                  }`}
                >
                  {t(option.labelKey)}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      <p className="mt-5 max-w-xs font-accent text-sm leading-snug text-surface/90 italic">
        {t("game.selectCaption")}
      </p>

      <button
        type="button"
        onClick={onStart}
        className="mt-5 min-h-11 w-full cursor-pointer rounded-2xl border-2 border-surface bg-surface px-6 py-2.5 text-sm font-extrabold tracking-[0.15em] text-ink uppercase transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rosegold"
      >
        <span className="inline-block">{t("game.playCta")}</span>
      </button>

      <PillLink to={homeTo} variant="dark" className="mt-4">
        {t("errors.backHome")}
      </PillLink>
    </section>
  );
};

export default PovSelectionScreen;
