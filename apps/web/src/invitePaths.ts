import type { GuestLanguage } from "@my-wedding-invitation/shared/languages";
import type { StoryPov } from "./game/types";

export function storyPovFromQuery(params: URLSearchParams): StoryPov | null {
  const pov = params.get("pov");
  return pov === "adrian" || pov === "josephine" ? pov : null;
}

export function createInvitePaths(token: string, hint?: GuestLanguage) {
  const base = `/i/${encodeURIComponent(token)}`;
  // Carry only the incoming language hint. Other parameters, such as POV,
  // belong to their own page. The guest's explicit choice stays in storage.
  const query = hint ? `?lang=${hint}` : "";
  return {
    home: base + query,
    details: base + "/details" + query,
    confirmed: base + "/confirmed" + query,
    avatar: base + "/avatar" + query,
    play: base + "/play" + query
  };
}
