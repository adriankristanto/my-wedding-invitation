type SwatchButtonProps = {
  hex: string;
  label: string;
  selected: boolean;
  disabled?: boolean;
  onClick: () => void;
};

const SwatchButton = ({
  hex,
  label,
  selected,
  disabled = false,
  onClick
}: SwatchButtonProps) => {
  return (
    <button
      type="button"
      disabled={disabled}
      aria-label={label}
      aria-pressed={selected}
      onClick={onClick}
      style={{ backgroundColor: hex }}
      className={`size-10 cursor-pointer rounded-full transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rosegold disabled:cursor-not-allowed disabled:opacity-60 ${
        selected
          ? "ring-[3px] ring-surface ring-offset-2 ring-offset-[#353548]"
          : "ring-1 ring-surface/20"
      }`}
    />
  );
};

export default SwatchButton;
