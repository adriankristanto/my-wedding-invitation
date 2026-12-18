import { fireEvent } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { installPressFeedback } from "./pressFeedback";

describe("press feedback", () => {
  let dispose: () => void;
  let button: HTMLButtonElement;

  beforeEach(() => {
    vi.useFakeTimers();
    dispose = installPressFeedback();
    button = document.createElement("button");
    document.body.append(button);
  });

  afterEach(() => {
    dispose();
    button.remove();
    vi.useRealTimers();
  });

  const pointer = { pointerId: 1, button: 0 };

  it("keeps quick taps visible without delaying or duplicating the click", () => {
    const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    button.append(icon);
    const clicked = vi.fn();
    button.onclick = clicked;
    fireEvent.pointerDown(icon, pointer);
    fireEvent.pointerUp(icon, pointer);
    fireEvent.click(icon, { detail: 1 });
    expect(button).toHaveAttribute("data-pressed");
    expect(clicked).toHaveBeenCalledOnce();
    vi.advanceTimersByTime(100);
    expect(button).not.toHaveAttribute("data-pressed");
    expect(clicked).toHaveBeenCalledOnce();
  });

  it("keeps feedback on the button when it triggers a download link", () => {
    const link = document.createElement("a");
    link.href = "#calendar";
    link.onclick = (event) => event.preventDefault();
    button.onclick = () => {
      document.body.append(link);
      link.click();
      link.remove();
    };
    fireEvent.pointerDown(button, pointer);
    fireEvent.pointerUp(button, pointer);
    fireEvent.click(button, { detail: 1 });
    expect(button).toHaveAttribute("data-pressed");
    expect(link).not.toHaveAttribute("data-pressed");
  });

  it("doesn't let an earlier tap or another finger end a held press", () => {
    fireEvent.pointerDown(button, pointer);
    fireEvent.pointerUp(button, pointer);
    vi.advanceTimersByTime(20);
    fireEvent.pointerDown(button, pointer);
    fireEvent.pointerDown(document.body, { pointerId: 2, button: 0 });
    fireEvent.pointerUp(document.body, { pointerId: 2 });
    vi.advanceTimersByTime(500);
    expect(button).toHaveAttribute("data-pressed");
    fireEvent.pointerUp(button, pointer);
    expect(button).not.toHaveAttribute("data-pressed");
  });

  it("tracks simultaneous presses on separate buttons independently", () => {
    const other = document.createElement("button");
    document.body.append(other);
    const second = { pointerId: 2, button: 0 };
    try {
      fireEvent.pointerDown(button, pointer);
      fireEvent.pointerDown(other, second);
      expect(button).toHaveAttribute("data-pressed");
      expect(other).toHaveAttribute("data-pressed");
      fireEvent.pointerCancel(other, second);
      expect(other).not.toHaveAttribute("data-pressed");
      vi.advanceTimersByTime(100);
      expect(button).toHaveAttribute("data-pressed");
      fireEvent.pointerUp(button, pointer);
      expect(button).not.toHaveAttribute("data-pressed");
    } finally {
      other.remove();
    }
  });

  it("keeps quick taps on different buttons visible independently and clears both on blur", () => {
    const other = document.createElement("button");
    document.body.append(other);
    try {
      fireEvent.pointerDown(button, pointer);
      fireEvent.pointerUp(button, pointer);
      vi.advanceTimersByTime(20);
      fireEvent.pointerDown(other, pointer);
      expect(button).toHaveAttribute("data-pressed");
      expect(other).toHaveAttribute("data-pressed");
      fireEvent.blur(window);
      expect(button).not.toHaveAttribute("data-pressed");
      expect(other).not.toHaveAttribute("data-pressed");
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      other.remove();
    }
  });

  it("keeps a shared button pressed until the last finger leaves", () => {
    const second = { pointerId: 2, button: 0 };
    fireEvent.pointerDown(button, pointer);
    fireEvent.pointerDown(button, second);
    fireEvent.pointerUp(button, second);
    vi.advanceTimersByTime(100);
    expect(button).toHaveAttribute("data-pressed");
    fireEvent.pointerUp(button, pointer);
    expect(button).not.toHaveAttribute("data-pressed");
  });

  it("cancels feedback on scrolling, leaving the button and losing focus", () => {
    fireEvent.pointerDown(button, pointer);
    fireEvent.pointerCancel(button, pointer);
    expect(button).not.toHaveAttribute("data-pressed");
    fireEvent.pointerDown(button, pointer);
    fireEvent.pointerLeave(button, pointer);
    expect(button).not.toHaveAttribute("data-pressed");
    fireEvent.pointerDown(button, pointer);
    fireEvent.blur(window);
    expect(button).not.toHaveAttribute("data-pressed");
  });

  it("ignores disabled controls and secondary mouse buttons", () => {
    fireEvent.pointerDown(button, { ...pointer, button: 2 });
    expect(button).not.toHaveAttribute("data-pressed");
    button.disabled = true;
    fireEvent.pointerDown(button, pointer);
    expect(button).not.toHaveAttribute("data-pressed");
    button.disabled = false;
    button.setAttribute("aria-disabled", "true");
    fireEvent.pointerDown(button, pointer);
    fireEvent.click(button, { detail: 0 });
    expect(button).not.toHaveAttribute("data-pressed");
  });

  it.each(["a", "summary"])(
    "supports keyboard clicks on %s and cleans up on unmount",
    (tag) => {
      const control = document.createElement(tag);
      if (control instanceof HTMLAnchorElement) control.href = "#story";
      document.body.append(control);
      try {
        fireEvent.click(control, { detail: 0 });
        expect(control).toHaveAttribute("data-pressed");
        dispose();
        expect(control).not.toHaveAttribute("data-pressed");
        fireEvent.pointerDown(control, pointer);
        expect(control).not.toHaveAttribute("data-pressed");
      } finally {
        control.remove();
      }
    }
  );
});
