import { useEffect, useEffectEvent } from "react";
import { focusFacts } from "../game/phaser/overlay-visibility";

/**
 * K opens Controls and closes it again, wherever its button is shown. A physical key, like the
 * fight's keys. A replay turns it off: K plays and pauses there.
 */
export function useControlsHotkey(onToggle: () => void, enabled = true) {
  const toggle = useEffectEvent(onToggle);
  useEffect(() => {
    if (!enabled) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code !== "KeyK" || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      if (focusFacts(document.activeElement).inTextField) return;
      toggle();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [enabled]);
}
