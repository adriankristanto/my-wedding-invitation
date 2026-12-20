import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, useLocation, useNavigationType } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import App from "./App";
import * as api from "./api/client";
import { applyExperienceReset, experienceKeys } from "./experience";
import { Guide } from "./game/guide";
import { initialLanguage, selectLanguage } from "./i18n";
import { useMemories } from "./stores/useMemories";

const original = experienceKeys.getState();
const guest = {
  name: "Tester",
  seatLimit: 2,
  defaultLanguage: "en",
  rsvp: {
    isAttending: true,
    dietaryRestrictions: "",
    updatedAt: "2026-12-01T00:00:00Z"
  },
  wish: null,
  character: null
} as const;
const scene = { moved: false, collectible: null, guest: false, proposal: null };

function Location() {
  const { search, hash } = useLocation();
  const action = useNavigationType();
  return <output data-testid="url">{action + search + hash}</output>;
}

function visit(url: string) {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <Location />
      <App />
    </MemoryRouter>
  );
}

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
  experienceKeys.setState(original, true);
  useMemories.setState({ found: [], read: [], hintSeen: false });
});

it("starts fresh on a valid invitation and keeps subsequent progress when reopened", async () => {
  const fetch = vi.spyOn(api, "getInvite").mockResolvedValue(guest);
  selectLanguage("zh-Hant");
  new Guide().action("skip");
  const memories = useMemories.getState();
  memories.unlock("camera");
  memories.unlock("gradeX");
  memories.markRead("camera");
  memories.markRead("gradeX");
  memories.markHintSeen();
  localStorage.setItem("unrelated", "keep");

  const link = "/i/tester?reset=beta2&lang=id&from=test#intro";
  const first = visit(link);
  await screen.findByRole("button", { name: "Ketuk untuk membuka undangan" });
  await screen.findByText("REPLACE?lang=id&from=test#intro");
  expect(fetch).toHaveBeenCalledExactlyOnceWith("tester");
  expect(
    screen.getByRole("link", { name: /RSVP/, hidden: true })
  ).toHaveAttribute("href", "/i/tester/confirmed?lang=id");
  expect(new Guide().update(1, scene).step).toBe("move");
  expect(useMemories.getState()).toMatchObject({
    found: [],
    read: [],
    hintSeen: false
  });
  expect(localStorage.getItem("unrelated")).toBe("keep");
  for (const key of Object.values(original))
    expect(localStorage.getItem(key)).toBeNull();
  first.unmount();

  selectLanguage("en");
  new Guide().action("skip");
  memories.unlock("laptop");
  memories.markRead("laptop");
  memories.markHintSeen();
  visit(link);
  await screen.findByRole("button", { name: /tap to open invitation/i });
  await screen.findByText("REPLACE?lang=id&from=test#intro");
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(new Guide().update(1, scene).active).toBe(false);
  expect(useMemories.getState()).toMatchObject({
    found: ["laptop"],
    read: ["laptop"],
    hintSeen: true
  });
});

it("does not consume the reset when the invitation fails to load", async () => {
  vi.spyOn(api, "getInvite").mockRejectedValue(
    new api.ApiError("Missing", 404)
  );
  new Guide().action("skip");
  visit("/i/missing?reset=beta2");
  await screen.findByRole("heading");
  expect(new Guide().update(1, scene).active).toBe(false);
  expect(screen.getByTestId("url")).toHaveTextContent("POP?reset=beta2");
  expect(localStorage.getItem("wedding.reset")).toBeNull();
});

it.each(["reset=beta2&reset=beta2", "reset=unknown", "reset="])(
  "ignores %s",
  async (query) => {
    vi.spyOn(api, "getInvite").mockResolvedValue(guest);
    selectLanguage("id");
    visit("/i/tester?" + query);
    await waitFor(() =>
      expect(screen.getByTestId("url")).toHaveTextContent("REPLACE")
    );
    expect(initialLanguage()).toBe("id");
    expect(experienceKeys.getState()).toBe(original);
  }
);

it("preserves progress if the browser cannot save the marker", () => {
  new Guide().action("skip");
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new DOMException("Full", "QuotaExceededError");
  });
  applyExperienceReset(new URLSearchParams("reset=beta2"));
  expect(new Guide().update(1, scene).active).toBe(false);
  expect(experienceKeys.getState()).toBe(original);
});

it("keeps the new round across reloads even when an older tab writes back", async () => {
  const oldGuide = new Guide();
  const oldStore = useMemories.getState();
  oldStore.unlock("camera");
  vi.resetModules();
  const secondTab = await import("./experience");
  secondTab.applyExperienceReset(new URLSearchParams("reset=beta2"));
  const game = await import("./stores/useMemories");
  game.useMemories.getState().unlock("laptop");

  oldStore.unlock("gradeX");
  oldGuide.action("skip");
  expect(localStorage.getItem(original.discoveries)).toContain("gradeX");

  vi.resetModules();
  const { useMemories: reloaded } = await import("./stores/useMemories");
  const { Guide: ReloadedGuide } = await import("./game/guide");
  expect(reloaded.getState().found).toEqual(["laptop"]);
  expect(new ReloadedGuide().update(1, scene).step).toBe("move");
});
