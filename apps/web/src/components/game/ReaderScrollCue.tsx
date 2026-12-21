import { ChevronsDown } from "lucide-react";
import { useLayoutEffect, useRef } from "react";

// The last child of the scroll area, with zero height so it can't create overflow.
export function ReaderScrollCue({ className = "" }: { className?: string }) {
  const hint = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const cue = hint.current;
    const area = cue?.parentElement;
    if (!area || !cue) return;

    const measure = () => {
      cue.hidden = area.scrollHeight - area.clientHeight - area.scrollTop <= 16;
    };
    measure();
    const observer =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(measure);
    observer?.observe(area);
    for (const child of area.children) {
      if (child !== cue) observer?.observe(child);
    }
    area.addEventListener("scroll", measure, { passive: true });
    return () => {
      area.removeEventListener("scroll", measure);
      observer?.disconnect();
    };
  }, []);

  return (
    <div
      ref={hint}
      hidden
      aria-hidden="true"
      className={`reader-scroll-cue pointer-events-none sticky bottom-2 h-0 ${className}`}
    >
      <ChevronsDown
        strokeWidth={2.5}
        className="ml-auto h-[24px] w-[16px] -translate-y-full rounded-full bg-ink/85 text-rosegold motion-safe:animate-[scroll-nudge_1s_ease-in-out_3]"
      />
    </div>
  );
}
