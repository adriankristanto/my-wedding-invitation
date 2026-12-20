import {
  isGuestLanguage,
  type GuestLanguage
} from "@my-wedding-invitation/shared/languages";
import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import { experienceKeys, saveExperienceValue } from "../experience";
import { en } from "./locales/en";
import { id } from "./locales/id";
import { zhHant } from "./locales/zh-Hant";

export const defaultNS = "translation";
export type DefaultNS = typeof defaultNS;

export const resources = {
  en: { translation: en },
  id: { translation: id },
  "zh-Hant": { translation: zhHant }
} as const satisfies Record<GuestLanguage, { translation: unknown }>;
export type Resources = typeof resources;
export type Language = keyof Resources;

export const LANGUAGE_OPTIONS = [
  { code: "en", shortLabel: "EN", label: "English" },
  { code: "id", shortLabel: "ID", label: "Bahasa Indonesia" },
  { code: "zh-Hant", shortLabel: "ZH", label: "繁體中文" }
] as const;

let temporaryChoice: Language | undefined;
experienceKeys.subscribe(() => {
  temporaryChoice = undefined;
});

export function languageHint(search: string) {
  const hint = new URLSearchParams(search).get("lang");
  return isGuestLanguage(hint) ? hint : undefined;
}

export function initialLanguage(
  search = "",
  guestDefault?: Language
): Language {
  if (temporaryChoice) return temporaryChoice;
  try {
    const saved = localStorage.getItem(experienceKeys.getState().language);
    if (isGuestLanguage(saved)) return saved;
  } catch {
    // Private browsing can restrict storage.
  }
  const hint = languageHint(search);
  if (hint) return hint;
  if (isGuestLanguage(guestDefault)) return guestDefault;

  const preferences = navigator.languages?.length
    ? navigator.languages
    : [navigator.language];
  for (const locale of preferences) {
    if (/^id(-|$)/i.test(locale)) return "id";
    if (/^en(-|$)/i.test(locale)) return "en";
    if (/^zh-(hant|tw|hk|mo)(-|$)/i.test(locale)) return "zh-Hant";
  }
  return "en";
}

// Only a deliberate menu selection should become a device preference.
export function applyInitialLanguage(search: string, guestDefault?: Language) {
  const language = initialLanguage(search, guestDefault);
  if (i18n.language !== language) void i18n.changeLanguage(language);
}

export function selectLanguage(language: Language) {
  void i18n.changeLanguage(language);
  const saved = saveExperienceValue(
    experienceKeys.getState().language,
    language
  );
  temporaryChoice = saved ? undefined : language;
}

i18n.on("languageChanged", (language) => {
  document.documentElement.lang = language;
  document.title = i18n.t("pageTitle");
});

void i18n.use(initReactI18next).init({
  resources,
  lng: initialLanguage(window.location.search),
  fallbackLng: "en",
  defaultNS,
  interpolation: {
    // React escapes text before rendering it.
    escapeValue: false
  }
});

export default i18n;
