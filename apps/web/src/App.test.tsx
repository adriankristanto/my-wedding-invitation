import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import App from "./App";

describe("App", () => {
  it("should have no accessibility violations", async () => {
    const { container } = render(<App />);
    expect(screen.getByRole("heading")).toBeInTheDocument();
    await expect(container).toHaveNoAccessibilityViolations();
  });
});
