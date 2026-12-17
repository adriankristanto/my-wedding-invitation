import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Outlet, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CharactersResponse } from "@my-wedding-invitation/shared";
import * as apiClient from "../../api/client";
import * as mountGameModule from "../../game/mountGame";
import type { GameCallbacks, GameInstance, StoryPov } from "../../game/types";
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

const renderGameStage = (
  pov: StoryPov = "josephine",
  onReload?: () => void
) => {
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
                onReload={onReload}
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
      await screen.findByRole("heading", { name: /adrian’s pov — chapter 1/i })
    ).toBeInTheDocument();
    expect(externalButton).toHaveFocus();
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
        kind: "collectible",
        label: "Camera"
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
      "/i/valid-token/details#rsvp"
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
