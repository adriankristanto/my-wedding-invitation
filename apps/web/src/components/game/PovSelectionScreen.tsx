import { useEffect, useRef, type KeyboardEvent } from "react";
import { useTranslation } from "react-i18next";
import adrianPovUrl from "../../assets/game/adrian-pov.svg";
import josephinePovUrl from "../../assets/game/josephine-pov.svg";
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
  crestViewBox: string;
  crestPath: string;
};

// Designer crest silhouettes (Quokka for Adrian, Fox for Josephine) inlined so
// the same vector path can flip between outlined grey (unselected) and solid
// white inside a rosegold circle (selected).
const QUOKKA_CREST_PATH =
  "M55.1931 33.6694C54.1846 30.3662 52.2913 27.9095 50.2539 25.2876C49.6982 24.565 49.122 23.8218 48.5663 23.0786C47.7843 21.9844 46.9405 20.9315 46.0967 19.8786C46.179 19.858 46.2614 19.8167 46.3231 19.7135C47.7637 17.4012 48.2576 14.4284 47.6402 11.7858C47.064 9.32906 45.3147 7.05812 43.0509 5.88136C41.1164 4.86975 38.9966 4.72524 37.0621 5.46846C35.1893 6.21167 33.6252 7.38844 32.5345 8.91616C31.1968 8.81294 29.715 8.83358 28.0275 9.04003C24.8787 9.43228 21.9152 10.2787 19.2604 11.5587C18.6224 11.8684 18.005 12.2193 17.4288 12.6116C17.4082 12.591 17.3876 12.5497 17.3671 12.529C15.6589 11.5381 13.8479 11.1665 11.7899 11.3729C9.73189 11.5794 7.90027 12.6735 6.62431 14.4696C5.20429 16.5341 4.64863 19.3212 5.22487 21.7573C5.88343 24.565 7.83853 27.1456 10.3287 28.5288C10.3699 28.5288 10.3904 28.5288 10.4316 28.5495C10.1641 29.7675 9.91711 30.9856 9.71131 32.2036C9.54667 33.1327 9.36145 34.041 9.17623 34.9288C8.51767 38.17 7.90027 41.2255 8.45593 44.6319C9.38203 50.2679 13.2305 54.9956 18.7871 57.3079C33.1313 63.2536 61.0995 53.0963 55.1931 33.6901V33.6694Z";

const FOX_CREST_PATH =
  "M57.9934 46.4278C57.9934 46.4278 57.9479 46.2894 57.9024 46.2433C55.2653 43.3143 54.9925 32.5441 54.9697 31.4371C58.9255 21.9583 59.1528 15.3624 58.9482 12.272C58.88 11.2803 58.3344 10.404 57.4705 9.91965L56.9476 9.61983C56.311 9.25083 55.5835 9.15858 54.9243 9.32002C50.8776 10.3117 44.2392 17.2997 42.9661 18.6835C41.4656 18.0608 34.1907 15.3394 25.2334 16.8615C24.2786 15.2702 19.1179 7.05988 15.3441 5.26099C14.7302 4.96118 14.0027 4.91506 13.298 5.14568L12.7296 5.33018C11.7975 5.63 11.07 6.368 10.7972 7.33663C9.97878 10.3348 8.88754 16.8384 10.9109 26.9168C10.6835 27.9777 8.27372 38.4481 5.13641 40.8005C5.0682 40.8467 5.02273 40.9158 5 40.985C5 40.985 5 41.0081 5 41.0312V41.0773C5 41.1234 5 41.1695 5 41.2387C8.84208 59.2506 51.1959 62.8484 58.0161 46.6815C58.0161 46.6815 58.0161 46.6584 58.0161 46.6354C58.0161 46.5892 58.0388 46.5662 58.0388 46.5201V46.4739V46.4278H57.9934Z";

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
  crestViewBox: string;
  crestPath: string;
  isSelected: boolean;
  className: string;
};

const PovCardShell = ({
  height,
  outlinePath,
  crestViewBox,
  crestPath,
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

    {isSelected && <circle cx="100" cy="38" r="23" className="fill-rosegold" />}

    <svg
      x={isSelected ? 87 : 85}
      y={isSelected ? 25 : 23}
      width={isSelected ? 26 : 30}
      height={isSelected ? 26 : 30}
      viewBox={crestViewBox}
    >
      <path
        d={crestPath}
        fill={isSelected ? "#ffffff" : "none"}
        stroke={isSelected ? "none" : "#8f8f9b"}
        strokeWidth={isSelected ? 0 : 4.5}
        strokeLinejoin="round"
      />
    </svg>
  </svg>
);

const POV_OPTIONS: readonly PovOption[] = [
  {
    id: "adrian",
    characterUrl: adrianPovUrl,
    labelKey: "game.adrianName",
    crestViewBox: "0 0 61 64",
    crestPath: QUOKKA_CREST_PATH
  },
  {
    id: "josephine",
    characterUrl: josephinePovUrl,
    labelKey: "game.josephineName",
    crestViewBox: "0 0 64 62",
    crestPath: FOX_CREST_PATH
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
              className={`group relative flex aspect-200/260 w-full cursor-pointer flex-col items-center rounded-3xl transition-transform duration-150 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-rosegold tall:aspect-200/392`}
            >
              {/* Unified arched card shell + crest medallion (compact portrait vs full-body on tall screens) */}
              <PovCardShell
                height={CHARACTER_HEIGHTS.SHORT}
                outlinePath={POV_CARD_COMPACT_PATH}
                crestViewBox={option.crestViewBox}
                crestPath={option.crestPath}
                isSelected={isSelected}
                className="tall:hidden"
              />
              <PovCardShell
                height={CHARACTER_HEIGHTS.TALL}
                outlinePath={POV_CARD_FULL_PATH}
                crestViewBox={option.crestViewBox}
                crestPath={option.crestPath}
                isSelected={isSelected}
                className="hidden tall:block"
              />

              {/* Chest-up portrait on short screens; full-body on tall screens */}
              <div className="relative z-10 flex min-h-0 w-full flex-1 flex-col px-3 pt-[35%] tall:px-[14%] tall:pt-[40%] tall:pb-[4%]">
                <div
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
                </div>
              </div>

              {/* Character name */}
              <span
                className={`relative z-10 py-[7%] text-sm font-bold tracking-wide transition-colors duration-150 tall:pt-0 tall:pb-[10%] ${
                  isSelected ? "text-ink" : "text-surface"
                }`}
              >
                {t(option.labelKey)}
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
        className="mt-5 w-full cursor-pointer rounded-2xl border-2 border-surface bg-surface px-6 py-2.5 text-sm font-extrabold tracking-[0.15em] text-ink uppercase transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rosegold"
      >
        {t("game.playCta")}
      </button>

      <PillLink to={homeTo} variant="dark" className="mt-4">
        {t("errors.backHome")}
      </PillLink>
    </section>
  );
};

export default PovSelectionScreen;
