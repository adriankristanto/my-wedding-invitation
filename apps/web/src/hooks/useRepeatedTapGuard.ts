import { useEffect, useRef, type MouseEvent as ReactMouseEvent } from "react";

type Tap = { x: number; y: number; time: number };

function isRepeat(tap: Tap, event: MouseEvent) {
  return (
    event.detail > 0 &&
    performance.now() - tap.time < 500 &&
    Math.hypot(event.clientX - tap.x, event.clientY - tap.y) <= 32
  );
}

// A navigation or scroll can put a submit button under the same fingertip.
// Keyboard and assistive clicks have detail 0 and must work immediately.
export function useRepeatedTapGuard() {
  const lastTap = useRef<Tap | null>(null);

  useEffect(() => {
    // An intervening action (e.g. choosing an avatar tab) ends the sequence,
    // even if the guest then immediately taps Retry in the original spot.
    function clearOnOtherClick(event: MouseEvent) {
      if (lastTap.current && !isRepeat(lastTap.current, event)) {
        lastTap.current = null;
      }
    }
    document.addEventListener("click", clearOnOtherClick, true);
    return () => document.removeEventListener("click", clearOnOtherClick, true);
  }, []);

  function rememberTap(event: ReactMouseEvent) {
    // Synthetic activations may carry a click count but no tap position.
    lastTap.current =
      event.detail && (event.clientX || event.clientY)
        ? { x: event.clientX, y: event.clientY, time: performance.now() }
        : null;
  }

  function guardRepeatedTap(event: ReactMouseEvent) {
    if (lastTap.current && isRepeat(lastTap.current, event.nativeEvent)) {
      event.preventDefault();
    }
  }

  return { rememberTap, guardRepeatedTap };
}
