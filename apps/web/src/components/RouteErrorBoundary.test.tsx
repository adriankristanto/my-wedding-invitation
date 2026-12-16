import { Suspense, lazy } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import RouteErrorBoundary from "./RouteErrorBoundary";

describe("RouteErrorBoundary", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders a recovery fallback when a lazy route import fails and resets on navigation", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const user = userEvent.setup();
    const onReload = vi.fn();

    const BrokenLazyRoute = lazy(() =>
      Promise.reject(new Error("Failed to fetch dynamically imported module"))
    );

    const { container, rerender } = render(
      <MemoryRouter initialEntries={["/i/valid-token/avatar"]}>
        <RouteErrorBoundary
          homeTo="/i/valid-token"
          resetKey="/i/valid-token/avatar"
          onReload={onReload}
        >
          <Suspense fallback={<div>Loading...</div>}>
            <BrokenLazyRoute />
          </Suspense>
        </RouteErrorBoundary>
      </MemoryRouter>
    );

    expect(
      await screen.findByRole("heading", { name: "Something Went Wrong" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /back to invitation/i })
    ).toHaveAttribute("href", "/i/valid-token");

    await expect(container).toHaveNoAccessibilityViolations();

    await user.click(screen.getByRole("button", { name: /reload page/i }));
    expect(onReload).toHaveBeenCalledTimes(1);

    // Navigating to a different pathname resets the error boundary
    rerender(
      <MemoryRouter initialEntries={["/i/valid-token"]}>
        <RouteErrorBoundary
          homeTo="/i/valid-token"
          resetKey="/i/valid-token"
          onReload={onReload}
        >
          <div>Recovered Home</div>
        </RouteErrorBoundary>
      </MemoryRouter>
    );

    expect(screen.getByText("Recovered Home")).toBeInTheDocument();
  });
});
