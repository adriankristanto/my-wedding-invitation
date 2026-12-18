import type { ReactNode } from "react";

type OptionPillButtonProps = {
  selected: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
};

const OptionPillButton = ({
  selected,
  disabled = false,
  onClick,
  children
}: OptionPillButtonProps) => {
  return (
    <button
      type="button"
      disabled={disabled}
      aria-pressed={selected}
      onClick={onClick}
      className={`press-option min-h-11 cursor-pointer rounded-full border-2 px-4 py-2 text-xs font-extrabold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rosegold disabled:cursor-not-allowed disabled:opacity-60 ${
        selected
          ? "border-surface bg-surface text-[#353548]"
          : "border-surface/55 bg-transparent text-surface hover:border-surface/85"
      }`}
    >
      <span className="inline-block">{children}</span>
    </button>
  );
};

export default OptionPillButton;
