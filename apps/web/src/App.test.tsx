import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Link, MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useAudioStore } from "./stores/useAudioStore";
import App from "./App";
import * as apiClient from "./api/client";
import * as game from "./game/mountGame";
import { blocksGameKeyboard } from "./game/keyboard";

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
    localStorage.removeItem("wedding.language");
    useAudioStore.getState().reset();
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
      defaultLanguage: "en",
      rsvp: null,
      wish: null,
      character: null
    });

    const { container } = render(
      <MemoryRouter initialEntries={["/i/valid-token"]}>
        <App />
      </MemoryRouter>
    );

    await userEvent.click(
      await screen.findByRole("button", { name: /tap to open invitation/i })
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

  it("applies a link hint for this visit, then honours a saved choice when reopening", async () => {
    const user = userEvent.setup();
    vi.spyOn(apiClient, "getInvite").mockResolvedValue({
      name: "Guest",
      seatLimit: 2,
      defaultLanguage: "en",
      rsvp: null,
      wish: null,
      character: null
    });
    const visit = () =>
      render(
        <MemoryRouter initialEntries={["/i/valid-token?lang=id"]}>
          <App />
        </MemoryRouter>
      );
    const first = visit();
    await user.click(
      await screen.findByRole("button", {
        name: "Ketuk untuk membuka undangan"
      })
    );
    await user.click(await screen.findByRole("link", { name: "RSVP" }));
    await screen.findByRole("heading", {
      name: "Pernikahan Adrian & Josephine"
    });
    expect(localStorage.getItem("wedding.language")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Ganti bahasa (ID)" }));
    await user.click(screen.getByRole("menuitemradio", { name: "繁體中文" }));
    first.unmount();
    visit();
    await screen.findByRole("button", { name: "輕觸開啟邀請函" });
    expect(apiClient.getInvite).toHaveBeenCalledTimes(2);
    expect(apiClient.getInvite).toHaveBeenLastCalledWith("valid-token");
  });

  it("uses each invitation's default on the cover and ignores unsupported hints", async () => {
    const user = userEvent.setup();
    vi.spyOn(apiClient, "getInvite").mockImplementation(async (token) => ({
      name: "Guest",
      seatLimit: 2,
      defaultLanguage: token === "first" ? "id" : "zh-Hant",
      rsvp: null,
      wish: null,
      character: null
    }));
    render(
      <MemoryRouter initialEntries={["/i/first?lang=unknown"]}>
        <Link to="/i/second">Next</Link>
        <App />
      </MemoryRouter>
    );
    await screen.findByRole("button", { name: "Ketuk untuk membuka undangan" });
    expect(
      screen.getByRole("link", { name: "RSVP", hidden: true })
    ).toHaveAttribute("href", "/i/first/details");
    await user.click(screen.getByRole("link", { name: "Next" }));
    await screen.findByRole("button", { name: "輕觸開啟邀請函" });
    expect(localStorage.getItem("wedding.language")).toBeNull();
  });

  it("shows the requested language even if the invitation fails to load", async () => {
    vi.spyOn(apiClient, "getInvite").mockRejectedValue(new Error("offline"));
    render(
      <MemoryRouter initialEntries={["/i/missing?lang=id"]}>
        <App />
      </MemoryRouter>
    );
    await screen.findByRole("button", { name: "Ganti bahasa (ID)" });
    expect(document.documentElement.lang).toBe("id");
  });

  it("lets guests choose silence before opening and unmute from the navigation bar", async () => {
    const user = userEvent.setup();
    vi.spyOn(apiClient, "getInvite").mockResolvedValue({
      name: "Alice & Bob",
      seatLimit: 2,
      defaultLanguage: "en",
      rsvp: null,
      wish: null,
      character: null
    });
    render(
      <MemoryRouter initialEntries={["/i/valid-token"]}>
        <App />
      </MemoryRouter>
    );

    const open = await screen.findByRole("button", {
      name: /tap to open invitation/i
    });
    const sound = screen.getByRole("button", { name: "Mute audio" });
    expect(screen.getByRole("status")).toHaveTextContent("Opens with music");
    await user.click(sound);
    expect(sound).toHaveAccessibleName("Unmute audio");
    expect(screen.getByRole("status")).toHaveTextContent("Opens muted");
    await user.click(sound);
    expect(sound).toHaveAccessibleName("Mute audio");
    expect(screen.getByRole("status")).toHaveTextContent("Opens with music");
    await user.click(sound);
    await user.click(open);
    await user.click(
      await screen.findByRole("button", { name: "Unmute audio" })
    );
    expect(
      screen.getByRole("button", { name: "Mute audio" })
    ).toBeInTheDocument();
  });

  it("changes the cover language and audio preference without starting playback or opening the invitation", async () => {
    const user = userEvent.setup();
    const context = vi.fn();
    vi.stubGlobal("AudioContext", context);
    vi.spyOn(apiClient, "getInvite").mockResolvedValue({
      name: "Alice & Bob",
      seatLimit: 2,
      defaultLanguage: "en",
      rsvp: null,
      wish: null,
      character: null
    });
    render(
      <MemoryRouter initialEntries={["/i/valid-token"]}>
        <App />
      </MemoryRouter>
    );
    await user.click(
      await screen.findByRole("button", { name: /change language/i })
    );
    await user.click(screen.getByRole("menuitemradio", { name: "繁體中文" }));
    expect(screen.getByRole("status")).toHaveTextContent("開啟時播放音樂");
    await user.click(screen.getByRole("button", { name: "關閉聲音" }));
    expect(screen.getByRole("status")).toHaveTextContent("開啟時靜音");
    await user.click(screen.getByRole("button", { name: "開啟聲音" }));
    expect(context).not.toHaveBeenCalled();
    expect(screen.queryByRole("banner")).toBeNull();
    expect(
      screen.getByRole("button", { name: "輕觸開啟邀請函" })
    ).toBeInTheDocument();
    expect(apiClient.getInvite).toHaveBeenCalledTimes(1);
  });

  it("offers language selection without audio or a home link on an invalid invitation", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/invalid"]}>
        <App />
      </MemoryRouter>
    );
    const header = within(screen.getByRole("banner"));
    expect(header.queryByRole("link")).toBeNull();
    expect(header.getAllByRole("button")).toHaveLength(1);
    await user.click(header.getByRole("button", { name: /change language/i }));
    await user.click(
      header.getByRole("menuitemradio", { name: "Bahasa Indonesia" })
    );
    expect(screen.getByRole("heading")).toHaveTextContent(
      "Undangan Tidak Ditemukan"
    );
  });

  it("waits for activation even after the hero is ready", async () => {
    mockReducedMotion(false);

    vi.useFakeTimers();
    try {
      vi.spyOn(apiClient, "getInvite").mockResolvedValue({
        name: "Alice & Bob",
        seatLimit: 2,
        defaultLanguage: "en",
        rsvp: null,
        wish: null,
        character: null
      });

      render(
        <MemoryRouter initialEntries={["/i/valid-token"]}>
          <App />
        </MemoryRouter>
      );

      // A ready photo alone must never start the reveal.
      await act(async () => {
        await Promise.resolve();
      });

      await act(async () => {
        vi.advanceTimersByTime(5000);
      });
      expect(
        screen.queryByRole("heading", { name: "Alice & Bob" })
      ).not.toBeInTheDocument();

      fireEvent.click(
        screen.getByRole("button", { name: /tap to open invitation/i })
      );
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
        defaultLanguage: "en",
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

      // Opening while the image is decoding still waits for it.
      fireEvent.click(
        screen.getByRole("button", { name: /tap to open invitation/i })
      );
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
        defaultLanguage: "en",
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

      fireEvent.click(
        screen.getByRole("button", { name: /tap to open invitation/i })
      );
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
        defaultLanguage: "en",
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

      fireEvent.click(
        screen.getByRole("button", { name: /tap to open invitation/i })
      );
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
        defaultLanguage: "en",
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

      fireEvent.click(
        screen.getByRole("button", { name: /tap to open invitation/i })
      );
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
      defaultLanguage: "en",
      rsvp: {
        isAttending: true,
        attendanceCount: 1,
        revision: 1,
        attendanceInferred: false,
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

    await userEvent.click(
      await screen.findByRole("button", { name: /tap to open invitation/i })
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
      defaultLanguage: "en",
      rsvp: null,
      wish: null,
      character: null
    });

    render(
      <MemoryRouter initialEntries={["/i/valid-token"]}>
        <App />
      </MemoryRouter>
    );

    const open = await screen.findByRole("button", {
      name: /tap to open invitation/i
    });
    await waitFor(() => expect(open).toHaveFocus());
    await user.keyboard("{Enter}");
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

    expect(blocksGameKeyboard(document.activeElement)).toBe(true);
    await user.keyboard("{ArrowDown}");
    expect(
      screen.getByRole("menuitemradio", { name: "Bahasa Indonesia" })
    ).toHaveFocus();

    await user.keyboard("{Enter}");
    expect(langTrigger).toHaveFocus();
    expect(blocksGameKeyboard(document.activeElement)).toBe(false);
    expect(langTrigger).toHaveTextContent("ID");
    expect(document.documentElement.lang).toBe("id");
    expect(document.title).toBe("Undangan Pernikahan Adrian & Josephine");
    expect(
      screen.getByRole("link", { name: /jelajahi kisah kami/i })
    ).toBeInTheDocument();

    // Activating RSVP moves focus to <main> on the destination view
    const rsvpLink = screen.getByRole("link", { name: /rsvp/i });
    rsvpLink.focus();
    await user.keyboard("{Enter}");
    expect(
      await screen.findByRole("heading", {
        name: "Pernikahan Adrian & Josephine"
      })
    ).toBeInTheDocument();
    expect(screen.getByRole("main")).toHaveFocus();

    await user.click(screen.getByRole("button", { name: /ganti bahasa/i }));
    await user.click(screen.getByRole("menuitemradio", { name: "繁體中文" }));
    expect(document.documentElement.lang).toBe("zh-Hant");
    expect(
      screen.getByRole("heading", { name: "Adrian & Josephine 的婚禮" })
    ).toBeInTheDocument();
    expect(
      screen.getByText(/2027\s*年\s*1\s*月\s*16\s*日/)
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /切換語言/ })).toHaveTextContent(
      "ZH"
    );
    expect(apiClient.getInvite).toHaveBeenCalledTimes(1);
  });

  it("submits RSVP on the wedding details page with no accessibility violations", async () => {
    const user = userEvent.setup();
    vi.spyOn(apiClient, "getInvite").mockResolvedValue({
      name: "Alice & Bob",
      seatLimit: 2,
      defaultLanguage: "en",
      rsvp: null,
      wish: null,
      character: null
    });
    const upsertRsvpSpy = vi.spyOn(apiClient, "upsertRsvp").mockResolvedValue({
      isAttending: true,
      attendanceCount: 1,
      revision: 1,
      attendanceInferred: false,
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
      <MemoryRouter initialEntries={["/i/valid-token/details?lang=en"]}>
        <App />
      </MemoryRouter>
    );

    expect(
      await screen.findByRole("heading", {
        name: "The Wedding of Adrian & Josephine"
      })
    ).toBeInTheDocument();

    const scroll = vi.mocked(window.scrollTo);
    scroll.mockClear();
    await user.click(screen.getByRole("button", { name: "YES!" }));
    expect(scroll).toHaveBeenCalledOnce();
    expect(upsertRsvpSpy).not.toHaveBeenCalled();
    expect(screen.getByText("Please submit your RSVP below.")).toBeVisible();
    const count = screen.getByRole("combobox", {
      name: "Number of guests attending"
    });
    expect(count).toHaveValue("");
    expect(screen.getAllByRole("option")).toHaveLength(3);
    await user.click(screen.getByRole("button", { name: /submit your rsvp/i }));
    expect(upsertRsvpSpy).not.toHaveBeenCalled();
    expect(count).toHaveFocus();
    expect(count).toHaveAttribute("aria-invalid", "true");
    expect(
      screen.getByText("Please select the number of guests attending.")
    ).toBeVisible();
    await user.selectOptions(count, "1");
    expect(count).toHaveAttribute("aria-invalid", "false");

    const dietary = screen.getByLabelText(
      /food allergies or dietary restrictions/i
    );
    const submit = screen.getByRole("button", { name: /submit your rsvp/i });
    const fullNote = "👨‍👩‍👧‍👦".repeat(500);
    fireEvent.change(dietary, { target: { value: fullNote } });
    expect(screen.getByText("500/500")).toBeInTheDocument();
    expect(submit).toBeEnabled();
    fireEvent.change(dietary, { target: { value: fullNote + "字" } });
    expect(dietary).toHaveValue(fullNote + "字");
    expect(dietary).toHaveAttribute("aria-invalid", "true");
    expect(dietary).toHaveAccessibleDescription(
      "501/500 Limit: 500 characters."
    );
    expect(submit).toBeDisabled();
    fireEvent.change(dietary, { target: { value: "" } });
    await user.type(dietary, "No shellfish");
    expect(scroll).toHaveBeenCalledOnce();
    expect(upsertRsvpSpy).not.toHaveBeenCalled();

    await expect(container).toHaveNoAccessibilityViolations();

    await user.click(screen.getByRole("button", { name: /submit your rsvp/i }));

    expect(await screen.findByText("Your RSVP was saved.")).toHaveAttribute(
      "role",
      "status"
    );
    expect(upsertRsvpSpy).toHaveBeenCalledWith("valid-token", {
      expectedRevision: 0,
      isAttending: true,
      attendanceCount: 1,
      dietaryRestrictions: "No shellfish"
    });
    expect(
      await screen.findByRole("heading", {
        name: "Thank You for Confirming Your RSVP"
      })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /change your rsvp here/i })
    ).toHaveAttribute("href", "/i/valid-token/details?lang=en#rsvp");
  });

  it("distinguishes failed RSVP changes from the saved response through dismissal and navigation", async () => {
    const user = userEvent.setup();
    const saved = {
      isAttending: true,
      attendanceCount: 1,
      revision: 1,
      attendanceInferred: false,
      dietaryRestrictions: null,
      updatedAt: "2026-12-15T00:00:00Z"
    };
    vi.spyOn(apiClient, "getInvite").mockResolvedValue({
      name: "Alice",
      seatLimit: 1,
      defaultLanguage: "en",
      rsvp: saved,
      wish: null,
      character: null
    });
    vi.spyOn(apiClient, "getWishes").mockResolvedValue({
      wishes: [],
      total: 0,
      limit: 3,
      offset: 0
    });
    const save = vi
      .spyOn(apiClient, "upsertRsvp")
      .mockRejectedValueOnce(new Error("Offline"))
      .mockResolvedValue({ ...saved, isAttending: false, attendanceCount: 0 });
    render(
      <MemoryRouter initialEntries={["/i/guest/details"]}>
        <App />
      </MemoryRouter>
    );

    const dietary = await screen.findByRole("textbox");
    await user.type(dietary, "No nuts");
    expect(
      screen.getByRole("heading", { name: "Unsaved Changes" })
    ).toBeVisible();
    await user.clear(dietary);
    expect(
      screen.getByRole("heading", { name: "Your RSVP Is Confirmed" })
    ).toBeVisible();

    const update = () =>
      user.click(screen.getByRole("button", { name: /update your rsvp/i }));
    await user.click(screen.getByRole("button", { name: "No" }));
    await update();
    await user.click(
      await screen.findByRole("button", { name: "Dismiss notification" })
    );
    expect(screen.getByText("Last saved RSVP: Attending")).toBeVisible();
    await user.click(screen.getByRole("link", { name: /view wishes/i }));
    await user.click(
      await screen.findByRole("link", { name: /review & retry rsvp/i })
    );
    expect(
      await screen.findByRole("heading", { name: "Unsaved Changes" })
    ).toBeVisible();
    expect(screen.getByRole("button", { name: "No" })).toHaveAttribute(
      "aria-pressed",
      "true"
    );
    expect(screen.getByText("Last saved RSVP: Attending")).toBeVisible();
    await update();
    expect(await screen.findByText("Unable to attend")).toBeVisible();
    expect(save).toHaveBeenCalledTimes(2);
    await user.click(
      screen.getByRole("link", { name: /change your rsvp here/i })
    );
    expect(
      await screen.findByRole("heading", { name: "Your RSVP Is Confirmed" })
    ).toBeVisible();
    expect(screen.queryByText("Unsaved Changes")).toBeNull();
  });

  it("keeps failed wishes through dismissal, translates feedback and retries the edited message", async () => {
    const user = userEvent.setup();
    vi.spyOn(apiClient, "getInvite").mockResolvedValue({
      name: "Alice",
      seatLimit: 1,
      defaultLanguage: "en",
      rsvp: null,
      wish: null,
      character: null
    });
    const feed = vi.spyOn(apiClient, "getWishes").mockResolvedValue({
      wishes: [],
      total: 0,
      limit: 3,
      offset: 0
    });
    const save = vi
      .spyOn(apiClient, "upsertWish")
      .mockRejectedValueOnce(new Error("Offline"))
      .mockRejectedValueOnce(new Error("Offline"))
      .mockResolvedValue({
        message: "Selamat!",
        updatedAt: "2026-12-15T00:00:00Z"
      });
    const { container } = render(
      <MemoryRouter initialEntries={["/i/guest/confirmed"]}>
        <App />
      </MemoryRouter>
    );
    const field = await screen.findByRole("textbox");
    const submit = screen.getByRole("button", { name: /submit message/i });
    await user.type(field, "Congratulations");
    await user.click(submit);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "We couldn't save your wish."
    );
    await expect(container).toHaveNoAccessibilityViolations();
    await user.click(
      screen.getByRole("button", { name: "Dismiss notification" })
    );
    expect(screen.queryByRole("alert")).toBeNull();
    expect(field).toHaveValue("Congratulations");
    await user.clear(field);
    await user.type(field, "Selamat!");
    await user.click(submit);
    await user.click(screen.getByRole("button", { name: /change language/i }));
    await user.click(
      screen.getByRole("menuitemradio", { name: "Bahasa Indonesia" })
    );
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Ucapan belum tersimpan."
    );
    vi.useFakeTimers();
    try {
      act(() => {
        vi.advanceTimersByTime(8000);
      });
      expect(screen.getByRole("alert")).toBeVisible();
      await act(async () => {
        fireEvent.click(screen.getByRole("button", { name: "Coba lagi" }));
      });
      expect(save).toHaveBeenCalledTimes(3);
      expect(save).toHaveBeenLastCalledWith("guest", { message: "Selamat!" });
      expect(screen.queryByRole("alert")).toBeNull();
      expect(
        screen.getByText("Terima kasih! Ucapan Anda tersimpan.")
      ).toBeVisible();
      expect(feed).toHaveBeenCalledTimes(2);
      act(() => {
        vi.advanceTimersByTime(4000);
      });
      expect(
        screen.queryByText("Terima kasih! Ucapan Anda tersimpan.")
      ).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it("keeps unfinished wishes and avatar choices when reviewing a failed RSVP", async () => {
    const user = userEvent.setup();
    vi.spyOn(apiClient, "getInvite").mockResolvedValue({
      name: "Alice",
      seatLimit: 1,
      defaultLanguage: "en",
      rsvp: {
        isAttending: true,
        attendanceCount: 1,
        revision: 1,
        attendanceInferred: false,
        dietaryRestrictions: null,
        updatedAt: "2026-12-15T00:00:00Z"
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
    vi.spyOn(apiClient, "upsertRsvp").mockRejectedValue(new Error("Offline"));
    render(
      <MemoryRouter initialEntries={["/i/guest/details"]}>
        <App />
      </MemoryRouter>
    );
    await user.type(await screen.findByRole("textbox"), "No nuts");
    await user.click(screen.getByRole("button", { name: /update your rsvp/i }));
    await user.click(screen.getByRole("link", { name: /view wishes/i }));
    await user.type(await screen.findByRole("textbox"), "An unfinished wish");
    const review = () =>
      user.click(screen.getByRole("link", { name: "Review" }));
    await review();
    expect(await screen.findByRole("textbox")).toHaveValue("No nuts");
    await user.click(screen.getByRole("link", { name: /view wishes/i }));
    expect(await screen.findByRole("textbox")).toHaveValue(
      "An unfinished wish"
    );

    const openAvatar = () =>
      user.click(screen.getByRole("link", { name: /create my avatar/i }));
    await openAvatar();
    await user.click(await screen.findByRole("button", { name: "Curly afro" }));
    await review();
    const dietary = await screen.findByRole("textbox");
    await user.type(dietary, " or dairy");
    expect(screen.queryByRole("alert")).toBeNull();
    await user.click(screen.getByRole("link", { name: /view wishes/i }));
    await openAvatar();
    expect(
      await screen.findByRole("button", { name: "Curly afro" })
    ).toHaveAttribute("aria-pressed", "true");
    await user.click(
      screen.getByRole("link", { name: /close avatar customizer/i })
    );
    await user.click(
      await screen.findByRole("link", { name: /change your rsvp/i })
    );
    expect(await screen.findByRole("textbox")).toHaveValue("No nuts or dairy");
  });

  it("shows a new success before an earlier error and clears stale success on edit", async () => {
    const user = userEvent.setup();
    vi.spyOn(apiClient, "getInvite").mockResolvedValue({
      name: "Alice",
      seatLimit: 1,
      defaultLanguage: "en",
      rsvp: null,
      wish: null,
      character: null
    });
    vi.spyOn(apiClient, "getWishes").mockResolvedValue({
      wishes: [],
      total: 0,
      limit: 3,
      offset: 0
    });
    vi.spyOn(apiClient, "upsertCharacter").mockRejectedValue(
      new Error("Offline")
    );
    vi.spyOn(apiClient, "upsertWish").mockImplementation(
      async (_, payload) => ({ ...payload, updatedAt: "2026-12-15T00:00:00Z" })
    );
    render(
      <MemoryRouter initialEntries={["/i/guest/avatar"]}>
        <App />
      </MemoryRouter>
    );
    await user.click(await screen.findByRole("tab", { name: "Accessories" }));
    await user.click(screen.getByRole("button", { name: /create my avatar/i }));
    await user.click(
      screen.getByRole("link", { name: /close avatar customizer/i })
    );
    const field = await screen.findByRole("textbox");
    const error = "We couldn't save your avatar.";
    const success = "Thank you! Your wish was saved.";
    await user.type(field, "Best wishes");
    expect(screen.getByRole("alert")).toHaveTextContent(error);
    vi.useFakeTimers();
    try {
      await act(async () => {
        fireEvent.click(
          screen.getByRole("button", { name: /submit message/i })
        );
      });
      act(() => {
        vi.advanceTimersByTime(3999);
      });
      expect(screen.getByText(success)).toBeVisible();
      expect(screen.queryByText(error)).toBeNull();
      act(() => {
        vi.advanceTimersByTime(1);
      });
      expect(screen.getByRole("alert")).toHaveTextContent(error);
    } finally {
      vi.useRealTimers();
    }

    await user.type(field, "!");
    await user.click(screen.getByRole("button", { name: /update message/i }));
    expect(await screen.findByText(success)).toBeVisible();
    await user.type(field, " More");
    expect(screen.queryByText(success)).toBeNull();
    expect(screen.getByRole("alert")).toHaveTextContent(error);
  });

  it("refreshes a corrected RSVP and keeps the guest's unsaved dietary edit for review", async () => {
    const user = userEvent.setup();
    const previous = {
      isAttending: true,
      attendanceCount: 4,
      attendanceInferred: false,
      revision: 1,
      dietaryRestrictions: null,
      updatedAt: "2026-12-15T00:00:00Z"
    };
    const invitation = {
      name: "Family",
      defaultLanguage: "en" as const,
      seatLimit: 4,
      rsvp: previous,
      wish: null,
      character: null
    };
    const corrected = { ...previous, attendanceCount: 2, revision: 2 };
    vi.spyOn(apiClient, "getInvite")
      .mockResolvedValueOnce(invitation)
      .mockResolvedValue({ ...invitation, rsvp: corrected });
    vi.spyOn(apiClient, "getWishes").mockResolvedValue({
      wishes: [],
      total: 0,
      limit: 3,
      offset: 0
    });
    const save = vi
      .spyOn(apiClient, "upsertRsvp")
      .mockRejectedValueOnce(new apiClient.ApiError("Conflict", 409))
      .mockResolvedValue({
        ...corrected,
        dietaryRestrictions: "No nuts",
        revision: 3
      });
    render(
      <MemoryRouter initialEntries={["/i/family/details"]}>
        <App />
      </MemoryRouter>
    );

    await user.type(await screen.findByRole("textbox"), "No nuts");
    const submit = screen.getByRole("button", { name: /update your rsvp/i });
    await user.click(submit);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /seat limit changed/i
    );
    expect(screen.queryByRole("button", { name: /try again/i })).toBeNull();
    expect(screen.getByRole("combobox")).toHaveValue("2");
    expect(screen.getByRole("textbox")).toHaveValue("No nuts");
    expect(save).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledWith("family", {
      isAttending: true,
      expectedRevision: 1,
      attendanceCount: 4,
      dietaryRestrictions: "No nuts"
    });

    await user.click(submit);
    expect(await screen.findByText("Guests attending: 2")).toBeVisible();
    expect(save).toHaveBeenLastCalledWith("family", {
      isAttending: true,
      expectedRevision: 2,
      attendanceCount: 2,
      dietaryRestrictions: "No nuts"
    });
  });

  it("uses the other guest's latest dietary notes if only the count was edited locally", async () => {
    const user = userEvent.setup();
    const saved = {
      isAttending: true,
      attendanceCount: 1,
      attendanceInferred: false,
      revision: 1,
      dietaryRestrictions: "Vegetarian",
      updatedAt: "2026-12-15T00:00:00Z"
    };
    const invitation = {
      name: "Family",
      defaultLanguage: "en" as const,
      seatLimit: 2,
      rsvp: saved,
      wish: null,
      character: null
    };
    vi.spyOn(apiClient, "getInvite")
      .mockResolvedValueOnce(invitation)
      .mockResolvedValue({
        ...invitation,
        rsvp: {
          ...saved,
          revision: 2,
          dietaryRestrictions: "Vegetarian, no nuts"
        }
      });
    const save = vi
      .spyOn(apiClient, "upsertRsvp")
      .mockRejectedValue(new apiClient.ApiError("Conflict", 409));
    render(
      <MemoryRouter initialEntries={["/i/family/details"]}>
        <App />
      </MemoryRouter>
    );
    await user.selectOptions(await screen.findByRole("combobox"), "2");
    await user.click(screen.getByRole("button", { name: /update your rsvp/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /seat limit changed/i
    );
    expect(screen.getByRole("textbox")).toHaveValue("Vegetarian, no nuts");
    expect(screen.getByRole("combobox")).toHaveValue("1");
    expect(save).toHaveBeenCalledTimes(1);
  });

  it("keeps a migrated one-seat RSVP confirmed until explicitly updated", async () => {
    const user = userEvent.setup();
    const saved = {
      isAttending: true,
      attendanceCount: 1,
      revision: 1,
      attendanceInferred: true,
      dietaryRestrictions: null,
      updatedAt: "2026-12-15T00:00:00Z"
    };
    vi.spyOn(apiClient, "getInvite").mockResolvedValue({
      name: "Alice",
      seatLimit: 1,
      defaultLanguage: "en",
      rsvp: saved,
      wish: null,
      character: null
    });
    const save = vi
      .spyOn(apiClient, "upsertRsvp")
      .mockRejectedValue(new Error("Offline"));
    render(
      <MemoryRouter initialEntries={["/i/guest/details"]}>
        <App />
      </MemoryRouter>
    );
    expect(
      await screen.findByRole("heading", { name: "Your RSVP Is Confirmed" })
    ).toBeVisible();
    expect(screen.getByText("1 guest")).toBeVisible();
    expect(screen.queryByRole("combobox")).toBeNull();
    await user.click(screen.getByRole("button", { name: /update your rsvp/i }));
    expect(save).toHaveBeenCalledWith("guest", {
      expectedRevision: 1,
      isAttending: true,
      attendanceCount: 1,
      dietaryRestrictions: null
    });
  });

  it("isolates notifications and drafts when a different invitation opens mid-save", async () => {
    const user = userEvent.setup();
    vi.spyOn(apiClient, "getInvite").mockResolvedValue({
      name: "Alice",
      seatLimit: 1,
      defaultLanguage: "en",
      rsvp: null,
      wish: null,
      character: null
    });
    let failSave!: (error: Error) => void;
    vi.spyOn(apiClient, "upsertRsvp").mockReturnValue(
      new Promise((_, reject) => {
        failSave = reject;
      })
    );
    render(
      <MemoryRouter initialEntries={["/i/first/details"]}>
        <Link to="/i/next/details">Next invitation</Link>
        <App />
      </MemoryRouter>
    );
    await user.click(await screen.findByRole("button", { name: "YES!" }));
    await user.type(screen.getByRole("textbox"), "No nuts");
    await user.click(screen.getByRole("button", { name: /submit your rsvp/i }));
    await user.click(screen.getByText("Next invitation"));
    await user.click(await screen.findByRole("button", { name: "YES!" }));
    await act(async () => failSave(new Error("Offline")));
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByRole("textbox")).toHaveValue("");
  });

  it("switches the language of errors without replacing guests' wishes or drafts", async () => {
    const user = userEvent.setup();
    vi.spyOn(apiClient, "getInvite").mockResolvedValue({
      name: "Alice & Bob",
      seatLimit: 2,
      defaultLanguage: "en",
      rsvp: {
        isAttending: true,
        attendanceCount: 1,
        revision: 1,
        attendanceInferred: false,
        dietaryRestrictions: "No peanuts",
        updatedAt: "2026-12-15T00:00:00.000Z"
      },
      wish: null,
      character: null
    });
    vi.spyOn(apiClient, "getWishes").mockResolvedValue({
      wishes: [
        {
          name: "Charlie",
          message: "Congratulations!",
          updatedAt: "2026-12-14T07:00:00.000Z"
        }
      ],
      total: 1,
      limit: 3,
      offset: 0
    });
    render(
      <MemoryRouter initialEntries={["/i/valid-token/confirmed"]}>
        <App />
      </MemoryRouter>
    );
    await user.click(
      await screen.findByRole("button", { name: /submit message/i })
    );
    const message = screen.getByRole("textbox");
    expect(message).toHaveAttribute("aria-invalid", "true");
    expect(message).toHaveAccessibleDescription(/please write a message/i);
    await user.click(screen.getByRole("button", { name: /change language/i }));
    await user.click(
      screen.getByRole("menuitemradio", { name: "Bahasa Indonesia" })
    );
    expect(message).toHaveAccessibleDescription(/silakan tulis ucapan/i);
    fireEvent.change(message, { target: { value: "💍❤️" } });
    expect(message).toHaveAttribute("aria-invalid", "false");
    expect(message).toHaveAccessibleDescription("2/1000");
    fireEvent.change(message, { target: { value: "字".repeat(1001) } });
    expect(message).toHaveAttribute("aria-invalid", "true");
    expect(message).toHaveAccessibleDescription(/1001\/1000.*persingkat/i);
    fireEvent.change(message, { target: { value: "" } });
    const draft = "Selamat, Adrian & Josephine!";
    await user.type(screen.getByRole("textbox"), draft);
    await user.click(screen.getByRole("button", { name: /ganti bahasa/i }));
    await user.click(screen.getByRole("menuitemradio", { name: "繁體中文" }));
    expect(
      screen.getByRole("textbox", { name: "您想對新人說的話" })
    ).toHaveValue(draft);
    expect(screen.getByText("Congratulations!")).toBeInTheDocument();
    expect(screen.getByText(/No peanuts/)).toBeInTheDocument();
  });

  it("renders RSVP confirmed page, submits a wish, and paginates wishes with no accessibility violations", async () => {
    const user = userEvent.setup();
    vi.spyOn(apiClient, "getInvite").mockResolvedValue({
      name: "Alice & Bob",
      seatLimit: 2,
      defaultLanguage: "en",
      rsvp: {
        isAttending: true,
        attendanceCount: 1,
        revision: 1,
        attendanceInferred: false,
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
    expect(screen.getByText("Attending")).toBeInTheDocument();
    expect(await screen.findByText("Charlie")).toBeInTheDocument();
    expect(
      screen.getByText(
        /Create your avatar to join our story.*any wish you’ve shared/
      )
    ).toBeVisible();
    expect(
      screen.getByRole("link", { name: /create my avatar/i })
    ).toHaveAttribute("href", "/i/valid-token/avatar");

    const credits = within(screen.getByRole("region", { name: "Credits" }));
    expect(credits.getByText("Built by")).toBeVisible();
    expect(
      credits.getByRole("img", { name: "Adrian Kristanto (AKAdrian)" })
    ).toBeVisible();
    expect(credits.getByText("Designed by")).toBeVisible();
    expect(credits.getByRole("img", { name: "Ferdinanfiv" })).toBeVisible();
    expect(credits.getByText("Made with love")).toBeVisible();
    expect(credits.queryByRole("link")).toBeNull();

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
      await screen.findByText("Thank you! Your wish was saved.")
    ).toBeInTheDocument();

    const nextPageButton = screen.getByRole("button", { name: /next page/i });
    await user.click(nextPageButton);
    expect(getWishesSpy).toHaveBeenLastCalledWith("valid-token", 3, 3);
    expect(nextPageButton).toHaveFocus();
  });

  it.each([4, 7])(
    "returns to the last valid page after moderation reduces %i wishes by one",
    async (total) => {
      const user = userEvent.setup();
      vi.spyOn(apiClient, "getInvite").mockResolvedValue({
        name: "Alice",
        seatLimit: 1,
        defaultLanguage: "en",
        rsvp: {
          isAttending: true,
          attendanceCount: 1,
          revision: 1,
          attendanceInferred: false,
          dietaryRestrictions: null,
          updatedAt: "2026-12-15T00:00:00.000Z"
        },
        wish: null,
        character: null
      });
      const wish = {
        name: "Charlie",
        message: "Original page",
        updatedAt: "2026-12-14T07:00:00.000Z"
      };
      const getWishes = vi.spyOn(apiClient, "getWishes").mockResolvedValue({
        wishes: [wish],
        total,
        limit: 3,
        offset: 0
      });
      render(
        <MemoryRouter initialEntries={["/i/valid-token/confirmed"]}>
          <App />
        </MemoryRouter>
      );
      await screen.findByText("Original page");
      const lastPage = Math.ceil(total / 3);
      getWishes
        .mockResolvedValueOnce({
          wishes: [],
          total: total - 1,
          limit: 3,
          offset: total - 1
        })
        .mockResolvedValue({
          wishes: [{ ...wish, message: "Remaining wishes" }],
          total: total - 1,
          limit: 3,
          offset: total - 4
        });
      await user.click(screen.getByRole("button", { name: String(lastPage) }));
      expect(await screen.findByText("Remaining wishes")).toBeInTheDocument();
      expect(getWishes).toHaveBeenLastCalledWith("valid-token", 3, total - 4);
      expect(
        screen.queryByText(/be the first to leave/i)
      ).not.toBeInTheDocument();
    }
  );

  it("customizes and saves an avatar across tabs with no accessibility violations", async () => {
    const user = userEvent.setup();
    vi.spyOn(apiClient, "getInvite").mockResolvedValue({
      name: "Alice & Bob",
      seatLimit: 2,
      defaultLanguage: "en",
      rsvp: {
        isAttending: true,
        attendanceCount: 1,
        revision: 1,
        attendanceInferred: false,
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
    expect(screen.getByRole("tab", { name: "Outfit" })).toHaveFocus();

    // Tab 2: Outfit
    await user.click(screen.getByRole("button", { name: "Trousers" }));
    await user.click(
      within(screen.getByRole("group", { name: /bottom colors/i })).getByRole(
        "button",
        { name: "Ocean teal" }
      )
    );
    await user.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByRole("tab", { name: "Accessories" })).toHaveFocus();

    // Tab 3: Each mask replaces the previous one without removing the scarf.
    const masks = ["Helmet", "Fox mask", "Quokka mask"].map((name) =>
      screen.getByRole("button", { name })
    );
    for (const choice of masks) {
      await user.click(choice);
      for (const mask of masks) {
        expect(mask).toHaveAttribute("aria-pressed", String(mask === choice));
      }
    }
    expect(screen.getByRole("button", { name: "Scarf" })).toHaveAttribute(
      "aria-pressed",
      "true"
    );

    await user.click(screen.getByRole("button", { name: "Glasses" }));
    expect(screen.getByRole("button", { name: "Quokka mask" })).toHaveAttribute(
      "aria-pressed",
      "false"
    );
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
      screen.getByText(
        /Other guests can tap your avatar in the game.*any wish you’ve shared/
      )
    ).toBeVisible();
    expect(
      screen.getByRole("link", { name: /edit my avatar/i })
    ).toHaveAttribute("href", "/i/valid-token/avatar");
  });

  it.each(["success", "failure", "manual scroll"] as const)(
    "handles #avatar scrolling after the initial wishes request (%s)",
    async (scenario) => {
      vi.spyOn(apiClient, "getInvite").mockResolvedValue({
        name: "Alice & Bob",
        seatLimit: 2,
        defaultLanguage: "en",
        rsvp: {
          isAttending: true,
          attendanceCount: 1,
          revision: 1,
          attendanceInferred: false,
          dietaryRestrictions: null,
          updatedAt: "2026-12-15T00:00:00.000Z"
        },
        wish: null,
        character: null
      });

      let release!: () => void;
      const pending = new Promise<void>((resolve) => {
        release = resolve;
      });
      const getWishes = vi
        .spyOn(apiClient, "getWishes")
        .mockImplementation(async () => {
          await pending;
          if (scenario === "failure") throw new Error("Network error");
          return {
            wishes: [
              {
                name: "Charlie",
                message: "Long wish message",
                updatedAt: "2026-12-15T00:00:00.000Z"
              }
            ],
            total: 1,
            limit: 3,
            offset: 0
          };
        });

      render(
        <MemoryRouter initialEntries={["/i/valid-token/confirmed#avatar"]}>
          <App />
        </MemoryRouter>
      );

      const avatar = await screen.findByRole("region", {
        name: "Join Us in The Game"
      });
      const scroll = vi.fn();
      avatar.scrollIntoView = scroll;

      // The section can render before the effect that starts the request.
      await waitFor(() => expect(getWishes).toHaveBeenCalledOnce());
      expect(scroll).not.toHaveBeenCalled();
      expect(avatar).not.toHaveFocus();

      if (scenario === "manual scroll") fireEvent.wheel(window);
      await act(async () => {
        release();
      });

      // A missing response must not make the manual scroll case pass.
      expect(
        screen.getByText(
          scenario === "failure"
            ? "We couldn't load guest wishes right now."
            : "Long wish message"
        )
      ).toBeInTheDocument();
      if (scenario === "manual scroll") {
        expect(scroll).not.toHaveBeenCalled();
        expect(avatar).not.toHaveFocus();
      } else {
        expect(scroll).toHaveBeenCalledTimes(1);
        expect(avatar).toHaveFocus();
      }
    }
  );

  it("shows pending and failed avatar submission states in JoinGameSection when closed mid-save", async () => {
    const user = userEvent.setup();
    vi.spyOn(apiClient, "getInvite").mockResolvedValue({
      name: "Alice & Bob",
      seatLimit: 2,
      defaultLanguage: "en",
      rsvp: {
        isAttending: true,
        attendanceCount: 1,
        revision: 1,
        attendanceInferred: false,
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

    let rejectSave: ((reason?: unknown) => void) | undefined;
    vi.spyOn(apiClient, "upsertCharacter").mockImplementation(
      () =>
        new Promise((_resolve, reject) => {
          rejectSave = reject;
        })
    );

    render(
      <MemoryRouter initialEntries={["/i/valid-token/avatar"]}>
        <App />
      </MemoryRouter>
    );

    await screen.findByRole("heading", { name: "Create Your Avatar" });
    await user.click(screen.getByRole("tab", { name: "Accessories" }));
    await user.click(screen.getByRole("button", { name: /create my avatar/i }));

    // Close customizer while the request is still pending
    await user.click(
      screen.getByRole("link", { name: /close avatar customizer/i })
    );

    expect(
      await screen.findByText("Saving your avatar...")
    ).toBeInTheDocument();

    // Server returns an error while guest is on /confirmed
    await act(async () => {
      rejectSave?.(new Error("Internal Server Error"));
      await Promise.resolve();
    });

    expect(screen.getByRole("link", { name: "Review" })).toHaveAttribute(
      "href",
      "/i/valid-token/avatar"
    );
    expect(screen.getByRole("alert")).toHaveTextContent(
      "We couldn't save your avatar."
    );
    expect(
      screen.getByRole("link", { name: /review & retry avatar/i })
    ).toHaveAttribute("href", "/i/valid-token/avatar");
  });

  it("lets guests select a POV and mounts the game stage with loaded guest NPCs and no accessibility violations", async () => {
    const user = userEvent.setup();
    const prefetch = vi.spyOn(game, "prefetchGameEngine");
    const mount = vi.spyOn(game, "mountGame");
    vi.spyOn(apiClient, "getInvite").mockResolvedValue({
      name: "Alice & Bob",
      seatLimit: 2,
      defaultLanguage: "en",
      rsvp: null,
      wish: null,
      character: null
    });
    const getCharactersSpy = vi
      .spyOn(apiClient, "getCharacters")
      .mockResolvedValue({
        characters: [
          {
            name: "Charlie",
            customisations: { skinTone: "peach" },
            wishMessage: "Congrats!"
          },
          {
            name: "Dana",
            customisations: null,
            wishMessage: "So happy for you!"
          }
        ]
      });

    const { container } = render(
      <MemoryRouter initialEntries={["/i/valid-token/play?lang=en"]}>
        <App />
      </MemoryRouter>
    );

    expect(
      await screen.findByRole("heading", {
        name: /choose your perspective/i
      })
    ).toBeInTheDocument();

    const adrianRadio = screen.getByRole("radio", { name: /adrian/i });
    const josephineRadio = screen.getByRole("radio", { name: /josephine/i });
    expect(adrianRadio).toHaveAttribute("aria-checked", "true");
    expect(josephineRadio).toHaveAttribute("aria-checked", "false");

    await expect(container).toHaveNoAccessibilityViolations();

    // Switch POV with keyboard arrows and start the story
    adrianRadio.focus();
    await user.keyboard("{ArrowRight}");
    expect(josephineRadio).toHaveFocus();
    expect(josephineRadio).toHaveAttribute("aria-checked", "true");

    expect(prefetch).toHaveBeenCalledOnce();
    expect(mount).not.toHaveBeenCalled();
    expect(getCharactersSpy).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: /play this story/i }));

    expect(getCharactersSpy).toHaveBeenCalledWith(
      "valid-token",
      25,
      expect.any(AbortSignal)
    );
    const stageHeading = await screen.findByRole("heading", {
      name: /josephine’s pov — chapter 1/i
    });
    expect(stageHeading).toBeInTheDocument();
    expect(stageHeading).toHaveFocus();
    const gameContainer = container.querySelector('[data-game-mounted="true"]');
    expect(gameContainer).toBeInTheDocument();
    expect(gameContainer).toHaveAttribute("data-game-pov", "josephine");
    await user.click(screen.getByRole("button", { name: /^rsvp$/i }));
    expect(
      screen.getByRole("link", { name: /go to rsvp page/i })
    ).toHaveAttribute("href", "/i/valid-token/details?lang=en");
    await user.click(screen.getByRole("button", { name: /back to the game/i }));
    expect(
      screen.getByRole("button", { name: /no interaction/i })
    ).toBeDisabled();
    await expect(container).toHaveNoAccessibilityViolations();

    await user.click(screen.getByRole("button", { name: /switch pov/i }));
    expect(
      screen.getByRole("heading", { name: /choose your perspective/i })
    ).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /josephine/i })).toHaveFocus();
  });

  it("restores the active POV directly from the ?pov query parameter on reload", async () => {
    const prefetch = vi.spyOn(game, "prefetchGameEngine");
    vi.spyOn(apiClient, "getInvite").mockResolvedValue({
      name: "Alice & Bob",
      seatLimit: 2,
      defaultLanguage: "en",
      rsvp: null,
      wish: null,
      character: null
    });
    vi.spyOn(apiClient, "getCharacters").mockResolvedValue({
      characters: []
    });

    render(
      <MemoryRouter initialEntries={["/i/valid-token/play?pov=josephine"]}>
        <App />
      </MemoryRouter>
    );

    expect(
      await screen.findByRole("heading", {
        name: /josephine’s pov — chapter 1/i
      })
    ).toBeInTheDocument();
    expect(prefetch).not.toHaveBeenCalled();
  });

  it("falls back to the POV picker when the ?pov query parameter is invalid", async () => {
    vi.spyOn(apiClient, "getInvite").mockResolvedValue({
      name: "Alice & Bob",
      seatLimit: 2,
      defaultLanguage: "en",
      rsvp: null,
      wish: null,
      character: null
    });
    const getCharactersSpy = vi.spyOn(apiClient, "getCharacters");

    render(
      <MemoryRouter initialEntries={["/i/valid-token/play?pov=invalid"]}>
        <App />
      </MemoryRouter>
    );

    expect(
      await screen.findByRole("heading", {
        name: /choose your perspective/i
      })
    ).toBeInTheDocument();
    expect(getCharactersSpy).not.toHaveBeenCalled();
  });

  it("aborts a hanging NPC request after the timeout and still starts the game", async () => {
    // Pre-warm lazy PlayPage chunk before enabling fake timers
    await import("./pages/PlayPage");

    vi.spyOn(apiClient, "getInvite").mockResolvedValue({
      name: "Alice & Bob",
      seatLimit: 2,
      defaultLanguage: "en",
      rsvp: null,
      wish: null,
      character: null
    });

    let capturedSignal: AbortSignal | undefined;
    vi.spyOn(apiClient, "getCharacters").mockImplementation(
      (_token, _limit, signal) => {
        capturedSignal = signal;
        return new Promise((_resolve, reject) => {
          signal?.addEventListener("abort", () => {
            reject(new DOMException("Aborted", "AbortError"));
          });
        });
      }
    );

    vi.useFakeTimers();
    try {
      render(
        <MemoryRouter initialEntries={["/i/valid-token/play?pov=adrian"]}>
          <App />
        </MemoryRouter>
      );

      await act(async () => {
        await vi.advanceTimersByTimeAsync(0);
      });

      expect(screen.getByText(/preparing the story/i)).toBeInTheDocument();
      expect(capturedSignal?.aborted).toBe(false);

      await act(async () => {
        await vi.advanceTimersByTimeAsync(5000);
        await Promise.resolve();
      });

      expect(capturedSignal?.aborted).toBe(true);
      expect(
        screen.getByRole("heading", { name: /adrian’s pov — chapter 1/i })
      ).toBeInTheDocument();
      expect(
        screen.getByRole("group", { name: /movement controls/i })
      ).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });
});
