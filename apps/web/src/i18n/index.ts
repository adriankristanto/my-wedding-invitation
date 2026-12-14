import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import { en } from "./locales/en";

export type Language = "en" | "zh" | "id";

export type LanguageOption = {
  code: Language;
  shortLabel: string;
  label: string;
};

export const defaultNS = "translation";

export type DefaultNS = typeof defaultNS;

export const LANGUAGE_OPTIONS: LanguageOption[] = [
  { code: "en", shortLabel: "EN", label: "English" },
  { code: "zh", shortLabel: "ZH", label: "中文" },
  { code: "id", shortLabel: "ID", label: "Bahasa Indonesia" }
];

export const resources = {
  en: {
    translation: en
  },
  zh: {
    translation: en
  },
  id: {
    translation: en
  }
} as const;

export type Resources = typeof resources;

void i18n
  .use(initReactI18next) // passes i18n down to react-i18next
  .init({
    resources,
    lng: "en", // if you're using a language detector, do not define lng
    fallbackLng: "en",
    defaultNS,
    interpolation: {
      // React escapes what it renders; escape t() output yourself
      // before dangerouslySetInnerHTML
      escapeValue: false
    }
  });

export default i18n;
