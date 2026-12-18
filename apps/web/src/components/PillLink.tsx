import type { ReactNode } from "react";
import { Link, type LinkProps } from "react-router";

type PillLinkProps = LinkProps & {
  variant?: "light" | "dark";
  children: ReactNode;
};

const VARIANT_CLASSES: Record<"light" | "dark", string> = {
  light:
    "border-ink/25 bg-surface/85 text-ink hover:border-ink/50 hover:bg-ink/5 focus-visible:outline-ink",
  dark: "border-surface/30 bg-surface/8 text-surface hover:border-surface/60 hover:bg-surface/15 focus-visible:outline-rosegold"
};

const PillLink = ({
  variant = "light",
  className = "",
  children,
  ...props
}: PillLinkProps) => {
  return (
    <Link
      {...props}
      className={`tap-area inline-flex items-center justify-center gap-1.5 rounded-full border px-4 py-2.5 text-xs font-bold tracking-wide transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 ${VARIANT_CLASSES[variant]} ${className}`}
    >
      {children}
    </Link>
  );
};

export default PillLink;
