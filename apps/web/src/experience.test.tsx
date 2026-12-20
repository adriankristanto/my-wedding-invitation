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

  const link = "/i/tester?reset=1&lang=id&from=test#intro";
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
  visit("/i/missing?reset=1");
  await screen.findByRole("heading");
  expect(new Guide().update(1, scene).active).toBe(false);
  expect(screen.getByTestId("url")).toHaveTextContent("POP?reset=1");
  expect(localStorage.getItem("wedding.reset")).toBeNull();
});

it.each(["reset=1&reset=2", "reset=beta2", "reset="])(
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

it("preserves progress if the browser cannot save the marker", async () => {
  new Guide().action("skip");
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new DOMException("Full", "QuotaExceededError");
  });
  await applyExperienceReset(new URLSearchParams("reset=1"));
  expect(new Guide().update(1, scene).active).toBe(false);
  expect(experienceKeys.getState()).toBe(original);
});

it("keeps the new round across reloads and prevents stale tab writes", async () => {
  const oldGuide = new Guide();
  const oldStore = useMemories.getState();
  oldStore.unlock("camera");
  vi.resetModules();
  const secondTab = await import("./experience");
  await secondTab.applyExperienceReset(new URLSearchParams("reset=1"));
  const game = await import("./stores/useMemories");
  game.useMemories.getState().unlock("laptop");

  oldStore.unlock("gradeX");
  oldGuide.action("skip");
  oldStore.markHintSeen();
  selectLanguage("id");
  for (const key of Object.values(original))
    expect(localStorage.getItem(key)).toBeNull();
  expect(useMemories.getState().found).toContain("gradeX");

  vi.resetModules();
  const { useMemories: reloaded } = await import("./stores/useMemories");
  const { Guide: ReloadedGuide } = await import("./game/guide");
  expect(reloaded.getState().found).toEqual(["laptop"]);
  expect(new ReloadedGuide().update(1, scene).step).toBe("move");
});

function reset(value: string) {
  return applyExperienceReset(new URLSearchParams({ reset: value }));
}

it("advances numerically, cleans up each round and ignores older links", async () => {
  for (const round of ["1", "2", "10"]) {
    const previous = experienceKeys.getState();
    await reset(round);
    expect(localStorage.getItem("wedding.reset")).toBe(round);
    for (const key of Object.values(previous))
      expect(localStorage.getItem(key)).toBeNull();
    expect(new Guide().update(1, scene).active).toBe(true);
    expect(useMemories.getState()).toMatchObject({
      found: [],
      read: [],
      hintSeen: false
    });
    expect(initialLanguage("?lang=en")).toBe("en");

    selectLanguage("id");
    new Guide().action("skip");
    const current = useMemories.getState();
    current.unlock("camera");
    current.unlock("gradeX");
    current.markRead("camera");
    current.markRead("gradeX");
    current.markHintSeen();
    expect(localStorage.length).toBe(7);
  }
  const latest = experienceKeys.getState();
  const progress = useMemories.getState();
  for (const round of ["10", "9", "2", "1"]) {
    await reset(round);
    expect(experienceKeys.getState()).toBe(latest);
    expect(localStorage.getItem("wedding.reset")).toBe("10");
    expect(initialLanguage("?lang=en")).toBe("id");
    expect(new Guide().update(1, scene).active).toBe(false);
    expect(useMemories.getState()).toBe(progress);
  }
});

it("rejects invalid round numbers and cancelled visits", async () => {
  for (const value of [
    "0",
    "-1",
    "01",
    " 1",
    "+2",
    "1.5",
    "2e3",
    "0xff",
    "9007199254740992"
  ]) {
    await reset(value);
  }
  await applyExperienceReset(
    new URLSearchParams("reset=2"),
    AbortSignal.abort()
  );
  expect(experienceKeys.getState()).toBe(original);
  expect(localStorage.getItem("wedding.reset")).toBeNull();
});

it("treats a saved beta2 marker as round 2 until a higher reset arrives", async () => {
  localStorage.setItem("wedding.reset", "beta2");
  localStorage.setItem("wedding.language.beta2", "id");
  vi.resetModules();
  const tab = await import("./experience");
  await tab.applyExperienceReset(new URLSearchParams("reset=2"));
  expect(localStorage.getItem(tab.experienceKeys.getState().language)).toBe(
    "id"
  );
  await tab.applyExperienceReset(new URLSearchParams("reset=3"));
  expect(localStorage.getItem("wedding.reset")).toBe("3");
  expect(localStorage.getItem("wedding.language.beta2")).toBeNull();
});
