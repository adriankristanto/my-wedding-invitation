import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "./App";
import * as apiClient from "./api/client";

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
});
