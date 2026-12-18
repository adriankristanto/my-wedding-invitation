import { collectGraphemes } from "unicode-segmenter/grapheme";

// Measure real line wrapping, but only break inside a word when it cannot
// fit on a page by itself. Never split a combined emoji or accented letter.
export function wishPages(text: string, fits: (candidate: string) => boolean) {
  if (!text || fits(text)) return [text];

  const chars =
    typeof Intl.Segmenter === "function"
      ? Array.from(
          new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(
            text
          ),
          (part) => part.segment
        )
      : collectGraphemes(text);
  const pages: string[] = [];
  let start = 0;
  while (start < chars.length) {
    // Find the longest prefix that fits, always taking at least one glyph.
    let end = start + 1;
    let high = chars.length + 1;
    while (end + 1 < high) {
      const mid = Math.floor((end + high) / 2);
      if (fits(chars.slice(start, mid).join("").trim())) end = mid;
      else high = mid;
    }
    const isSpace = (index: number) => !chars[index]?.trim();
    if (!isSpace(end)) {
      let boundary = end;
      while (boundary > start && !isSpace(boundary - 1)) boundary--;
      if (boundary > start) end = boundary;
    }
    while (end < chars.length && isSpace(end)) end++;
    pages.push(chars.slice(start, end).join(""));
    start = end;
  }
  return pages;
}
