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
      className="tap-area press-option group size-[40px] cursor-pointer rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rosegold disabled:cursor-not-allowed disabled:opacity-60"
    >
      <span
        style={{ backgroundColor: hex }}
        className={`block size-full rounded-full motion-safe:group-enabled:group-hover:scale-105 ${
          selected
            ? "ring-[3px] ring-surface ring-offset-2 ring-offset-[#353548]"
            : "ring-1 ring-surface/20"
        }`}
      />
    </button>
  );
};

export default SwatchButton;
