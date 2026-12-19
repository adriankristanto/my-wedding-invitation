import type { Memory } from "./story";
import type { StoryPov } from "./types";
import hardHat from "../assets/game/story/hard-hat.webp";
import camera from "../assets/game/story/camera.webp";
import car from "../assets/game/story/car.webp";
import ticket from "../assets/game/story/ticket.webp";
import laptop from "../assets/game/story/laptop.webp";
import ring from "../assets/game/story/ring.webp";
import kiss from "../assets/game/story/kiss.webp";

export const artwork = { camera, car, ticket, laptop, ring, kiss };

// Both maps unlock the same saved Chapter 2 memory.
export function mapItem(id: Memory, pov: StoryPov) {
  return id === "laptop" && pov === "josephine" ? "hardHat" : id;
}
const images = { ...artwork, hardHat };
export function mapArtwork(id: Memory, pov: StoryPov) {
  return images[mapItem(id, pov)];
}
