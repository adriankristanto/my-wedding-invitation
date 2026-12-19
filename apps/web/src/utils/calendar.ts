import { couple, wedding, venue, VENUE_MAPS_URL } from "../wedding";

const utcStamp = (timestamp: number) =>
  new Date(timestamp).toISOString().replace(/[-:]/g, "").replace(".000Z", "Z");

const MAX_ICS_LINE_OCTETS = 75;
const utf8Encoder = new TextEncoder();

// RFC 5545 Section 3.1: fold lines longer than 75 UTF-8 octets using CRLF + single space
const foldIcsLine = (line: string): string => {
  const folded: string[] = [];
  let current = "";
  let currentBytes = 0;

  for (const char of line) {
    const charBytes = utf8Encoder.encode(char).length;
    if (currentBytes + charBytes > MAX_ICS_LINE_OCTETS) {
      folded.push(current);
      current = ` ${char}`;
      currentBytes = 1 + charBytes;
    } else {
      current += char;
      currentBytes += charBytes;
    }
  }

  folded.push(current);
  return folded.join("\r\n");
};

type CalendarText = { title: string; description: string };

// Escape text before folding so punctuation in translated copy is preserved.
const escapeIcsText = (value: string) =>
  value.replace(/[\\;,]/g, "\\$&").replace(/\r\n?|\n/g, "\\n");

export const buildWeddingIcs = ({ title, description }: CalendarText) => {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    `PRODID:-//${couple} Wedding//EN`,
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    "UID:adrian-josephine-wedding-2027@wedding-invite",
    "DTSTAMP:20261215T000000Z",
    `DTSTART:${utcStamp(wedding.matrimony.start)}`,
    `DTEND:${utcStamp(wedding.reception.end)}`,
    `SUMMARY:${escapeIcsText(title)}`,
    `LOCATION:${escapeIcsText(venue)}`,
    `DESCRIPTION:${escapeIcsText(description)}`,
    `URL:${VENUE_MAPS_URL}`,
    "END:VEVENT",
    "END:VCALENDAR"
  ];

  return `${lines.map(foldIcsLine).join("\r\n")}\r\n`;
};

export const downloadWeddingCalendar = (text: CalendarText) => {
  const icsContent = buildWeddingIcs(text);
  const blob = new Blob([icsContent], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download =
    wedding.groom.first + "-and-" + wedding.bride.first + "-Wedding.ics";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};
