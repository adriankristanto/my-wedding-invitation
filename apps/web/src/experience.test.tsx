import { fireEvent, render, screen } from "@testing-library/react";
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
    attendanceCount: 1,
    revision: 1,
    attendanceInferred: false,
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

it("ignores a late invitation response after leaving the reset link", async () => {
  const pending = Promise.resolve(guest);
  vi.spyOn(api, "getInvite").mockReturnValue(pending);
  new Guide().action("skip");
  visit("/i/tester?reset=1").unmount();
  await pending;
  expect(localStorage.getItem("wedding.reset.1")).toBeNull();
  expect(new Guide().update(1, scene).active).toBe(false);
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
  expect(
    Object.keys(localStorage).some((key) => key.startsWith("wedding.reset"))
  ).toBe(false);
});

it.each(["reset=1&reset=2", "reset=beta2", "reset="])(
  "ignores %s",
  async (query) => {
    vi.spyOn(api, "getInvite").mockResolvedValue(guest);
    selectLanguage("id");
    visit("/i/tester?" + query);
    await screen.findByRole("button", { name: "Ketuk untuk membuka undangan" });
    expect(screen.getByTestId("url")).toHaveTextContent("POP?" + query);
    expect(initialLanguage()).toBe("id");
    expect(experienceKeys.getState()).toBe(original);
  }
);

it("keeps a failed link retryable and lets the guest continue with saved progress", async () => {
  vi.spyOn(api, "getInvite").mockResolvedValue(guest);
  new Guide().action("skip");
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new DOMException("Full", "QuotaExceededError");
  });
  visit("/i/tester?reset=1&lang=en#intro");
  await screen.findByRole("dialog", { name: /couldn’t reset/i });
  expect(screen.getByTestId("url")).toHaveTextContent(
    "POP?reset=1&lang=en#intro"
  );
  expect(screen.getByRole("button", { name: "Try again" })).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: /Continue/ }));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(new Guide().update(1, scene).active).toBe(false);
  expect(experienceKeys.getState()).toBe(original);
});

it("keeps the new round across reloads and prevents stale tab writes", async () => {
  const oldGuide = new Guide();
  const oldStore = useMemories.getState();
  oldStore.unlock("camera");
  vi.resetModules();
  const secondTab = await import("./experience");
  secondTab.applyExperienceReset(new URLSearchParams("reset=1"));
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

it("advances numerically, cleans up each round and ignores older links", () => {
  for (const round of ["1", "2", "10"]) {
    const previous = experienceKeys.getState();
    reset(round);
    expect(localStorage.getItem("wedding.reset." + round)).toBe("1");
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
    reset(round);
    expect(experienceKeys.getState()).toBe(latest);
    expect(localStorage.getItem("wedding.reset.10")).toBe("1");
    expect(initialLanguage("?lang=en")).toBe("id");
    expect(new Guide().update(1, scene).active).toBe(false);
    expect(useMemories.getState()).toBe(progress);
  }
});

it("rejects invalid round numbers", () => {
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
    reset(value);
  }
  expect(experienceKeys.getState()).toBe(original);
  expect(
    Object.keys(localStorage).some((key) => key.startsWith("wedding.reset"))
  ).toBe(false);
});

it("treats a saved beta2 marker as round 2 until a higher reset arrives", async () => {
  localStorage.setItem("wedding.reset", "beta2");
  localStorage.setItem("wedding.language.beta2", "id");
  vi.resetModules();
  const tab = await import("./experience");
  tab.applyExperienceReset(new URLSearchParams("reset=2"));
  expect(localStorage.getItem(tab.experienceKeys.getState().language)).toBe(
    "id"
  );
  tab.applyExperienceReset(new URLSearchParams("reset=3"));
  expect(localStorage.getItem("wedding.reset.3")).toBe("1");
  expect(localStorage.getItem("wedding.language.beta2")).toBeNull();
});

it("keeps the higher round when another tab advances during a lower reset", async () => {
  reset("8");
  vi.resetModules();
  const other = await import("./experience");
  const write = Storage.prototype.setItem;
  vi.spyOn(Storage.prototype, "setItem").mockImplementationOnce(
    (key, value) => {
      // Tab A read 8. Tab B finishes 10 just before A writes 9.
      other.applyExperienceReset(new URLSearchParams("reset=10"));
      write.call(localStorage, "wedding.language.beta10", "id");
      write.call(localStorage, key, value);
    }
  );
  expect(reset("9")).toBe("complete");
  expect(initialLanguage()).toBe("id");
  expect(
    Object.keys(localStorage).filter((key) => key.startsWith("wedding.reset"))
  ).toEqual(["wedding.reset.10"]);
  expect(reset("9")).toBe("complete");
  expect(initialLanguage()).toBe("id");
});

it.each(["storage", "pageshow", "visibilitychange"])(
  "prompts a stale tab to reload on %s",
  async (event) => {
    vi.spyOn(api, "getInvite").mockResolvedValue(guest);
    visit("/i/tester");
    await screen.findByRole("button", { name: /tap to open invitation/i });
    expect(screen.queryByRole("dialog")).toBeNull();
    localStorage.setItem("wedding.reset.3", "1");
    if (event === "storage")
      fireEvent(
        window,
        new StorageEvent("storage", { key: "wedding.reset.3", newValue: "1" })
      );
    else if (event === "pageshow") fireEvent(window, new Event("pageshow"));
    else fireEvent(document, new Event("visibilitychange"));
    await screen.findByRole("dialog", { name: /another tab/i });
    expect(screen.getByRole("button", { name: "Reload page" })).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: /Continue/ }));
    expect(screen.queryByRole("dialog")).toBeNull();
  }
);

it("keeps a successful reset if cleanup fails", () => {
  new Guide().action("skip");
  vi.spyOn(Storage.prototype, "removeItem").mockImplementation(() => {
    throw new DOMException("Blocked", "SecurityError");
  });
  expect(reset("2")).toBe("complete");
  expect(new Guide().update(1, scene).step).toBe("move");
});
