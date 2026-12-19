import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent
} from "react";
import { useTranslation } from "react-i18next";
import { Check, ChevronDown, Languages } from "lucide-react";
import { LANGUAGE_OPTIONS, selectLanguage, type Language } from "../i18n";

export default function LanguageSelector({
  onCover = false
}: {
  onCover?: boolean;
}) {
  const { t, i18n } = useTranslation();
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
        triggerRef.current?.focus();
      }
    };

    const handlePointerDown = (event: PointerEvent) => {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(event.target as Node)
      ) {
        setIsMenuOpen(false);
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("pointerdown", handlePointerDown);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("pointerdown", handlePointerDown);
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
    selectLanguage(code);
    setIsMenuOpen(false);
    triggerRef.current?.focus();
  };

  return (
    // Anchor to the whole header when the menu and sound controls can't fit side by side.
    <div ref={menuContainerRef} className="@min-[16rem]:relative">
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={isMenuOpen}
        aria-label={`${t("nav.languageButtonLabel")} (${activeLanguage})`}
        onClick={() => setIsMenuOpen((open) => !open)}
        onKeyDown={handleTriggerKeyDown}
        // On the cover, an outside tap dismisses the menu before the full-screen open action can receive it.
        className={`flex min-h-11 cursor-pointer items-center gap-1.5 rounded-md px-2 py-1.5 @max-[16rem]:px-1 text-sm font-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current ${onCover && isMenuOpen ? "before:fixed before:inset-0" : ""}`}
      >
        <Languages aria-hidden="true" className="size-5 @max-[16rem]:hidden" />
        <span className="min-w-6">{activeLanguage}</span>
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
          className="absolute inset-x-0 top-full z-10 mx-auto mt-2 max-h-[calc(100dvh-4rem)] w-44 max-w-[calc(100%-1.5rem)] @min-[16rem]:left-auto @min-[16rem]:max-w-none divide-y divide-ink/10 overflow-y-auto rounded-xl border border-ink/10 bg-surface shadow-lg"
        >
          {LANGUAGE_OPTIONS.map((option, index) => {
            const isSelected = option.code === i18n.language;
            return (
              <button
                key={option.code}
                ref={(el) => {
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
                <span lang={option.code} className="min-w-0 wrap-anywhere">
                  {option.label}
                </span>
                {isSelected && (
                  <span
                    aria-hidden="true"
                    className="flex size-4 shrink-0 items-center justify-center rounded-full bg-ink text-surface"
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
  );
}
