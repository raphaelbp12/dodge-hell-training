/** The key that toggles the presentation-only overlays flag (D-50-1). */
export const OVERLAY_TOGGLE_CODE = "KeyH";

/** The flag after a key press: `H` flips it once per press, key repeat and other keys change nothing (D-50-5). */
export function nextOverlaysVisible(
  visible: boolean,
  event: { code: string; repeat: boolean },
): boolean {
  return event.code === OVERLAY_TOGGLE_CODE && !event.repeat ? !visible : visible;
}

/** The keys the encounter handles as gameplay: movement, zoom, camera rotation and its reset, overlays. */
export const GAMEPLAY_KEY_CODES: ReadonlySet<string> = new Set([
  "KeyW", "KeyA", "KeyS", "KeyD", "KeyO", "KeyP", "KeyQ", "KeyE", "KeyZ", "KeyH",
]);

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

/** The weapon hit zone is drawn only with an aim, while playing and while overlays are visible (D-50-3). */
export function weaponZoneShown(aim: number | null, phase: string, visible: boolean): boolean {
  return aim !== null && phase === "playing" && visible;
}

/** The items to draw: all of them while overlays are visible, none while hidden (D-50-3). */
export function shownWhenVisible<T>(visible: boolean, items: readonly T[]): readonly T[] {
  return visible ? items : [];
}
