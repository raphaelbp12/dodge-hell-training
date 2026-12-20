import { ARROW_CODES } from "../config/key-bindings";

/** Keyboard input reaches the encounter only while the game host has focus in the countdown or playing phase (D-50-5). */
export function acceptsGameplayKeys(hostFocused: boolean, phase: string): boolean {
  return hostFocused && (phase === "countdown" || phase === "playing");
}

/** Where keyboard focus sits, as far as the replay viewer cares. */
export type FocusFacts = Readonly<{ inAppMain: boolean; inTextField: boolean }>;

const TEXT_FIELD = "input:not([type=radio],[type=checkbox],[type=button],[type=range]), textarea, select, [contenteditable]";

export function focusFacts(active: Element | null): FocusFacts {
  return { inAppMain: active?.closest("main") != null, inTextField: active?.matches(TEXT_FIELD) ?? false };
}

/** Live play needs the canvas host focused; a replay needs focus anywhere in the app's main element outside a text field. */
export function gameplayFocus(hostFocused: boolean, replay: boolean, focus: FocusFacts): boolean {
  return replay ? focus.inAppMain && !focus.inTextField : hostFocused;
}

const TYPING_TARGET = "input, textarea, select, [contenteditable]";

/** True when the focused element handles this key itself, so a shortcut must stand aside. */
export function targetOwnsKey(target: EventTarget | null, code: string): boolean {
  if (!(target instanceof Element)) return false;
  const field = target.closest(TYPING_TARGET);
  if (field instanceof HTMLInputElement && field.type === "range") return ARROW_CODES.includes(code);
  if (field) return true;
  return code === "Space" && target.closest("button") !== null;
}

/** Retry on Space or an arrow leaves the key to a focused button or control; other keys retry from anywhere. */
export function controlKeepsRetryKey(active: Element | null, code: string): boolean {
  if (code !== "Space" && !ARROW_CODES.includes(code)) return false;
  return targetOwnsKey(active, code) || active?.closest("button") != null;
}

/** The weapon hit zone is drawn only with an aim, while playing and while overlays are visible (D-50-3). */
export function weaponZoneShown(aim: number | null, phase: string, visible: boolean): boolean {
  return aim !== null && phase === "playing" && visible;
}

/** The items to draw: all of them while overlays are visible, none while hidden (D-50-3). */
export function shownWhenVisible<T>(visible: boolean, items: readonly T[]): readonly T[] {
  return visible ? items : [];
}
