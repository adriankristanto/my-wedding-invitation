import { PALETTE_COLORS, type PaletteColorId } from "./avatarConfig";

type ColorSwatchGridProps = {
  selected: PaletteColorId;
  onSelect: (colorId: PaletteColorId) => void;
  disabled?: boolean;
  groupLabel: string;
};

const ColorSwatchGrid = ({
  selected,
  onSelect,
  disabled = false,
  groupLabel
}: ColorSwatchGridProps) => {
  return (
    <div
      role="group"
      aria-label={groupLabel}
      className="mx-auto mt-4 grid max-w-56 grid-cols-4 justify-items-center gap-3.5"
    >
      {PALETTE_COLORS.map((color) => {
        const isSelected = selected === color.id;
        return (
          <button
            key={color.id}
            type="button"
            disabled={disabled}
            aria-label={color.label}
            aria-pressed={isSelected}
            onClick={() => onSelect(color.id)}
            style={{ backgroundColor: color.hex }}
            className={`size-10 cursor-pointer rounded-full transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rosegold disabled:cursor-not-allowed disabled:opacity-60 ${
              isSelected
                ? "ring-[3px] ring-surface ring-offset-2 ring-offset-[#353548]"
                : "ring-1 ring-surface/20"
            }`}
          />
        );
      })}
    </div>
  );
};

export default ColorSwatchGrid;
