import type { Note } from "./story";
import kit from "../assets/game/notes/kit.webp";
import laptop from "../assets/game/notes/laptop.webp";
import phone from "../assets/game/notes/phone.webp";
import code from "../assets/game/notes/code.webp";
import swiss from "../assets/game/notes/swiss.webp";
import noodles from "../assets/game/notes/noodles.webp";
import natto from "../assets/game/notes/natto.webp";
import globe from "../assets/game/notes/globe.webp";
import taipei from "../assets/game/notes/taipei.webp";
import steak from "../assets/game/notes/steak.webp";
export const noteDetails = {
  littleMemories: { art: kit, chapter: 1 },
  gradeX: { art: laptop, chapter: 1 },
  keepInContact: { art: phone, chapter: 2 },
  howItStarted: { art: code, chapter: 2 },
  twoNewYears: { art: swiss, chapter: 2 },
  lunch: { art: noodles, chapter: 3 },
  dinner: { art: natto, chapter: 3 },
  oneHourCloser: { art: globe, chapter: 4 },
  challengeAccepted: { art: taipei, chapter: 4 },
  surpriseDinner: { art: steak, chapter: 5 }
} as const satisfies Record<Note, { art: string; chapter: number }>;
