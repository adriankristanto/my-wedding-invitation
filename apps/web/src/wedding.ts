// All times are local to Surabaya (WIB, UTC+7), even for guests overseas.
const date = "2027-01-16";
const timeZone = "Asia/Jakarta";
const atVenue = (time: string) => Date.parse(`${date}T${time}:00+07:00`);

export const wedding = {
  groom: {
    first: "Adrian",
    surname: "Kristanto",
    father: "Sungkono Kristanto",
    mother: "Linawati"
  },
  bride: {
    first: "Josephine",
    surname: "Widyatmadja Lookman",
    father: "Iwandradi Lookman",
    mother: "Wiwi Niarti"
  },
  venueName: "Palimanan Surabaya",
  venueAddress:
    "Jl. Citra Raya Utama, Lakarsantri, Kec. Lakarsantri, Surabaya, Jawa Timur 60219",
  matrimony: { location: "Palimanan Chapel", start: atVenue("16:00") },
  reception: {
    location: "Palimanan Ballroom",
    start: atVenue("18:00"),
    end: atVenue("21:00")
  },
  endOfDay: atVenue("00:00") + 24 * 60 * 60 * 1000
} as const;

export const couple = `${wedding.groom.first} & ${wedding.bride.first}`;
export const venue = `${wedding.venueName}, ${wedding.venueAddress}`;
export const VENUE_MAPS_URL =
  "https://www.google.com/maps/search/?" +
  new URLSearchParams({ api: "1", query: venue });

export function weddingDetails(locale: "en-GB" | "id-ID" | "zh-TW") {
  const { groom, bride, matrimony, reception } = wedding;
  const time = new Intl.DateTimeFormat(locale, {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  });
  return {
    groomName: `${groom.first} ${groom.surname}`,
    brideName: `${bride.first} ${bride.surname}`,
    venueName: wedding.venueName,
    venueAddress: wedding.venueAddress,
    weddingDate: new Intl.DateTimeFormat(locale, {
      timeZone,
      dateStyle: "long"
    }).format(matrimony.start),
    matrimonyLocation: matrimony.location,
    matrimonyTime: time.format(matrimony.start) + " WIB",
    receptionLocation: reception.location,
    receptionTime: time.format(reception.start) + " WIB"
  };
}

// Google Maps embed for the selected venue.
export const VENUE_EMBED_URL =
  "https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3957.5387826707656!2d112.63678829999999!3d-7.293197299999998!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x2dd7fdeccfd6c169%3A0x258974d4253838aa!2sPalimanan%20Surabaya!5e0!3m2!1sen!2sid!4v1797327402748!5m2!1sen!2sid";
