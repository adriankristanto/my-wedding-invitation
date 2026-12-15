// Wedding ceremony starts 2027-01-16 at 16:00 WIB (UTC+7) -> 09:00 UTC
// Reception ends around 21:00 WIB (UTC+7) -> 14:00 UTC
export const WEDDING_START_ISO = "2027-01-16T16:00:00+07:00";
export const WEDDING_END_OF_DAY_ISO = "2027-01-17T00:00:00+07:00";

export const VENUE_MAPS_URL =
  "https://www.google.com/maps/search/?api=1&query=Palimanan+Surabaya+Jl.+Citra+Raya+Utama+Lakarsantri+Surabaya";

export const VENUE_EMBED_URL =
  "https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3957.5387826707656!2d112.63678829999999!3d-7.293197299999998!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x2dd7fdeccfd6c169%3A0x258974d4253838aa!2sPalimanan%20Surabaya!5e0!3m2!1sen!2sid!4v1797327402748!5m2!1sen!2sid";

export const buildWeddingIcs = () => {
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Adrian & Josephine Wedding//EN",
    "CALSCALE:GREGORIAN",
    // one way event announcement, no rsvp
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    "UID:adrian-josephine-wedding-2027@wedding-invite",
    "DTSTAMP:20261215T000000Z",
    "DTSTART:20270116T090000Z",
    "DTEND:20270116T140000Z",
    "SUMMARY:The Wedding of Adrian & Josephine",
    "LOCATION:Palimanan Surabaya\\, Jl. Citra Raya Utama\\, Lakarsantri\\, Surabaya\\, Jawa Timur 60219",
    `DESCRIPTION:Holy Matrimony at Palimanan Chapel (16:00 WIB) followed by Wedding Reception at Palimanan Ballroom (18:00 WIB). Google Maps Link: ${VENUE_MAPS_URL}`,
    `URL:${VENUE_MAPS_URL}`,
    "END:VEVENT",
    "END:VCALENDAR"
  ].join("\r\n");
};

export const downloadWeddingCalendar = () => {
  const icsContent = buildWeddingIcs();
  const blob = new Blob([icsContent], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "Adrian-and-Josephine-Wedding.ics";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};
