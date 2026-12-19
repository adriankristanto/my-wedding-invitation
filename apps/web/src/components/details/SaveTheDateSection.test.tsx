import { fireEvent, render, screen } from "@testing-library/react";
import { it, expect, vi } from "vitest";
import { useMemories } from "../../stores/useMemories";
import SaveTheDateSection from "./SaveTheDateSection";

it("unlocks the photo secret independently of RSVP and tolerates blocked storage", () => {
  const save = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new DOMException("Access denied");
  });
  try {
    render(<SaveTheDateSection />);
    fireEvent.click(screen.getByRole("button", { name: "Kiss" }));
    expect(screen.getByText(/secret collectible/i)).toBeVisible();
    expect(screen.getByText("Found 01/06")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    const kiss = screen.getByRole("button", { name: "Kiss" });
    expect(kiss).toBeVisible();
    expect(kiss).toBeDisabled();
    fireEvent.click(kiss);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(useMemories.getState().found).toEqual(["kiss"]);
  } finally {
    save.mockRestore();
    useMemories.setState({ found: [] });
  }
});
