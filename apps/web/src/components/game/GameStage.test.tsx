import { act, render, screen } from "@testing-library/react";
import { MemoryRouter, Outlet, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CharactersResponse } from "@my-wedding-invitation/shared";
import * as apiClient from "../../api/client";
import * as mountGameModule from "../../game/mountGame";
import type { GameInstance, StoryPov } from "../../game/types";
import type { InviteOutletContext } from "../../hooks/useInviteContext";
import { useAudioStore } from "../../stores/useAudioStore";
import GameStage from "./GameStage";

const makeInviteContext = (): InviteOutletContext => ({
  guest: {
    name: "Alice & Bob",
    seatLimit: 2,
    rsvp: null,
    wish: null,
    character: null
  },
  token: "valid-token",
  isIntroActive: false,
  updateGuest: vi.fn(),
  rsvpSubmission: { status: "idle" },
  submitRsvp: vi.fn().mockResolvedValue(true),
  clearRsvpError: vi.fn(),
  wishSubmission: { status: "idle" },
  submitWish: vi.fn().mockResolvedValue(true),
  clearWishError: vi.fn(),
  characterSubmission: { status: "idle" },
  submitCharacter: vi.fn().mockResolvedValue(true),
  clearCharacterError: vi.fn()
});

const renderGameStage = (pov: StoryPov = "josephine") => {
  const context = makeInviteContext();
  return render(
    <MemoryRouter initialEntries={["/"]}>
      <Routes>
        <Route element={<Outlet context={context} />}>
          <Route
            path="/"
            element={
              <GameStage
                pov={pov}
                homeTo="/i/valid-token"
                onSwitchPov={vi.fn()}
              />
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
    useAudioStore.getState().reset();
    vi.restoreAllMocks();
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
      await screen.findByRole("heading", { name: /josephine’s pov ready/i })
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
      await screen.findByRole("heading", { name: /adrian’s pov ready/i })
    ).toBeInTheDocument();
    expect(
      screen.getByText(/0 guest companion\(s\) loaded/i)
    ).toBeInTheDocument();
    expect(mountSpy).toHaveBeenCalledTimes(1);
    expect(mountSpy).toHaveBeenCalledWith(
      expect.any(HTMLElement),
      expect.objectContaining({
        pov: "adrian",
        guestName: "Alice & Bob",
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
                element={
                  <GameStage
                    pov="adrian"
                    homeTo="/i/valid-token"
                    onSwitchPov={vi.fn()}
                  />
                }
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
      screen.getByRole("heading", { name: /adrian’s pov ready/i })
    ).toBeInTheDocument();
    expect(externalButton).toHaveFocus();
  });
});
