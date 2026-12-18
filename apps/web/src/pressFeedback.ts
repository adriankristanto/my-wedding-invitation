// Keep quick taps visible across paints without delaying the native click.
const MIN_PRESS_MS = 80;

type Press = {
  startedAt: number;
  timer?: number;
};

export function installPressFeedback() {
  const controller = new AbortController();
  const options = { capture: true, passive: true, signal: controller.signal };
  const pointers = new Map<number, HTMLElement>();
  const presses = new Map<HTMLElement, Press>();

  function clear(control: HTMLElement) {
    window.clearTimeout(presses.get(control)?.timer);
    presses.delete(control);
    control.removeAttribute("data-pressed");
  }

  function reset() {
    pointers.clear();
    presses.forEach((_, control) => clear(control));
  }

  function show(event: Event) {
    if (!(event.target instanceof Element)) return;
    const control = event.target.closest<HTMLElement>(
      "button, a[href], summary"
    );
    if (!control || control.matches(':disabled, [aria-disabled="true"]'))
      return;

    window.clearTimeout(presses.get(control)?.timer);
    presses.set(control, { startedAt: performance.now() });
    control.setAttribute("data-pressed", "");
    return control;
  }

  function release(control: HTMLElement, cancelled = false) {
    // Another finger may still be holding this button.
    if (Array.from(pointers.values()).includes(control)) return;
    const press = presses.get(control);
    if (!press) return;
    const remaining = MIN_PRESS_MS - (performance.now() - press.startedAt);
    if (!cancelled && remaining > 0)
      press.timer = window.setTimeout(() => clear(control), remaining);
    else clear(control);
  }

  function down(event: PointerEvent) {
    if (event.button !== 0) return;
    const control = show(event);
    if (control) pointers.set(event.pointerId, control);
  }

  function finish(event: PointerEvent) {
    const control = pointers.get(event.pointerId);
    if (!control || (event.type === "pointerleave" && event.target !== control))
      return;
    pointers.delete(event.pointerId);
    release(control, event.type !== "pointerup");
  }

  // Keyboard and assistive clicks can arrive without a pointer. Ignore
  // nested programmatic clicks such as the calendar download.
  function click(event: MouseEvent) {
    if (event.detail !== 0 || (!event.isTrusted && presses.size > 0)) return;
    const control = show(event);
    if (control) release(control);
  }

  document.addEventListener("pointerdown", down, options);
  document.addEventListener("pointerup", finish, options);
  document.addEventListener("pointercancel", finish, options);
  document.addEventListener("pointerleave", finish, options);
  document.addEventListener("click", click, options);
  document.addEventListener("visibilitychange", reset, options);
  window.addEventListener("blur", reset, { signal: controller.signal });
  return () => {
    reset();
    controller.abort();
  };
}
