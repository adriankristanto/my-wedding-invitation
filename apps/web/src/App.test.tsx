import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "./App";
import * as apiClient from "./api/client";

const mockReducedMotion = (prefersReduced: boolean) => {
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({
      matches: prefersReduced && query === "(prefers-reduced-motion: reduce)",
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(() => false)
    }))
  );
};

describe("App", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders missing-token fallback on root with no accessibility violations", async () => {
    const { container } = render(
      <MemoryRouter initialEntries={["/"]}>
        <App />
      </MemoryRouter>
    );

    expect(
      screen.getByRole("heading", { name: "Personal Invitation Required" })
    ).toBeInTheDocument();
    await expect(container).toHaveNoAccessibilityViolations();
  });

  it("loads and renders the personalized hero screen with no accessibility violations", async () => {
    vi.spyOn(apiClient, "getInvite").mockResolvedValue({
      name: "Alice & Bob",
      seatLimit: 2,
      rsvp: null,
      wish: null,
      character: null
    });

    const { container } = render(
      <MemoryRouter initialEntries={["/i/valid-token"]}>
        <App />
      </MemoryRouter>
    );

    expect(
      await screen.findByRole("heading", { name: "Alice & Bob" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /play our story/i })
    ).toHaveAttribute("href", "/i/valid-token/play");
    expect(screen.getByRole("link", { name: /rsvp/i })).toHaveAttribute(
      "href",
      "/i/valid-token/details"
    );
    await expect(container).toHaveNoAccessibilityViolations();
  });

  it("holds the intro splash for 1.5s and reveals the hero when reduced motion is off", async () => {
    mockReducedMotion(false);

    vi.useFakeTimers();
    try {
      vi.spyOn(apiClient, "getInvite").mockResolvedValue({
        name: "Alice & Bob",
        seatLimit: 2,
        rsvp: null,
        wish: null,
        character: null
      });

      render(
        <MemoryRouter initialEntries={["/i/valid-token"]}>
          <App />
        </MemoryRouter>
      );

      // Flush resolved getInvite promise; splash should still hold for 1.5s
      await act(async () => {
        await Promise.resolve();
      });

      expect(screen.getByRole("status")).toBeInTheDocument();
      expect(
        screen.queryByRole("heading", { name: "Alice & Bob" })
      ).not.toBeInTheDocument();

      // Advance past the 1.5s hold + 1.25s reveal transition
      await act(async () => {
        vi.advanceTimersByTime(1500);
      });
      await act(async () => {
        vi.advanceTimersByTime(1300);
      });

      expect(screen.queryByRole("status")).not.toBeInTheDocument();
      expect(
        screen.getByRole("heading", { name: "Alice & Bob" })
      ).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it("waits for the hero image to decode before starting the intro reveal", async () => {
    mockReducedMotion(false);

    let resolveDecode: (() => void) | undefined;
    vi.spyOn(HTMLImageElement.prototype, "decode").mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          resolveDecode = resolve;
        })
    );

    vi.useFakeTimers();
    try {
      vi.spyOn(apiClient, "getInvite").mockResolvedValue({
        name: "Alice & Bob",
        seatLimit: 2,
        rsvp: null,
        wish: null,
        character: null
      });

      render(
        <MemoryRouter initialEntries={["/i/valid-token"]}>
          <App />
        </MemoryRouter>
      );

      await act(async () => {
        await Promise.resolve();
      });

      // Even after the 1.5s hold timer finishes, splash stays in loading state until decode() settles
      await act(async () => {
        vi.advanceTimersByTime(1500);
      });
      expect(screen.getByRole("status")).toBeInTheDocument();
      expect(
        screen.queryByRole("heading", { name: "Alice & Bob" })
      ).not.toBeInTheDocument();

      // Resolving decode() triggers the reveal transition
      await act(async () => {
        resolveDecode?.();
        await Promise.resolve();
      });
      await act(async () => {
        vi.advanceTimersByTime(1300);
      });

      expect(screen.queryByRole("status")).not.toBeInTheDocument();
      expect(
        screen.getByRole("heading", { name: "Alice & Bob" })
      ).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it("skips the photo reveal immediately when hero image decoding times out", async () => {
    mockReducedMotion(false);

    vi.spyOn(HTMLImageElement.prototype, "decode").mockImplementation(
      () => new Promise<void>(() => {})
    );

    vi.useFakeTimers();
    try {
      vi.spyOn(apiClient, "getInvite").mockResolvedValue({
        name: "Alice & Bob",
        seatLimit: 2,
        rsvp: null,
        wish: null,
        character: null
      });

      render(
        <MemoryRouter initialEntries={["/i/valid-token"]}>
          <App />
        </MemoryRouter>
      );

      await act(async () => {
        await Promise.resolve();
      });

      await act(async () => {
        vi.advanceTimersByTime(1500);
      });
      expect(screen.getByRole("status")).toBeInTheDocument();

      // Reaching the 4s image timeout dismisses the splash immediately without waiting for the 1.25s reveal
      await act(async () => {
        vi.advanceTimersByTime(2500);
      });

      expect(screen.queryByRole("status")).not.toBeInTheDocument();
      expect(
        screen.getByRole("heading", { name: "Alice & Bob" })
      ).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it("skips the photo reveal when hero image decoding rejects", async () => {
    mockReducedMotion(false);

    vi.spyOn(HTMLImageElement.prototype, "decode").mockRejectedValue(
      new Error("Decode failed")
    );

    vi.useFakeTimers();
    try {
      vi.spyOn(apiClient, "getInvite").mockResolvedValue({
        name: "Alice & Bob",
        seatLimit: 2,
        rsvp: null,
        wish: null,
        character: null
      });

      render(
        <MemoryRouter initialEntries={["/i/valid-token"]}>
          <App />
        </MemoryRouter>
      );

      await act(async () => {
        await Promise.resolve();
      });

      expect(screen.queryByRole("status")).not.toBeInTheDocument();
      expect(
        screen.getByRole("heading", { name: "Alice & Bob" })
      ).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it("finishes the reveal immediately when the viewport resizes mid-animation", async () => {
    mockReducedMotion(false);

    vi.useFakeTimers();
    try {
      vi.spyOn(apiClient, "getInvite").mockResolvedValue({
        name: "Alice & Bob",
        seatLimit: 2,
        rsvp: null,
        wish: null,
        character: null
      });

      render(
        <MemoryRouter initialEntries={["/i/valid-token"]}>
          <App />
        </MemoryRouter>
      );

      await act(async () => {
        await Promise.resolve();
      });

      // Enter revealing mode after the 1.5s hold
      await act(async () => {
        vi.advanceTimersByTime(1500);
      });
      expect(
        screen.queryByRole("heading", { name: "Alice & Bob" })
      ).not.toBeInTheDocument();

      // Resizing mid-reveal finishes immediately without waiting for the 1.25s reveal timer
      await act(async () => {
        window.dispatchEvent(new Event("resize"));
      });

      expect(
        screen.getByRole("heading", { name: "Alice & Bob" })
      ).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it("renders post-RSVP home shortcuts when the guest has already confirmed", async () => {
    vi.spyOn(apiClient, "getInvite").mockResolvedValue({
      name: "Alice & Bob",
      seatLimit: 2,
      rsvp: {
        isAttending: true,
        dietaryRestrictions: null,
        updatedAt: "2026-12-15T00:00:00.000Z"
      },
      wish: null,
      character: null
    });

    const { container } = render(
      <MemoryRouter initialEntries={["/i/valid-token"]}>
        <App />
      </MemoryRouter>
    );

    expect(
      await screen.findByRole("heading", { name: "Alice & Bob" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /my rsvp & wishes/i })
    ).toHaveAttribute("href", "/i/valid-token/confirmed");
    expect(
      screen.getByRole("link", { name: /wedding details/i })
    ).toHaveAttribute("href", "/i/valid-token/details#venue");
    expect(screen.getByRole("link", { name: /gallery/i })).toHaveAttribute(
      "href",
      "/i/valid-token/details#gallery"
    );
    await expect(container).toHaveNoAccessibilityViolations();
  });

  it("supports keyboard navigation in the language menu and moves focus on route change", async () => {
    const user = userEvent.setup();
    vi.spyOn(apiClient, "getInvite").mockResolvedValue({
      name: "Alice & Bob",
      seatLimit: 2,
      rsvp: null,
      wish: null,
      character: null
    });

    render(
      <MemoryRouter initialEntries={["/i/valid-token"]}>
        <App />
      </MemoryRouter>
    );

    await screen.findByRole("heading", { name: "Alice & Bob" });

    // Open language menu with keyboard -> focuses current language, ArrowDown moves to next
    const langTrigger = screen.getByRole("button", {
      name: /change language/i
    });
    langTrigger.focus();
    await user.keyboard("{Enter}");
    expect(
      screen.getByRole("menuitemradio", { name: "English" })
    ).toHaveFocus();

    await user.keyboard("{ArrowDown}");
    expect(screen.getByRole("menuitemradio", { name: "中文" })).toHaveFocus();

    await user.keyboard("{Enter}");
    expect(langTrigger).toHaveFocus();
    expect(langTrigger).toHaveTextContent("ZH");

    // Activating RSVP moves focus to <main> on the destination view
    const rsvpLink = screen.getByRole("link", { name: /rsvp/i });
    rsvpLink.focus();
    await user.keyboard("{Enter}");
    expect(
      await screen.findByRole("heading", {
        name: "The Wedding of Adrian & Josephine"
      })
    ).toBeInTheDocument();
    expect(screen.getByRole("main")).toHaveFocus();
  });

  it("submits RSVP on the wedding details page with no accessibility violations", async () => {
    const user = userEvent.setup();
    vi.spyOn(apiClient, "getInvite").mockResolvedValue({
      name: "Alice & Bob",
      seatLimit: 2,
      rsvp: null,
      wish: null,
      character: null
    });
    const upsertRsvpSpy = vi.spyOn(apiClient, "upsertRsvp").mockResolvedValue({
      isAttending: true,
      dietaryRestrictions: "No shellfish",
      updatedAt: "2026-12-15T00:00:00.000Z"
    });
    vi.spyOn(apiClient, "getWishes").mockResolvedValue({
      wishes: [],
      total: 0,
      limit: 3,
      offset: 0
    });

    const { container } = render(
      <MemoryRouter initialEntries={["/i/valid-token/details"]}>
        <App />
      </MemoryRouter>
    );

    expect(
      await screen.findByRole("heading", {
        name: "The Wedding of Adrian & Josephine"
      })
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "YES!" }));
    expect(screen.getByText("2 pax")).toBeInTheDocument();

    await user.type(
      screen.getByLabelText(/allergies \/ dietary/i),
      "No shellfish"
    );

    await expect(container).toHaveNoAccessibilityViolations();

    await user.click(screen.getByRole("button", { name: /submit your rsvp/i }));

    expect(upsertRsvpSpy).toHaveBeenCalledWith("valid-token", {
      isAttending: true,
      dietaryRestrictions: "No shellfish"
    });
    expect(
      await screen.findByRole("heading", {
        name: "Thank You for Confirming Your RSVP"
      })
    ).toBeInTheDocument();
  });

  it("renders RSVP confirmed page, submits a wish, and paginates wishes with no accessibility violations", async () => {
    const user = userEvent.setup();
    vi.spyOn(apiClient, "getInvite").mockResolvedValue({
      name: "Alice & Bob",
      seatLimit: 2,
      rsvp: {
        isAttending: true,
        dietaryRestrictions: "No peanuts",
        updatedAt: "2026-12-15T00:00:00.000Z"
      },
      wish: null,
      character: null
    });
    const getWishesSpy = vi.spyOn(apiClient, "getWishes").mockResolvedValue({
      wishes: [
        {
          name: "Charlie",
          message: "Congrats!",
          updatedAt: "2026-12-14T07:00:00.000Z"
        }
      ],
      total: 4,
      limit: 3,
      offset: 0
    });
    const upsertWishSpy = vi.spyOn(apiClient, "upsertWish").mockResolvedValue({
      message: "Wishing you both a lifetime of joy!",
      updatedAt: "2026-12-15T08:00:00.000Z"
    });

    const { container } = render(
      <MemoryRouter initialEntries={["/i/valid-token/confirmed"]}>
        <App />
      </MemoryRouter>
    );

    expect(
      await screen.findByRole("heading", {
        name: "Thank You for Confirming Your RSVP"
      })
    ).toBeInTheDocument();
    expect(screen.getByText("Yes to come")).toBeInTheDocument();
    expect(await screen.findByText("Charlie")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /create my avatar/i })
    ).toHaveAttribute("href", "/i/valid-token/avatar");

    await expect(container).toHaveNoAccessibilityViolations();

    await user.type(
      screen.getByLabelText(/your wedding wish/i),
      "Wishing you both a lifetime of joy!"
    );
    await user.click(screen.getByRole("button", { name: /submit message/i }));

    expect(upsertWishSpy).toHaveBeenCalledWith("valid-token", {
      message: "Wishing you both a lifetime of joy!"
    });
    expect(
      await screen.findByText("Thank you! Your wedding wish has been saved.")
    ).toBeInTheDocument();

    const nextPageButton = screen.getByRole("button", { name: /next page/i });
    await user.click(nextPageButton);
    expect(getWishesSpy).toHaveBeenLastCalledWith("valid-token", 3, 3);
    expect(nextPageButton).toHaveFocus();
  });

  it("customizes and saves an avatar across tabs with no accessibility violations", async () => {
    const user = userEvent.setup();
    vi.spyOn(apiClient, "getInvite").mockResolvedValue({
      name: "Alice & Bob",
      seatLimit: 2,
      rsvp: {
        isAttending: true,
        dietaryRestrictions: null,
        updatedAt: "2026-12-15T00:00:00.000Z"
      },
      wish: null,
      character: null
    });
    vi.spyOn(apiClient, "getWishes").mockResolvedValue({
      wishes: [],
      total: 0,
      limit: 3,
      offset: 0
    });
    const upsertCharacterSpy = vi
      .spyOn(apiClient, "upsertCharacter")
      .mockImplementation(async (_token, payload) => payload);

    const { container } = render(
      <MemoryRouter initialEntries={["/i/valid-token/avatar"]}>
        <App />
      </MemoryRouter>
    );

    expect(
      await screen.findByRole("heading", { name: "Create Your Avatar" })
    ).toBeInTheDocument();
    await expect(container).toHaveNoAccessibilityViolations();

    // Tab 1: Skin & Hair
    await user.click(screen.getByRole("button", { name: "Medium brown" }));
    await user.click(screen.getByRole("button", { name: "Curly afro" }));
    await user.click(screen.getByRole("button", { name: "Next" }));

    // Tab 2: Outfit
    await user.click(screen.getByRole("button", { name: "Trousers" }));
    await user.click(
      within(screen.getByRole("group", { name: /bottom colors/i })).getByRole(
        "button",
        { name: "Ocean teal" }
      )
    );
    await user.click(screen.getByRole("button", { name: "Next" }));

    // Tab 3: Accessories (multi-select: default scarf + glasses + mustache)
    await user.click(screen.getByRole("button", { name: "Glasses" }));
    await user.click(screen.getByRole("button", { name: "Mustache" }));
    await user.click(screen.getByRole("button", { name: /create my avatar/i }));

    expect(upsertCharacterSpy).toHaveBeenCalledWith("valid-token", {
      customisations: {
        skinTone: "brown",
        hairStyle: "curly",
        hairColor: "charcoal",
        topColor: "gold",
        bottomType: "trousers",
        bottomColor: "teal",
        shoeColor: "teal",
        accessories: "sc,gl,ms"
      }
    });

    expect(
      await screen.findByRole("heading", {
        name: "Thank You for Confirming Your RSVP"
      })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /edit my avatar/i })
    ).toHaveAttribute("href", "/i/valid-token/avatar");
  });
});
