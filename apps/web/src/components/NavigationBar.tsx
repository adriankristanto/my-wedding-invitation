import { useLayoutEffect, useRef } from "react";
import { ChevronsDown } from "lucide-react";
import { Link } from "react-router";
import { useTranslation } from "react-i18next";
import WeddingLogo from "../assets/wedding-logo.svg?react";
import InvitationControls from "./InvitationControls";
import LanguageSelector from "./LanguageSelector";

function ScrollProgress() {
  const track = useRef<HTMLDivElement>(null);
  const hint = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const bar = track.current;
    const cue = hint.current;
    const main = document.getElementById("main-content");
    if (!bar || !cue || !main) return;

    let scrolled = false;
    const measure = () => {
      const height = main.offsetHeight;
      const overflow =
        document.documentElement.scrollHeight - window.innerHeight;
      const remaining = Math.max(0, overflow - window.scrollY);
      bar.hidden = overflow <= 1 || !height;
      if (bar.hidden) return;
      // Include the visible portion from the start. A sticky notice adds
      // scroll distance but isn't part of the content being read.
      const fraction = Math.min(1, Math.max(0, 1 - remaining / height));
      bar.style.setProperty("--progress", String(fraction));
      cue.hidden = scrolled || window.scrollY > 4 || remaining < 24;
    };

    const onScroll = () => {
      if (window.scrollY > 4) scrolled = true;
      measure();
    };
    measure();
    const observer =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(measure);
    observer?.observe(document.body);
    observer?.observe(main);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", measure);
    };
  }, []);

  return (
    <div
      ref={track}
      hidden
      aria-hidden="true"
      className="scroll-progress pointer-events-none absolute inset-x-0 top-full mx-auto h-[4px] max-w-md bg-[#ede3dd]"
    >
      <div className="h-full origin-left scale-x-(--progress) bg-rosegold" />
      <div
        ref={hint}
        className="scroll-cue fixed inset-x-0 bottom-[max(1rem,env(safe-area-inset-bottom))] mx-auto max-w-md"
      >
        <ChevronsDown
          strokeWidth={2.5}
          className="ml-auto mr-[2px] h-[30px] w-[22px] rounded-full bg-ink/85 text-rosegold shadow-sm motion-safe:animate-[scroll-nudge_1s_ease-in-out_3]"
        />
      </div>
    </div>
  );
}

type Props = { homeTo?: string; progressKey?: string };

export default function NavigationBar({ homeTo, progressKey }: Props) {
  const { t } = useTranslation();
  const logo = <WeddingLogo aria-hidden="true" className="h-7 w-auto" />;
  return (
    <header className="sticky top-0 z-20 bg-surface">
      <div className="@container relative mx-auto flex h-14 max-w-md items-center justify-between px-[min(1.25rem,6.25vw)]">
        {homeTo ? (
          <>
            <Link
              to={homeTo}
              aria-label={t("nav.homeLinkLabel")}
              className="press-icon flex min-h-11 min-w-0 items-center rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink"
            >
              {logo}
            </Link>
            <InvitationControls />
          </>
        ) : (
          <>
            {logo}
            <LanguageSelector />
          </>
        )}
      </div>
      {progressKey && <ScrollProgress key={progressKey} />}
    </header>
  );
}
