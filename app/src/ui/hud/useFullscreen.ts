import { useEffect, useState } from "react";

type KeyboardLock = { lock(keys: string[]): Promise<void> };

function keyboardLock(): KeyboardLock | undefined {
  return (navigator as Navigator & { keyboard?: Partial<KeyboardLock> }).keyboard?.lock
    ? (navigator as Navigator & { keyboard: KeyboardLock }).keyboard
    : undefined;
}

/** Fullscreen of the app's `<main>`, kept in step with Esc and browser exits. */
export function useFullscreen() {
  const [active, setActive] = useState(() => document.fullscreenElement !== null);
  useEffect(() => {
    const update = () => setActive(document.fullscreenElement !== null);
    document.addEventListener("fullscreenchange", update);
    return () => document.removeEventListener("fullscreenchange", update);
  }, []);
  const toggle = async () => {
    if (document.fullscreenElement) return document.exitFullscreen();
    await document.querySelector("main")?.requestFullscreen();
    // Esc pauses and resumes the fight, but in fullscreen the browser takes it to
    // leave. Where the Keyboard Lock API exists (Chromium) a short Esc stays the
    // game's and a long press leaves; the lock ends by itself with fullscreen.
    await keyboardLock()?.lock(["Escape"]).catch(() => undefined);
  };
  return { enabled: document.fullscreenEnabled === true, active, toggle };
}
