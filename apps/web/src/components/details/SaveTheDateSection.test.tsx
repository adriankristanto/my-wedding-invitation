import { fireEvent, render, screen, within } from "@testing-library/react";
import { it, expect, vi } from "vitest";
import { useMemories } from "../../stores/useMemories";
import SaveTheDateSection from "./SaveTheDateSection";
import kissStory from "../../assets/game/collectibles/kiss.svg";
import kissPreview from "../../assets/game/story/kiss.webp";

it("unlocks the photo secret independently of RSVP and tolerates blocked storage", () => {
  const save = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new DOMException("Access denied");
  });
  try {
    render(<SaveTheDateSection />);
    fireEvent.click(screen.getByRole("button", { name: "Kiss" }));
    expect(screen.getByText(/secret collectible/i)).toBeVisible();
    expect(screen.getByText("Found 01/06")).toBeVisible();
    const dialog = within(screen.getByRole("dialog"));
    expect(dialog.getByRole("img")).toHaveAttribute("src", kissPreview);
    fireEvent.click(dialog.getByRole("button", { name: "Read memory" }));
    expect(dialog.getByRole("img")).toHaveAttribute("src", kissStory);
    expect(
      dialog.getByRole("heading", { name: "The Wedding Kiss" })
    ).toBeVisible();
    expect(useMemories.getState().read).toEqual(["kiss"]);
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    const kiss = screen.getByRole("button", { name: "Kiss" });
    expect(kiss).toBeVisible();
    expect(kiss).toBeDisabled();
    fireEvent.click(kiss);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(useMemories.getState().found).toEqual(["kiss"]);
  } finally {
    save.mockRestore();
    useMemories.setState({ found: [], read: [] });
  }
});
