import stringWidth from "string-width";
import { rsvpStatuses, type RsvpRow } from "./rsvps.js";

// Only shorten values for the terminal. Keep whole graphemes (including emoji).
const graphemes = new Intl.Segmenter();
function preview(text: string, limit: number) {
  const singleLine = text.replace(/[\s\p{Cc}]+/gu, " ").trim();
  if (stringWidth(singleLine) <= limit) return singleLine;
  let remaining = limit - 1; // Reserve one column for the ellipsis.
  let result = "";
  for (const { segment } of graphemes.segment(singleLine)) {
    remaining -= stringWidth(segment);
    if (remaining < 0) break;
    result += segment;
  }
  return result + "…";
}

export function formatRsvpList(rows: readonly RsvpRow[], columns = 80) {
  if (!rows.length) return "No matching invitations.";

  // References, statuses and seat counts are ASCII. Names and notes can span
  // multiple terminal columns per character, even within a single emoji.
  const refWidth = Math.max(...rows.map((row) => row.reference.length));
  const statusWidth = Math.max(...rsvpStatuses.map((status) => status.length));
  const prefix = (ref: string, status: string, seats: string) =>
    [ref.padEnd(refWidth), status.padEnd(statusWidth), seats.padEnd(9)].join(
      "  "
    );
  const header = prefix("Ref", "Status", "Count/Max");
  const width = Math.max(6, Math.floor((columns - header.length - 4) / 2));
  const line = (start: string, name: string, diet: string) => {
    const label = preview(name, width);
    const padding = " ".repeat(width - stringWidth(label));
    return [start, label + padding, preview(diet, width)].join("  ").trimEnd();
  };
  return [
    line(header, "Name", "Diet"),
    ...(rows.some((row) => row.attendance_inferred)
      ? ["~ Estimated count, awaiting confirmation"]
      : []),
    ...rows.map((row) =>
      line(
        prefix(
          row.reference,
          row.status,
          `${row.attendance_inferred ? "~" : ""}${row.attendance_count ?? "-"}/${row.seat_limit}`
        ),
        row.name,
        row.dietary_restrictions ?? ""
      )
    )
  ].join("\n");
}
