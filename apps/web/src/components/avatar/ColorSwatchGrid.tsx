import { PALETTE_COLORS, type PaletteColorId } from "./avatarConfig";
import SwatchButton from "./SwatchButton";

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
      className="mx-auto mt-4 grid max-w-[224px] grid-cols-4 justify-items-center gap-3.5"
    >
      {PALETTE_COLORS.map((color) => (
        <SwatchButton
          key={color.id}
          hex={color.hex}
          label={color.label}
          selected={selected === color.id}
          disabled={disabled}
          onClick={() => onSelect(color.id)}
        />
      ))}
    </div>
  );
};

export default ColorSwatchGrid;
