import { callY, createCallTrigger } from "../../game/story";
import { useMemories } from "../../stores/useMemories";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Outlet, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CharactersResponse } from "@my-wedding-invitation/shared";
import * as sound from "../../audio/sound";
import * as apiClient from "../../api/client";
import * as mountGameModule from "../../game/mountGame";
import type { GameCallbacks, GameInstance, StoryPov } from "../../game/types";
import { createInvitePaths } from "../../invitePaths";
import type { InviteOutletContext } from "../../hooks/useInviteContext";
import { useAudioStore } from "../../stores/useAudioStore";
import adrianStory from "../../assets/game/collectibles/adrian.svg";
import josephineStory from "../../assets/game/collectibles/josephine.svg";
import { mapArtwork } from "../../game/memoryArt";
import GameStage from "./GameStage";

const makeInviteContext = (): InviteOutletContext => ({
  guest: {
    name: "Alice & Bob",
    seatLimit: 2,
    defaultLanguage: "en",
    rsvp: null,
    wish: null,
    character: null
  },
  token: "valid-token",
  paths: createInvitePaths("valid-token"),
  isIntroActive: false,
  updateGuest: vi.fn(),
  rsvpSubmission: { status: "idle" },
  submitRsvp: vi.fn().mockResolvedValue(true),
  editRsvp: vi.fn(),
  wishSubmission: { status: "idle" },
  submitWish: vi.fn().mockResolvedValue(true),
  editWish: vi.fn(),
  characterSubmission: { status: "idle" },
  submitCharacter: vi.fn().mockResolvedValue(true),
  editCharacter: vi.fn()
});

const renderGameStage = (
  pov: StoryPov = "josephine",
  onReload?: () => void,
  context = makeInviteContext()
) => {
  return render(
    <MemoryRouter initialEntries={["/"]}>
      <Routes>
        <Route element={<Outlet context={context} />}>
          <Route
            path="/"
            element={
              <GameStage pov={pov} onSwitchPov={vi.fn()} onReload={onReload} />
            }
          />
        </Route>
      </Routes>
    </MemoryRouter>
  );
};

describe("GameStage lifecycle (ADR 0003)", () => {
  beforeEach(() => {
    useAudioStore.getState().reset();
  });

  afterEach(() => {
    useMemories.setState({ found: [], read: [], hintSeen: false });
    localStorage.removeItem("wedding.sparkleHintSeen.v1");
    localStorage.removeItem("wedding.discoveries.v1");
    localStorage.removeItem("wedding.readNotes.v1");
    localStorage.removeItem("wedding.readCollectibles.v1");
    useAudioStore.getState().reset();
    vi.restoreAllMocks();
  });

  it("merges stale discoveries and read status across tabs without remounting Phaser", async () => {
    vi.spyOn(apiClient, "getCharacters").mockResolvedValue({ characters: [] });
    const mount = vi.spyOn(mountGameModule, "mountGame");
    renderGameStage();
    await screen.findByRole("heading", { name: /josephine’s pov/i });
    const update = vi.fn();
    const unsubscribe = mount.mock.calls[0]![1].watchDiscoveries(update);
    const key = "wedding.discoveries.v1";
    // A tab writes before this tab receives its storage event.
    localStorage.setItem(key, '["kiss"]');
    act(() => useMemories.getState().unlock("gradeX"));
    expect(JSON.parse(localStorage.getItem(key)!)).toEqual(["gradeX", "kiss"]);
    act(() => useMemories.getState().markRead("gradeX"));
    // Simulate a concurrent write based on a stale snapshot.
    localStorage.setItem(key, '["camera","littleMemories","unknown"]');
    localStorage.setItem("wedding.readNotes.v1", '["littleMemories"]');
    act(() => {
      window.dispatchEvent(new StorageEvent("storage", { key }));
    });
    expect(update).toHaveBeenLastCalledWith([
      "gradeX",
      "kiss",
      "camera",
      "littleMemories"
    ]);
    expect(JSON.parse(localStorage.getItem(key)!)).toEqual([
      "gradeX",
      "kiss",
      "camera",
      "littleMemories"
    ]);
    expect(useMemories.getState().read).toEqual(["gradeX", "littleMemories"]);
    expect(mount).toHaveBeenCalledTimes(1);
    unsubscribe();
  });

  it("keeps progress from a closed tab when its storage event arrives after a competing write", async () => {
    vi.spyOn(apiClient, "getCharacters").mockResolvedValue({ characters: [] });
    renderGameStage();
    await screen.findByRole("heading", { name: /josephine’s pov/i });
    const found = "wedding.discoveries.v1";
    const read = "wedding.readNotes.v1";
    // Our tab won both writes. The other tab closed before it could repair them.
    act(() => {
      useMemories.getState().unlock("gradeX");
      useMemories.getState().markRead("gradeX");
    });
    const deliver = (key: string, newValue: string) => {
      act(() => {
        window.dispatchEvent(
          new StorageEvent("storage", {
            key,
            newValue,
            storageArea: localStorage
          })
        );
      });
    };
    deliver(found, '["kiss","littleMemories","invalid"]');
    deliver(read, '["littleMemories","invalid"]');
    deliver(found, "invalid JSON");
    expect(useMemories.getState().found).toEqual([
      "gradeX",
      "kiss",
      "littleMemories"
    ]);
    expect(useMemories.getState().read).toEqual(["gradeX", "littleMemories"]);
    expect(JSON.parse(localStorage.getItem(found)!)).toEqual(
      useMemories.getState().found
    );
    expect(JSON.parse(localStorage.getItem(read)!)).toEqual(
      useMemories.getState().read
    );
  });

  it("retries a missing map in place without restarting the story", async () => {
    vi.spyOn(apiClient, "getCharacters").mockResolvedValue({ characters: [] });
    const mount = vi.spyOn(mountGameModule, "mountGame");
    renderGameStage();
    await screen.findByRole("heading", { name: /josephine’s pov/i });
    const callbacks = mount.mock.calls[0]![1].callbacks;
    const retry = vi.fn(() => callbacks.onMapNotice?.({ status: "loading" }));
    act(() => {
      callbacks.onChapterChanged?.(2);
      callbacks.onMapNotice?.({ status: "failed", retry });
    });
    fireEvent.click(screen.getByRole("button", { name: /try again/i }));
    expect(retry).toHaveBeenCalledOnce();
    expect(screen.getByText(/loading the next chapter/i)).toBeVisible();
    act(() => callbacks.onMapNotice?.(null));
    expect(screen.queryByText(/loading the next chapter/i)).toBeNull();
    expect(
      screen.getByRole("heading", { name: /chapter 2/i })
    ).toBeInTheDocument();
    expect(mount).toHaveBeenCalledOnce();
  });

  it("pauses for encounters, resumes on close and carries anonymous discoveries between POVs", async () => {
    vi.spyOn(apiClient, "getCharacters").mockResolvedValue({
      characters: [
        {
          name: "Guest One",
          customisations: null,
          wishMessage: "Congratulations!"
        }
      ]
    });
    const pause = vi.fn(),
      resume = vi.fn();
    const original = mountGameModule.mountGame;
    const mount = vi
      .spyOn(mountGameModule, "mountGame")
      .mockImplementation((container, config) => ({
        ...original(container, config),
        pause,
        resume
      }));
    const first = renderGameStage("adrian");
    await screen.findByRole("heading", { name: /adrian’s pov/i });
    const config = mount.mock.calls[0]?.[1];
    expect(config?.guestNpcs[0]).toMatch(/^data:image\/svg/);
    expect(JSON.stringify(config)).not.toMatch(
      /Guest One|valid-token|Congratulations/
    );
    act(() => {
      config?.callbacks.onLoreUnlocked?.(["littleMemories"], {
        x: 0.2,
        y: 0.5
      });
      config?.callbacks.onInteract?.({ kind: "collectible", id: "camera" });
    });
    expect(screen.getByText(/found 01\/06/i)).toBeVisible();
    expect(pause).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(resume).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: /our memories/i }));
    expect(screen.getAllByText("Memory to Unlock")).toHaveLength(4);
    expect(screen.getByText("Secret")).toBeVisible();
    expect(screen.queryByRole("img", { name: /laptop/i })).toBeNull();
    expect(screen.getByRole("img", { name: /camera/i })).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: /camera/i }));
    expect(screen.getByText("First Encounter")).toBeVisible();
    expect(
      screen.getByText(/It all began with an ordinary encounter/)
    ).toBeVisible();
    fireEvent.click(screen.getByText("Story notes"));
    expect(screen.getByText("1/10")).toBeVisible();
    expect(screen.queryByText("Grade X")).toBeNull();
    expect(screen.getByText("New")).toBeVisible();
    fireEvent.click(screen.getByText("Little Memories"));
    expect(screen.getByText(/Josephine remembers/)).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Josephine" }));
    expect(screen.getByText(/I'd hurt my leg/)).toBeVisible();
    fireEvent.click(screen.getByText("Back"));
    expect(screen.queryByText("New")).toBeNull();
    expect(localStorage.getItem("wedding.readNotes.v1")).toBe(
      JSON.stringify(["littleMemories"])
    );
    fireEvent.click(screen.getByText("Little Memories"));
    expect(screen.getByText(/Josephine remembers/)).toBeVisible();
    fireEvent.click(screen.getByText("Wishes"));
    fireEvent.click(screen.getByText("Guest One"));
    expect(screen.getByText("Congratulations!")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(mount).toHaveBeenCalledTimes(1);
    expect(
      JSON.parse(localStorage.getItem("wedding.discoveries.v1") ?? "null")
    ).toEqual(["littleMemories", "camera"]);
    first.unmount();
    act(() =>
      config?.callbacks.onInteract?.({ kind: "collectible", id: "car" })
    );
    renderGameStage("josephine");
    await screen.findByRole("heading", { name: /josephine’s pov/i });
    const second = mount.mock.calls[1]?.[1];
    const update = vi.fn();
    const unsubscribe = second!.watchDiscoveries(update);
    expect(update).toHaveBeenCalledWith(["littleMemories", "camera"]);
    unsubscribe();
    expect(second?.guestNpcs).toEqual(config?.guestNpcs);
    act(() => second?.callbacks.onInteract?.({ kind: "npc", index: 0 }));
    expect(screen.getByText("Wedding guest")).toBeVisible();
    expect(screen.getByRole("dialog", { name: "Guest One" })).toHaveTextContent(
      "Congratulations!"
    );
    fireEvent.click(screen.getByText("Click to continue", { exact: false }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("retries the sparkle hint if reading a collectible interrupts the first discovery", async () => {
    vi.spyOn(apiClient, "getCharacters").mockResolvedValue({ characters: [] });
    const mount = vi.spyOn(mountGameModule, "mountGame");
    renderGameStage();
    await screen.findByRole("button", { name: "Our Memories" });
    const callbacks = mount.mock.calls[0]![1].callbacks;
    act(() => {
      callbacks.onLoreUnlocked?.(["gradeX"], { x: 0.8, y: 0.5 });
      callbacks.onInteract?.({ kind: "collectible", id: "camera" });
    });
    fireEvent.click(screen.getByRole("button", { name: "Read memory" }));
    expect(screen.getByRole("button", { name: "Collectibles" })).toHaveFocus();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(useMemories.getState().found).toContain("gradeX");
    expect(useMemories.getState().hintSeen).toBe(false);
    act(() =>
      callbacks.onLoreUnlocked?.(["littleMemories"], { x: 0.2, y: 0.5 })
    );
    expect(screen.getByText(/Walk past sparkling objects/)).toBeVisible();
    expect(localStorage.getItem("wedding.sparkleHintSeen.v1")).toBe("1");
  });

  it("lists discoveries newest first regardless of narrative order, read status or POV", async () => {
    vi.spyOn(apiClient, "getCharacters").mockResolvedValue({ characters: [] });
    const found = [
      "gradeX",
      "camera",
      "lunch",
      "dinner",
      "littleMemories"
    ] as const;
    useMemories.setState({ found: [...found] });
    const first = renderGameStage("adrian");
    const open = async () => {
      fireEvent.click(
        await screen.findByRole("button", { name: "Our Memories" })
      );
      expect(screen.getByRole("button", { name: "Story notes" })).toHaveFocus();
    };
    const checkOrder = () => {
      const rows = within(screen.getByRole("dialog")).getAllByRole("button", {
        name: /Little Memories|Lunch|Dinner|Grade X/
      });
      expect(rows.map((row) => row.textContent?.replace("New", ""))).toEqual([
        "Little Memories",
        "Dinner",
        "Lunch",
        "Grade X"
      ]);
    };
    await open();
    checkOrder();
    fireEvent.click(screen.getByText("Little Memories"));
    fireEvent.click(screen.getByText("Back"));
    checkOrder();
    first.unmount();
    renderGameStage("josephine");
    await open();
    checkOrder();
    expect(useMemories.getState().found).toEqual(found);
  });

  it("keeps the alert while focus moves between stories and expires it after focus leaves", async () => {
    vi.spyOn(apiClient, "getCharacters").mockResolvedValue({ characters: [] });
    const mount = vi.spyOn(mountGameModule, "mountGame");
    renderGameStage();
    const memories = await screen.findByRole("button", {
      name: "Our Memories"
    });
    vi.useFakeTimers();
    try {
      act(() =>
        mount.mock.calls[0]![1].callbacks.onLoreUnlocked?.(
          ["lunch", "dinner"],
          { x: 0.8, y: 0.5 }
        )
      );
      const [lunch, dinner] = screen.getAllByRole("button", {
        name: /Tap to read/
      });
      act(() => lunch!.focus());
      act(() => vi.advanceTimersByTime(6000));
      expect(lunch).toHaveFocus();
      act(() => dinner!.focus());
      act(() => vi.advanceTimersByTime(6000));
      expect(dinner).toHaveFocus();
      act(() => memories.focus());
      act(() => vi.advanceTimersByTime(5000));
      expect(screen.queryByText("Dinner")).toBeNull();
      expect(memories).toHaveFocus();
    } finally {
      vi.useRealTimers();
    }
  });

  it("shows a paired discovery once with reduced motion and marks only the opened note read", async () => {
    vi.spyOn(apiClient, "getCharacters").mockResolvedValue({ characters: [] });
    const mount = vi.spyOn(mountGameModule, "mountGame");
    const cue = vi.spyOn(sound, "cue");
    renderGameStage();
    const memories = await screen.findByRole("button", {
      name: "Our Memories"
    });
    const discover = () =>
      mount.mock.calls[0]![1].callbacks.onLoreUnlocked?.(["lunch", "dinner"], {
        x: 0.8,
        y: 0.5
      });
    act(discover);
    act(discover);
    expect(cue.mock.calls.filter(([id]) => id === "story")).toHaveLength(1);
    expect(memories).toHaveAccessibleDescription("Unread memories: 2");
    expect(screen.getByText(/Walk past sparkling objects/)).toBeVisible();
    fireEvent.click(
      screen.getByRole("button", { name: /Dinner.*Tap to read/ })
    );
    expect(screen.getByRole("heading", { name: "Dinner" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Story notes" })).toHaveFocus();
    expect(useMemories.getState().read).toEqual(["dinner"]);
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(memories).toHaveAccessibleDescription("Unread memories: 1");
    fireEvent.click(memories);
    const notes = screen.getByRole("button", { name: "Story notes" });
    expect(notes).toHaveAttribute("aria-pressed", "true");
    expect(notes).toHaveAccessibleDescription("Unread memories: 1");
    fireEvent.click(screen.getByText("Lunch"));
    expect(notes).not.toHaveAttribute("aria-describedby");
    expect(memories).not.toHaveAttribute("aria-describedby");
  });

  it.each([
    ["adrian", "Laptop", adrianStory],
    ["josephine", "Hard hat", josephineStory]
  ] as const)(
    "keeps %s's preview and opens the matching illustration with the shared story",
    async (pov, item, illustration) => {
      vi.spyOn(apiClient, "getCharacters").mockResolvedValue({
        characters: []
      });
      useMemories.setState({ found: ["laptop"] });
      renderGameStage(pov);
      fireEvent.click(
        await screen.findByRole("button", { name: "Our Memories" })
      );
      const image = () => screen.getByRole("img", { name: item });
      expect(image()).toHaveAttribute("src", mapArtwork("laptop", pov));
      fireEvent.click(image());
      expect(image()).toHaveAttribute("src", illustration);
      expect(screen.getByText("Teach Me to Code")).toBeVisible();
      expect(screen.getByText(/almost every day/)).toBeVisible();
      expect(screen.queryByRole("group", { name: "Perspective" })).toBeNull();
      fireEvent.click(screen.getByText("Back"));
      expect(image()).toHaveAttribute("src", mapArtwork("laptop", pov));
    }
  );

  it("holds the collectible count until Continue, and lets a player read the hard hat immediately", async () => {
    vi.spyOn(apiClient, "getCharacters").mockResolvedValue({ characters: [] });
    const mount = vi.spyOn(mountGameModule, "mountGame");
    renderGameStage();
    const memories = await screen.findByRole("button", {
      name: "Our Memories"
    });
    const callbacks = mount.mock.calls[0]![1].callbacks;
    act(() => callbacks.onInteract?.({ kind: "collectible", id: "camera" }));
    expect(memories).not.toHaveAttribute("aria-describedby");
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(memories).toHaveAccessibleDescription("Unread memories: 1");
    act(() => callbacks.onInteract?.({ kind: "collectible", id: "laptop" }));
    expect(screen.getByRole("img", { name: "Hard hat" })).toHaveAttribute(
      "src",
      mapArtwork("laptop", "josephine")
    );
    fireEvent.click(screen.getByRole("button", { name: "Read memory" }));
    expect(
      screen.getByRole("heading", { name: "Teach Me to Code" })
    ).toBeVisible();
    expect(screen.getByRole("img", { name: "Hard hat" })).toHaveAttribute(
      "src",
      josephineStory
    );
    expect(localStorage.getItem("wedding.readCollectibles.v1")).toBe(
      '["laptop"]'
    );
    fireEvent.click(screen.getByText("Back"));
    expect(screen.getByRole("button", { name: /Camera/ })).toHaveTextContent(
      "New"
    );
    expect(
      screen.getByRole("button", { name: /Hard hat/ })
    ).not.toHaveTextContent("New");
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    act(() => callbacks.onLoreUnlocked?.(["gradeX"], { x: 0.8, y: 0.5 }));
    expect(memories).toHaveAccessibleDescription("Unread memories: 2");
    fireEvent.click(memories);
    expect(screen.getByRole("button", { name: "Story notes" })).toHaveAttribute(
      "aria-pressed",
      "true"
    );
    expect(
      screen.getByRole("button", { name: "Collectibles" })
    ).toHaveAccessibleDescription("Unread memories: 1");
  });

  it("keeps the unread badge after a short alert expires and groups nearby office sources", async () => {
    vi.spyOn(apiClient, "getCharacters").mockResolvedValue({ characters: [] });
    const mount = vi.spyOn(mountGameModule, "mountGame");
    renderGameStage();
    const memories = await screen.findByRole("button", {
      name: "Our Memories"
    });
    const callbacks = mount.mock.calls[0]![1].callbacks;
    vi.useFakeTimers();
    try {
      act(() =>
        callbacks.onLoreUnlocked?.(["howItStarted"], { x: 0.8, y: 0.5 })
      );
      act(() => vi.advanceTimersByTime(400));
      act(() =>
        callbacks.onLoreUnlocked?.(["keepInContact"], { x: 0.2, y: 0.5 })
      );
      expect(screen.getByText("How It Started")).toBeVisible();
      expect(screen.getByText("Keep in Contact")).toBeVisible();
      act(() => vi.advanceTimersByTime(5000));
      expect(screen.queryByText("How It Started")).toBeNull();
      expect(screen.queryByText("Keep in Contact")).toBeNull();
      expect(memories).toHaveAccessibleDescription("Unread memories: 2");
      act(() =>
        callbacks.onLoreUnlocked?.(["littleMemories"], { x: 0.2, y: 0.5 })
      );
      expect(screen.queryByText(/Walk past sparkling objects/)).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it("counts discoveries separately from story notes and permanent card numbers", async () => {
    useMemories.setState({ found: ["kiss", "gradeX"] });
    vi.spyOn(apiClient, "getCharacters").mockResolvedValue({ characters: [] });
    const mount = vi.spyOn(mountGameModule, "mountGame");
    renderGameStage();
    await screen.findByRole("button", { name: "Our Memories" });
    const config = mount.mock.calls[0]?.[1];
    act(() =>
      config?.callbacks.onInteract?.({ kind: "collectible", id: "car" })
    );
    expect(screen.getByText("Found 02/06")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    fireEvent.click(screen.getByRole("button", { name: "Our Memories" }));
    fireEvent.click(screen.getByRole("button", { name: /red car/i }));
    expect(screen.getByText("03/06")).toBeVisible();
    expect(screen.getByText(/car park of the hotel/)).toBeVisible();
  });

  it("identifies guests without inventing a wish when there is none", async () => {
    const guest = {
      name: "Guest One",
      customisations: { skinTone: "peach" },
      wishMessage: null
    };
    vi.spyOn(apiClient, "getCharacters").mockResolvedValue({
      characters: [guest]
    });
    const mount = vi.spyOn(mountGameModule, "mountGame");
    renderGameStage();
    await screen.findByRole("button", { name: "Our Memories" });
    const callbacks = mount.mock.calls[0]![1].callbacks;
    act(() => callbacks.onGuide?.({ active: true, step: "npc" }));
    expect(
      screen.getByText(/their name and any wish they’ve shared/)
    ).toBeVisible();
    act(() => callbacks.onInteract?.({ kind: "npc", index: 0 }));
    expect(screen.getByText("Wedding guest")).toBeVisible();
    expect(screen.getByText("This guest joined our story.")).toBeVisible();
    expect(screen.queryByText("Congratulations!")).toBeNull();
    fireEvent.click(screen.getByText(/click to continue/i));
    fireEvent.click(screen.getByRole("button", { name: "Our Memories" }));
    fireEvent.click(screen.getByText("Wishes"));
    expect(screen.queryByText("Guest One")).toBeNull();
    expect(guest.wishMessage).toBeNull();
  });

  it("confirms leaving for RSVP and lets guests resume the same game", async () => {
    vi.spyOn(apiClient, "getCharacters").mockResolvedValue({ characters: [] });
    const mount = vi.spyOn(mountGameModule, "mountGame");
    renderGameStage();
    const rsvp = await screen.findByRole("button", { name: "RSVP" });
    fireEvent.click(rsvp);
    expect(
      screen.getByText(/leave the game and go to the RSVP page/i)
    ).toBeVisible();
    expect(
      screen.getByRole("link", { name: "Go to RSVP page" })
    ).toHaveAttribute("href", "/i/valid-token/details");
    fireEvent.click(screen.getByRole("button", { name: "Back to the game" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(rsvp).toBeVisible();
    expect(mount).toHaveBeenCalledTimes(1);
  });

  it("keeps guests who have already replied on the confirmation route", async () => {
    vi.spyOn(apiClient, "getCharacters").mockResolvedValue({ characters: [] });
    const context = makeInviteContext();
    context.guest.rsvp = {
      isAttending: false,
      attendanceCount: 0,
      revision: 1,
      attendanceInferred: false,
      dietaryRestrictions: null,
      updatedAt: "2026-12-01T00:00:00Z"
    };
    renderGameStage("adrian", undefined, context);
    fireEvent.click(await screen.findByRole("button", { name: "RSVP" }));
    expect(
      screen.getByRole("link", { name: "Go to RSVP page" })
    ).toHaveAttribute("href", "/i/valid-token/confirmed");
  });

  it("offers the end-call hint without an animation event with reduced motion", async () => {
    vi.spyOn(apiClient, "getCharacters").mockResolvedValue({ characters: [] });
    const mount = vi.spyOn(mountGameModule, "mountGame");
    renderGameStage();
    await screen.findByRole("button", { name: "RSVP" });
    vi.useFakeTimers();
    try {
      act(() =>
        mount.mock.calls[0]?.[1].callbacks.onInteract?.(
          createCallTrigger()(callY)!
        )
      );
      fireEvent.click(screen.getByRole("button", { name: "Receive" }));
      act(() => vi.advanceTimersByTime(1499));
      expect(screen.queryByText(/tap to close/i)).toBeNull();
      act(() => vi.advanceTimersByTime(1));
      fireEvent.click(screen.getByText(/tap to close/i));
      expect(screen.queryByRole("dialog")).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it("keeps the conversation complete and the same hint timer when motion returns", async () => {
    vi.spyOn(apiClient, "getCharacters").mockResolvedValue({ characters: [] });
    const mount = vi.spyOn(mountGameModule, "mountGame");
    renderGameStage();
    await screen.findByRole("button", { name: "RSVP" });
    act(() =>
      mount.mock.calls[0]![1].callbacks.onInteract?.(
        createCallTrigger()(callY)!
      )
    );
    const events = new EventTarget();
    const motion = {
      ...window.matchMedia("(prefers-reduced-motion: reduce)"),
      matches: false,
      addEventListener: events.addEventListener.bind(events),
      removeEventListener: events.removeEventListener.bind(events)
    };
    vi.spyOn(window, "matchMedia").mockReturnValue(motion);
    const setReduced = (matches: boolean) => {
      motion.matches = matches;
      act(() => {
        events.dispatchEvent(new Event("change"));
      });
    };
    vi.useFakeTimers();
    try {
      fireEvent.click(screen.getByRole("button", { name: "Receive" }));
      const panels = screen.getByRole("dialog").querySelector(".call-panels");
      expect(panels).toHaveAttribute("data-complete", "false");
      setReduced(true);
      act(() => vi.advanceTimersByTime(1000));
      setReduced(false);
      expect(panels).toHaveAttribute("data-complete", "true");
      act(() => vi.advanceTimersByTime(500));
      expect(screen.getByText(/tap to close/i)).toBeVisible();
    } finally {
      vi.useRealTimers();
    }
  });

  it("allows an empty collection to finish the call, see the proposal and reach RSVP", async () => {
    vi.spyOn(apiClient, "getCharacters").mockResolvedValue({ characters: [] });
    const mount = vi.spyOn(mountGameModule, "mountGame");
    renderGameStage();
    await screen.findByRole("heading", { name: /josephine’s pov/i });
    const config = mount.mock.calls[0]?.[1];
    expect(useMemories.getState().found).toEqual([]);
    const motion = window.matchMedia("(prefers-reduced-motion: no-preference)");
    vi.spyOn(window, "matchMedia").mockReturnValue({
      ...motion,
      matches: false
    });
    const ringtone = vi.spyOn(sound, "incomingCall");
    const checkCall = createCallTrigger();
    act(() => config?.callbacks.onInteract?.(checkCall(callY)!));
    fireEvent(
      screen.getByRole("dialog"),
      new Event("cancel", { cancelable: true })
    );
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(checkCall(callY - 10)).toBeNull();
    expect(checkCall(callY + 10)).toBeNull();
    act(() => config?.callbacks.onInteract?.(checkCall(callY)!));
    expect(useMemories.getState().found).not.toContain("twoNewYears");
    const notification = screen.getByRole("dialog", {
      name: /Incoming video call/i
    });
    expect(ringtone).toHaveBeenLastCalledWith(true);
    expect(notification).toHaveTextContent("Incoming video call...");
    expect(
      within(notification).getByRole("img", { name: "Adrian & Josephine" })
    ).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Receive" }));
    expect(ringtone).toHaveBeenLastCalledWith(false);
    expect(useMemories.getState().found).toContain("twoNewYears");
    expect(screen.queryByText("Two New Years")).toBeNull();
    const messages = screen.getAllByRole("listitem");
    expect(messages.map((message) => message.textContent)).toEqual([
      "It’s beautiful here!",
      "Wish you were here too! 🇨🇭",
      "How’s Switzerland?",
      "So jealous! Take me there!"
    ]);
    const dialog = within(screen.getByRole("dialog"));
    expect(dialog.getAllByRole("button")).toHaveLength(1);
    expect(
      screen.getByRole("dialog").querySelector(".lucide-mic, .lucide-video")
    ).toBeNull();
    const hangup = dialog.getByRole("button", { name: "End call" });
    expect(hangup).toBeEnabled();
    const lastMessage = screen.getByText(/Wish you were here/).closest("li")!;
    // React uses the prefixed event in jsdom without AnimationEvent.
    const finish = (message: HTMLElement) =>
      fireEvent(
        message,
        new Event(
          "AnimationEvent" in window ? "animationend" : "webkitAnimationEnd",
          { bubbles: true }
        )
      );
    for (const message of messages) {
      if (message !== lastMessage) finish(message);
    }
    expect(hangup).toHaveAttribute("data-complete", "false");
    vi.useFakeTimers();
    try {
      act(() => vi.advanceTimersByTime(5000));
      expect(screen.queryByText(/tap to close/i)).toBeNull();
      finish(lastMessage);
      expect(hangup).toHaveAttribute("data-complete", "true");
      act(() => vi.advanceTimersByTime(1499));
      expect(screen.queryByText(/tap to close/i)).toBeNull();
      act(() => vi.advanceTimersByTime(1));
      expect(hangup).toHaveTextContent("Tap to close");
    } finally {
      vi.useRealTimers();
    }
    fireEvent.click(hangup);
    expect(screen.getByText("Two New Years")).toBeVisible();
    expect(checkCall(callY + 10)).toBeNull();
    expect(checkCall(callY)).toBeNull();
    act(() => config?.callbacks.onInteract?.({ kind: "proposal" }));
    expect(screen.queryByRole("region", { name: "Credits" })).toBeNull();
    fireEvent.click(screen.getByText(/will you marry me/i));
    const credits = within(screen.getByRole("region", { name: "Credits" }));
    expect(
      credits.getByRole("img", { name: "Adrian Kristanto (AKAdrian)" })
    ).toBeVisible();
    expect(credits.getByRole("img", { name: "Ferdinanfiv" })).toBeVisible();
    expect(credits.queryByRole("link")).toBeNull();
    expect(screen.getByRole("link", { name: /RSVP now/i })).toHaveAttribute(
      "href",
      "/i/valid-token/details"
    );
    fireEvent.click(screen.getByText("Back to the game"));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("mounts the game, syncs mute changes without remounting, and calls destroy on unmount", async () => {
    vi.spyOn(apiClient, "getCharacters").mockResolvedValue({
      characters: [
        {
          name: "Charlie",
          customisations: { skinTone: "peach" },
          wishMessage: "Congrats!"
        }
      ]
    });

    const originalMountGame = mountGameModule.mountGame;
    const setMutedSpy = vi.fn();
    const destroySpy = vi.fn();

    const mountSpy = vi
      .spyOn(mountGameModule, "mountGame")
      .mockImplementation((container, config) => {
        const realInstance = originalMountGame(container, config);
        const wrapped: GameInstance = {
          ...realInstance,
          setMuted: (isMuted) => {
            setMutedSpy(isMuted);
            realInstance.setMuted(isMuted);
          },
          destroy: () => {
            destroySpy();
            realInstance.destroy();
          }
        };
        return wrapped;
      });

    const { container, unmount } = renderGameStage("josephine");

    expect(
      await screen.findByRole("heading", {
        name: /josephine’s pov — chapter 1/i
      })
    ).toBeInTheDocument();

    expect(mountSpy).toHaveBeenCalledTimes(1);
    const gameContainer = container.querySelector('[data-game-mounted="true"]');
    expect(gameContainer).toBeInTheDocument();
    expect(gameContainer).toHaveAttribute("data-game-pov", "josephine");

    // Toggling mute must call setMuted on the live instance without destroying/remounting
    act(() => {
      useAudioStore.getState().toggleMute();
    });
    expect(setMutedSpy).toHaveBeenCalledWith(true);
    expect(mountSpy).toHaveBeenCalledTimes(1);
    expect(destroySpy).not.toHaveBeenCalled();

    // Leaving the game must clean up via destroy()
    unmount();
    expect(destroySpy).toHaveBeenCalledTimes(1);
  });

  it("falls back to an empty NPC array when getCharacters rejects", async () => {
    vi.spyOn(apiClient, "getCharacters").mockRejectedValue(
      new Error("Network failure")
    );
    const mountSpy = vi.spyOn(mountGameModule, "mountGame");

    renderGameStage("adrian");

    expect(
      await screen.findByRole("heading", { name: /adrian’s pov — chapter 1/i })
    ).toBeInTheDocument();
    expect(mountSpy).toHaveBeenCalledTimes(1);
    expect(mountSpy).toHaveBeenCalledWith(
      expect.any(HTMLElement),
      expect.objectContaining({
        pov: "adrian",
        watchDiscoveries: expect.any(Function),
        guestNpcs: []
      })
    );
  });

  it("ignores late NPC responses and aborts the request after unmounting", async () => {
    let resolveCharacters: ((value: CharactersResponse) => void) | undefined;
    let capturedSignal: AbortSignal | undefined;

    vi.spyOn(apiClient, "getCharacters").mockImplementation(
      (_token, _limit, signal) => {
        capturedSignal = signal;
        return new Promise<CharactersResponse>((resolve) => {
          resolveCharacters = resolve;
        });
      }
    );
    const mountSpy = vi.spyOn(mountGameModule, "mountGame");

    const { unmount } = renderGameStage("adrian");

    expect(screen.getByText(/preparing the story/i)).toBeInTheDocument();
    expect(capturedSignal?.aborted).toBe(false);

    unmount();
    expect(capturedSignal?.aborted).toBe(true);

    // Resolving after unmount must be ignored and never mount the game
    await act(async () => {
      resolveCharacters?.({
        characters: [
          { name: "Late Guest", customisations: null, wishMessage: "Hi!" }
        ]
      });
      await Promise.resolve();
    });

    expect(mountSpy).not.toHaveBeenCalled();
  });

  it("does not steal keyboard focus if the guest interacted with another control while NPCs were loading", async () => {
    let resolveCharacters: ((value: CharactersResponse) => void) | undefined;
    vi.spyOn(apiClient, "getCharacters").mockImplementation(
      () =>
        new Promise<CharactersResponse>((resolve) => {
          resolveCharacters = resolve;
        })
    );

    const context = makeInviteContext();
    render(
      <>
        <button type="button">Language menu</button>
        <MemoryRouter initialEntries={["/"]}>
          <Routes>
            <Route element={<Outlet context={context} />}>
              <Route
                path="/"
                element={<GameStage pov="adrian" onSwitchPov={vi.fn()} />}
              />
            </Route>
          </Routes>
        </MemoryRouter>
      </>
    );

    const externalButton = screen.getByRole("button", {
      name: /language menu/i
    });
    externalButton.focus();
    expect(externalButton).toHaveFocus();

    await act(async () => {
      resolveCharacters?.({ characters: [] });
      await Promise.resolve();
    });

    expect(
      await screen.findByRole("heading", { name: /adrian’s pov — chapter 1/i })
    ).toBeInTheDocument();
    expect(externalButton).toHaveFocus();
  });

  it("highlights Interact when the proposal is in reach but its marker is obscured", async () => {
    vi.spyOn(apiClient, "getCharacters").mockResolvedValue({ characters: [] });
    const mount = vi.spyOn(mountGameModule, "mountGame");
    renderGameStage();
    await screen.findByRole("button", { name: "RSVP" });
    const callbacks = mount.mock.calls[0]![1].callbacks;
    act(() => {
      callbacks.onInteractionChanged?.({ kind: "proposal" });
      callbacks.onGuide?.({ active: false, step: "interact" });
    });
    expect(screen.getByText("Tap Interact to continue.")).toBeVisible();
    const button = screen.getByRole("button", { name: "Interact" });
    expect(button).toBeEnabled();
    expect(button).toHaveAttribute("data-guided", "true");
  });

  it("lets guests skip and replay guidance without restarting the game", async () => {
    vi.spyOn(apiClient, "getCharacters").mockResolvedValue({ characters: [] });
    const mount = vi.spyOn(mountGameModule, "mountGame");
    renderGameStage("adrian");
    await screen.findByRole("heading", { name: /adrian’s pov/i });
    const guide = vi.spyOn(mount.mock.results[0]!.value, "guide");
    const callbacks = mount.mock.calls[0]![1].callbacks;
    act(() => callbacks.onGuide?.({ active: true, step: "thread" }));
    expect(
      screen.getByText(/follow the red thread to find Josephine/i)
    ).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Skip tutorial" }));
    expect(guide).toHaveBeenCalledWith("skip");
    act(() => callbacks.onGuide?.({ active: false, step: null }));
    fireEvent.click(screen.getByRole("button", { name: "Replay tutorial" }));
    expect(guide).toHaveBeenCalledWith("replay");
    expect(mount).toHaveBeenCalledTimes(1);
  });

  it("wires analog joystick movement, chapter dating gradient transitions, and interact button to GameInstance", async () => {
    vi.spyOn(apiClient, "getCharacters").mockResolvedValue({ characters: [] });

    const setMoveVectorSpy = vi.fn();
    const triggerInteractSpy = vi.fn();
    let capturedCallbacks: GameCallbacks | undefined;

    const originalMountGame = mountGameModule.mountGame;
    vi.spyOn(mountGameModule, "mountGame").mockImplementation(
      (container, config) => {
        capturedCallbacks = config.callbacks;
        const real = originalMountGame(container, config);
        return {
          ...real,
          setMoveVector: setMoveVectorSpy,
          triggerInteract: triggerInteractSpy
        };
      }
    );

    renderGameStage("adrian");

    expect(
      await screen.findByRole("heading", { name: /adrian’s pov — chapter 1/i })
    ).toBeInTheDocument();

    const chapterBanner = screen.getByText(/^chapter 1$/i);
    expect(chapterBanner).toHaveAttribute("data-dating", "false");

    // Dragging the analog joystick upward and releasing emits normalized vectors
    const joystick = screen.getByRole("group", { name: /movement controls/i });
    vi.spyOn(joystick, "getBoundingClientRect").mockReturnValue({
      x: 0,
      y: 0,
      left: 0,
      top: 0,
      right: 104,
      bottom: 104,
      width: 104,
      height: 104,
      toJSON: () => {}
    });

    fireEvent.pointerDown(joystick, { pointerId: 1, clientX: 52, clientY: 24 });
    expect(setMoveVectorSpy).toHaveBeenCalledWith({ x: 0, y: -1 });
    fireEvent.pointerMove(joystick, { pointerId: 1, clientX: 80, clientY: 52 });
    expect(setMoveVectorSpy).toHaveBeenCalledWith({ x: 1, y: 0 });
    fireEvent.pointerUp(joystick, { pointerId: 1, clientX: 80, clientY: 52 });
    expect(setMoveVectorSpy).toHaveBeenLastCalledWith({ x: 0, y: 0 });

    // Crossing into Chapter 3 turns the chapter island into the dating gradient
    act(() => {
      capturedCallbacks?.onChapterChanged?.(3);
    });
    expect(screen.getByText(/^chapter 3$/i)).toHaveAttribute(
      "data-dating",
      "true"
    );

    // Becoming near an interactable activates the Interact button
    const interactButton = screen.getByRole("button", {
      name: /no interaction/i
    });
    expect(interactButton).toBeDisabled();

    act(() => {
      capturedCallbacks?.onInteractionChanged?.({
        id: "camera",
        kind: "collectible"
      });
    });
    const activeInteractButton = screen.getByRole("button", {
      name: /^interact$/i
    });
    expect(activeInteractButton).toBeEnabled();
    fireEvent.click(activeInteractButton);
    expect(triggerInteractSpy).toHaveBeenCalledTimes(1);
  });

  it("hides the HUD and shows a retry alert when game assets fail to load, then recovers on retry", async () => {
    vi.spyOn(apiClient, "getCharacters").mockResolvedValue({ characters: [] });

    const destroySpy = vi.fn();
    let attempt = 0;

    const mountSpy = vi
      .spyOn(mountGameModule, "mountGame")
      .mockImplementation((container, config) => {
        attempt += 1;
        const currentAttempt = attempt;
        container.dataset.gameMounted = "true";
        container.dataset.gamePov = config.pov;

        void Promise.resolve().then(() => {
          if (currentAttempt === 1) {
            config.callbacks.onLoadFailed?.("assets");
          } else {
            config.callbacks.onReady?.();
          }
        });

        return {
          pause() {},
          resume() {},
          setMoveVector() {},
          guide() {},
          triggerInteract() {},
          setMuted() {},
          destroy: destroySpy
        };
      });

    renderGameStage("adrian");

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(/unable to load the story/i);
    expect(
      screen.queryByRole("group", { name: /movement controls/i })
    ).not.toBeInTheDocument();
    expect(mountSpy).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: /try again/i }));

    expect(destroySpy).toHaveBeenCalledTimes(1);
    expect(
      await screen.findByRole("heading", { name: /adrian’s pov — chapter 1/i })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("group", { name: /movement controls/i })
    ).toBeInTheDocument();
    expect(mountSpy).toHaveBeenCalledTimes(2);
  });

  it("offers a page reload when the game engine dynamic import fails", async () => {
    vi.spyOn(apiClient, "getCharacters").mockResolvedValue({ characters: [] });

    vi.spyOn(mountGameModule, "mountGame").mockImplementation(
      (container, config) => {
        container.dataset.gameMounted = "true";
        container.dataset.gamePov = config.pov;
        void Promise.resolve().then(() => {
          config.callbacks.onLoadFailed?.("engine");
        });
        return {
          pause() {},
          resume() {},
          setMoveVector() {},
          guide() {},
          triggerInteract() {},
          setMuted() {},
          destroy() {}
        };
      }
    );

    const onReload = vi.fn();
    renderGameStage("adrian", onReload);

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(/game engine couldn't be loaded/i);
    expect(
      screen.queryByRole("button", { name: /try again/i })
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /reload page/i }));
    expect(onReload).toHaveBeenCalledTimes(1);
  });

  it("explains browser incompatibility and offers navigation when Canvas is unsupported", async () => {
    vi.spyOn(apiClient, "getCharacters").mockResolvedValue({ characters: [] });
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);

    renderGameStage("adrian");

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(/browser not supported/i);
    expect(
      screen.queryByRole("button", { name: /try again/i })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /reload page/i })
    ).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /go to rsvp/i })).toHaveAttribute(
      "href",
      "/i/valid-token/details"
    );
    expect(
      screen.getByRole("link", { name: /back to invitation/i })
    ).toHaveAttribute("href", "/i/valid-token");
  });

  it("times out a hanging asset load and ignores late onReady callbacks", async () => {
    vi.spyOn(apiClient, "getCharacters").mockResolvedValue({ characters: [] });

    const bootModule = await import("../../game/bootPhaserGame");
    const destroySpy = vi.fn();
    let lateOnReady: (() => void) | undefined;

    vi.spyOn(bootModule, "bootPhaserGame").mockImplementation(
      (_container, config) => {
        lateOnReady = config.callbacks.onReady;
        return {
          pause() {},
          resume() {},
          setMoveVector() {},
          guide() {},
          triggerInteract() {},
          setMuted() {},
          destroy: destroySpy
        };
      }
    );

    vi.useFakeTimers();
    try {
      renderGameStage("adrian");

      await act(async () => {
        await vi.advanceTimersByTimeAsync(0);
      });
      expect(screen.getByText(/preparing the story/i)).toBeInTheDocument();

      await act(async () => {
        await vi.advanceTimersByTimeAsync(15_000);
      });

      expect(destroySpy).toHaveBeenCalledTimes(1);
      expect(screen.getByRole("alert")).toHaveTextContent(
        /some game assets couldn't be downloaded/i
      );

      // A late onReady firing after the timeout must never override the error state
      act(() => {
        lateOnReady?.();
      });
      expect(screen.getByRole("alert")).toBeInTheDocument();
      expect(
        screen.queryByRole("group", { name: /movement controls/i })
      ).not.toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });
});
