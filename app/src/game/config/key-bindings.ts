/** The keys a player can change (plan V63, DC-V63-25 to DC-V63-30). Every other key is fixed. */

export const ACTION_IDS = [
  "moveUp",
  "moveLeft",
  "moveDown",
  "moveRight",
  "rotateLeft",
  "rotateRight",
  "resetCamera",
  "zoomOut",
  "zoomIn",
  "hideOverlays",
  "retry",
] as const;

export type ActionId = (typeof ACTION_IDS)[number];
/** `code` is a `KeyboardEvent.code` or a mouse button; `label` is what the screens show. */
export type KeyBinding = Readonly<{ code: string; label: string }>;
export type KeyBindings = Readonly<Record<ActionId, KeyBinding>>;

export const ACTION_NAMES: Readonly<Record<ActionId, string>> = {
  moveUp: "Move up",
  moveLeft: "Move left",
  moveDown: "Move down",
  moveRight: "Move right",
  rotateLeft: "Rotate camera left",
  rotateRight: "Rotate camera right",
  resetCamera: "Reset camera",
  zoomOut: "Zoom out",
  zoomIn: "Zoom in",
  hideOverlays: "Hide overlays",
  retry: "Retry",
};

const letter = (key: string): KeyBinding => ({ code: `Key${key}`, label: key });

export const DEFAULT_KEY_BINDINGS: KeyBindings = {
  moveUp: letter("W"),
  moveLeft: letter("A"),
  moveDown: letter("S"),
  moveRight: letter("D"),
  rotateLeft: letter("Q"),
  rotateRight: letter("E"),
  resetCamera: letter("Z"),
  zoomOut: letter("O"),
  zoomIn: letter("P"),
  hideOverlays: letter("H"),
  retry: letter("R"),
};

/** The mouse buttons that can be bound, by `MouseEvent.button`. */
export const MOUSE_CODES: Readonly<Partial<Record<number, string>>> = { 1: "MouseMiddle", 2: "MouseRight" };

export const ARROW_CODES: readonly string[] = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"];

/** Opens and closes Options. */
export const OPTIONS_KEY_CODE = "KeyK";
/** Closes what is open. */
export const ESCAPE_CODE = "Escape";
/** Starts the fight or the run. */
export const ENTER_CODE = "Enter";
/** Play / pause in a replay, beside Space. */
export const REPLAY_PLAY_CODE = "KeyK";

/** Keys that move the Challenge page's Difficulty picker, by physical key like WASD. */
export const DIFFICULTY_STEP_BY_CODE: Readonly<Partial<Record<string, number>>> = {
  ArrowLeft: -1,
  KeyA: -1,
  ArrowRight: 1,
  KeyD: 1,
};

/** What replay playback listens to: these win over a changed key in a replay (DC-V63-31). */
export const REPLAY_KEY_CODES = [
  "Space",
  REPLAY_PLAY_CODE,
  "ArrowLeft",
  "ArrowRight",
  "ArrowUp",
  "ArrowDown",
  "Comma",
  "Period",
  // Shift+arrow jumps between hits.
  "ShiftLeft",
  "ShiftRight",
] as const;
export type ReplayKeyCode = (typeof REPLAY_KEY_CODES)[number];

const FIXED_CODES = new Set([ESCAPE_CODE, ENTER_CODE, "Tab", OPTIONS_KEY_CODE]);

const FIXED_LABELS: Readonly<Partial<Record<string, string>>> = {
  Space: "Space",
  ArrowUp: "↑",
  ArrowDown: "↓",
  ArrowLeft: "←",
  ArrowRight: "→",
  ShiftLeft: "Left Shift",
  ShiftRight: "Right Shift",
  MouseMiddle: "Middle mouse",
  MouseRight: "Right mouse",
};

const PRINTING_CODE =
  /^(Key[A-Z]|Digit\d|Backquote|Minus|Equal|BracketLeft|BracketRight|Backslash|Semicolon|Quote|Comma|Period|Slash|IntlBackslash|IntlRo|IntlYen)$/;

export function isAllowedCode(code: string): boolean {
  return PRINTING_CODE.test(code) || Object.hasOwn(FIXED_LABELS, code);
}

/** The typed character for a printing key, so a French "Z" reads "Z"; a fixed name for the others. */
export function labelOf(code: string, key: string): string {
  return FIXED_LABELS[code] ?? (key.length === 1 ? key.toUpperCase() : code.replace(/^(Key|Digit)/, ""));
}

export function actionOf(bindings: KeyBindings, code: string): ActionId | undefined {
  return ACTION_IDS.find((id) => bindings[id].code === code);
}

export type Assignment = { ok: true; bindings: KeyBindings } | { ok: false; reason: string };

export function assignKey(bindings: KeyBindings, action: ActionId, binding: KeyBinding): Assignment {
  if (FIXED_CODES.has(binding.code)) return { ok: false, reason: "That key is fixed." };
  if (!isAllowedCode(binding.code)) return { ok: false, reason: "That key is not allowed." };
  const owner = actionOf(bindings, binding.code);
  if (owner && owner !== action) return { ok: false, reason: `Already used by ${ACTION_NAMES[owner]}.` };
  return { ok: true, bindings: { ...bindings, [action]: binding } };
}

/** The whole set or none: repairing one entry could leave two actions on one key. */
export function parseKeyBindings(value: unknown): KeyBindings {
  if (typeof value !== "object" || value === null || Object.keys(value).length !== ACTION_IDS.length)
    return DEFAULT_KEY_BINDINGS;
  const stored = value as Record<string, Partial<KeyBinding> | null | undefined>;
  const codes = new Set<string>();
  const entries: [ActionId, KeyBinding][] = [];
  for (const id of ACTION_IDS) {
    const { code, label } = stored[id] ?? {};
    if (typeof code !== "string" || typeof label !== "string" || !label) return DEFAULT_KEY_BINDINGS;
    if (!isAllowedCode(code) || FIXED_CODES.has(code) || codes.has(code)) return DEFAULT_KEY_BINDINGS;
    codes.add(code);
    entries.push([id, { code, label }]);
  }
  return Object.fromEntries(entries) as KeyBindings;
}
