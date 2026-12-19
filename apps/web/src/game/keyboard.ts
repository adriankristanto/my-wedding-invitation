// Movement is polled each frame, while interaction uses a keydown event.
// Both should yield to the same controls, including nested menu items.
export function blocksGameKeyboard(target: EventTarget | null): boolean {
  return (
    target instanceof Element &&
    !!target.closest(
      "input,textarea,select,[contenteditable],dialog,[role=dialog],[role=menu],[role=menuitem]"
    )
  );
}
