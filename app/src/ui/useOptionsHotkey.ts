import { useEffect, useEffectEvent } from "react";
import { OPTIONS_KEY_CODE } from "../game/config/key-bindings";
import { focusFacts } from "../game/phaser/overlay-visibility";

/**
 * K opens Options and closes it again, wherever its button is shown. A physical key, like the
 * fight's keys. A replay turns it off: K plays and pauses there.
 */
export function useOptionsHotkey(onToggle: () => void, enabled = true) {
  const toggle = useEffectEvent(onToggle);
  useEffect(() => {
    if (!enabled) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code !== OPTIONS_KEY_CODE || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      if (focusFacts(document.activeElement).inTextField) return;
      toggle();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [enabled]);
}
