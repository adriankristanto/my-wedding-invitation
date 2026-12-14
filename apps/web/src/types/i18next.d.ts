import type { Resources, DefaultNS } from "../i18n";

declare module "i18next" {
  interface CustomTypeOptions {
    defaultNS: DefaultNS;
    resources: Resources["en"];
  }
}
