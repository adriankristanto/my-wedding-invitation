import { expect, it } from "vitest";
import hardHat from "../assets/game/story/hard-hat.webp";
import { artwork, mapArtwork } from "./memoryArt";
import { getLandmarks } from "./story";

it("uses a hard hat only on Josephine’s map while sharing the Chapter 2 unlock", () => {
  const adrian = getLandmarks("adrian")[1];
  const josephine = getLandmarks("josephine")[1];
  expect(josephine.id).toBe(adrian.id);
  expect(mapArtwork(josephine.id, "josephine")).toBe(hardHat);
  expect(mapArtwork(adrian.id, "adrian")).toBe(artwork.laptop);
});
