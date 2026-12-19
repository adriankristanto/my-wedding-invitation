export const guestLanguages = ["en", "id", "zh-Hant"] as const;
export type GuestLanguage = (typeof guestLanguages)[number];

export function isGuestLanguage(value: unknown): value is GuestLanguage {
  return guestLanguages.some((code) => code === value);
}
