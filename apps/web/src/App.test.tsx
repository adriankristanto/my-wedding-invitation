import { render, screen } from "@testing-library/react";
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
});
