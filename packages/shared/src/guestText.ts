import { countGraphemes } from "unicode-segmenter/grapheme";

// A single visible character can contain many Unicode code points. Keep a
// separate storage ceiling in sync with migration 007, even for combining marks.
export const wishLimit = { characters: 1000, bytes: 32768 };
export const dietaryLimit = { characters: 500, bytes: 16384 };
const encoder = new TextEncoder();

export function measureGuestText(
  value: string,
  limit: { characters: number; bytes: number }
) {
  const text = value.trim();
  const count = countGraphemes(text);
  const tooLong = count > limit.characters;
  const tooLarge = encoder.encode(text).length > limit.bytes;
  return { count, tooLong, tooLarge, valid: !tooLong && !tooLarge };
}
