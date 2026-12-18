import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent
} from "react";
import { Link } from "react-router";
import { useTranslation } from "react-i18next";
import { Check, ChevronDown, Languages, Volume2, VolumeX } from "lucide-react";
import WeddingLogo from "../assets/wedding-logo.svg?react";
import { LANGUAGE_OPTIONS, type Language } from "../i18n";
import { useAudioStore } from "../stores/useAudioStore";

type NavigationBarProps = {
  homeTo: string;
};

const NavigationBar = ({ homeTo }: NavigationBarProps) => {
  const { t, i18n } = useTranslation();
  const isMuted = useAudioStore((state) => state.isMuted);
  const toggleMute = useAudioStore((state) => state.toggleMute);

  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const menuContainerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const activeLanguage =
    LANGUAGE_OPTIONS.find((option) => option.code === i18n.language)
      ?.shortLabel ?? "EN";

  useEffect(() => {
    if (!isMenuOpen) return;

    const activeIndex = LANGUAGE_OPTIONS.findIndex(
      (option) => option.code === i18n.language
    );
    const focusIndex = activeIndex >= 0 ? activeIndex : 0;
    itemRefs.current[focusIndex]?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsMenuOpen(false);
        // Return focus to the trigger button when the menu is closed
        // since the menu is closed, if we don't return focus to the trigger button, the user will lose context of where they are in the page
        // the keyboard control will focus back on the top of the page, which is not ideal for accessibility
        triggerRef.current?.focus();
      }
    };

    const handlePointerDown = (event: MouseEvent) => {
      if (
        menuContainerRef.current &&
        // if the user clicks outside the menu container, close the menu
        // this is done by checking whether the element that's being clicked is contained within the menu container
        // note that menu container includes the trigger button and the menu itself
        !menuContainerRef.current.contains(event.target as Node)
      ) {
        setIsMenuOpen(false);
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handlePointerDown);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handlePointerDown);
    };
  }, [isMenuOpen, i18n.language]);

  const handleTriggerKeyDown = (
    event: ReactKeyboardEvent<HTMLButtonElement>
  ) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setIsMenuOpen(true);
    }
  };

  const handleMenuItemKeyDown = (
    event: ReactKeyboardEvent<HTMLButtonElement>,
    index: number
  ) => {
    const count = LANGUAGE_OPTIONS.length;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      itemRefs.current[(index + 1) % count]?.focus();
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      itemRefs.current[(index - 1 + count) % count]?.focus();
    } else if (event.key === "Home") {
      event.preventDefault();
      itemRefs.current[0]?.focus();
    } else if (event.key === "End") {
      event.preventDefault();
      itemRefs.current[count - 1]?.focus();
    } else if (event.key === "Tab") {
      setIsMenuOpen(false);
    }
  };

  const handleSelectLanguage = (code: Language) => {
    void i18n.changeLanguage(code);
    setIsMenuOpen(false);
    // avoids the focus resetting to the top of the screen when the menu is closed
    triggerRef.current?.focus();
  };

  return (
    <header className="sticky top-0 z-20 bg-surface">
      <div className="mx-auto flex h-14 max-w-md items-center justify-between px-5">
        <Link
          // cannot hardcode to "/" since this will drop the guest's token
          // the value will be given by the parent component
          // also, this makes it easier to test the component in isolation
          to={homeTo}
          aria-label={t("nav.homeLinkLabel")}
          className="press-icon flex min-h-11 items-center rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink"
        >
          <WeddingLogo aria-hidden="true" className="h-7 w-auto" />
        </Link>

        <div className="flex items-center gap-3">
          <div ref={menuContainerRef} className="relative">
            <button
              ref={triggerRef}
              type="button"
              aria-haspopup="menu"
              aria-expanded={isMenuOpen}
              aria-label={`${t("nav.languageButtonLabel")} (${activeLanguage})`}
              onClick={() => setIsMenuOpen((open) => !open)}
              onKeyDown={handleTriggerKeyDown}
              className="flex min-h-11 cursor-pointer items-center gap-1.5 rounded-md px-2 py-1.5 text-sm font-black text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
            >
              <Languages aria-hidden="true" className="size-5" />
              <span>{activeLanguage}</span>
              <ChevronDown
                aria-hidden="true"
                className={
                  isMenuOpen
                    ? "size-4 rotate-180 transition-transform"
                    : "size-4 transition-transform"
                }
              />
            </button>

            {isMenuOpen && (
              <div
                role="menu"
                aria-label={t("nav.languageButtonLabel")}
                className="absolute top-full right-0 mt-2 w-44 divide-y divide-ink/10 overflow-hidden rounded-xl border border-ink/10 bg-surface shadow-lg"
              >
                {LANGUAGE_OPTIONS.map((option, index) => {
                  const isSelected = option.code === i18n.language;
                  return (
                    <button
                      key={option.code}
                      ref={(el) => {
                        // fill up the itemRefs array with the actual item elements so that we can call focus on it
                        itemRefs.current[index] = el;
                      }}
                      type="button"
                      role="menuitemradio"
                      aria-checked={isSelected}
                      tabIndex={-1}
                      onClick={() => handleSelectLanguage(option.code)}
                      onKeyDown={(event) => handleMenuItemKeyDown(event, index)}
                      className={`flex min-h-11 w-full cursor-pointer items-center justify-between px-4 py-2.5 text-left text-xs font-black tracking-wide uppercase transition-colors first:rounded-t-xl last:rounded-b-xl hover:bg-ink/5 focus-visible:bg-ink/10 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ink ${
                        isSelected ? "text-ink" : "text-muted"
                      }`}
                    >
                      <span>{option.label}</span>
                      {isSelected && (
                        <span
                          aria-hidden="true"
                          className="flex size-4 items-center justify-center rounded-full bg-ink text-surface"
                        >
                          <Check className="size-3 stroke-3" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <span aria-hidden="true" className="h-6 w-px bg-ink/20" />

          <button
            type="button"
            aria-pressed={isMuted}
            aria-label={isMuted ? t("nav.unmuteLabel") : t("nav.muteLabel")}
            onClick={toggleMute}
            className="press-icon flex size-11 cursor-pointer items-center justify-center rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          >
            {isMuted ? (
              <VolumeX aria-hidden="true" className="size-5 text-muted" />
            ) : (
              <Volume2 aria-hidden="true" className="size-5 text-ink" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
};

export default NavigationBar;
