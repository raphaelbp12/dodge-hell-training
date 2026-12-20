import fc from "fast-check";
import { expect, test } from "vitest";
import {
  ACTION_IDS,
  assignKey,
  DEFAULT_KEY_BINDINGS,
  isAllowedCode,
  labelOf,
  parseKeyBindings,
  type KeyBindings,
} from "./key-bindings";

const bind = (code: string) => ({ code, label: code });

function assigned(...[bindings, action, binding]: Parameters<typeof assignKey>): KeyBindings {
  const result = assignKey(bindings, action, binding);
  if (!result.ok) throw new Error(result.reason);
  return result.bindings;
}

test("the eleven actions start on their keys", () => {
  expect(ACTION_IDS.map((id) => DEFAULT_KEY_BINDINGS[id].label)).toEqual([..."WASDQEZOPHR"]);
  expect(DEFAULT_KEY_BINDINGS.moveUp.code).toBe("KeyW");
});

test("the allowed codes", () => {
  const allowed = ["KeyT", "Digit3", "Comma", "IntlBackslash", "Space", "ArrowUp", "ShiftLeft", "ShiftRight", "MouseMiddle", "MouseRight"];
  const refused = ["Numpad1", "F5", "ControlLeft", "AltRight", "MetaLeft", "CapsLock", "Backspace", "MouseLeft", ""];
  expect(allowed.filter(isAllowedCode)).toEqual(allowed);
  expect(refused.filter(isAllowedCode)).toEqual([]);
});

test("a key used by another action is refused with that action's name", () => {
  expect(assignKey(DEFAULT_KEY_BINDINGS, "moveUp", bind("KeyS"))).toEqual({
    ok: false,
    reason: "Already used by Move down.",
  });
});

test.each(["Escape", "Enter", "Tab", "KeyK"])("%s is fixed and refused", (code) => {
  expect(assignKey(DEFAULT_KEY_BINDINGS, "moveUp", bind(code))).toEqual({ ok: false, reason: "That key is fixed." });
});

test("a key outside the allowed set is refused", () => {
  expect(assignKey(DEFAULT_KEY_BINDINGS, "moveUp", bind("F5"))).toEqual({ ok: false, reason: "That key is not allowed." });
});

test("an action's own key changes nothing and is not refused", () => {
  expect(assigned(DEFAULT_KEY_BINDINGS, "moveUp", DEFAULT_KEY_BINDINGS.moveUp)).toEqual(DEFAULT_KEY_BINDINGS);
});

test("two keys swap through a free one, not directly", () => {
  expect(assignKey(DEFAULT_KEY_BINDINGS, "moveUp", DEFAULT_KEY_BINDINGS.moveDown).ok).toBe(false);
  let keys = assigned(DEFAULT_KEY_BINDINGS, "moveUp", bind("KeyT"));
  keys = assigned(keys, "moveDown", DEFAULT_KEY_BINDINGS.moveUp);
  keys = assigned(keys, "moveUp", DEFAULT_KEY_BINDINGS.moveDown);
  expect([keys.moveUp.code, keys.moveDown.code]).toEqual(["KeyS", "KeyW"]);
});

test("a key is labelled by the typed character, the others by a fixed name", () => {
  expect(labelOf("KeyW", "z")).toBe("Z");
  expect(labelOf("Comma", ",")).toBe(",");
  expect(labelOf("BracketLeft", "Dead")).toBe("BracketLeft");
  expect(
    ["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "ShiftLeft", "ShiftRight", "MouseMiddle", "MouseRight"].map(
      (code) => labelOf(code, "x"),
    ),
  ).toEqual(["Space", "↑", "↓", "←", "→", "Left Shift", "Right Shift", "Middle mouse", "Right mouse"]);
});

test("a stored set is taken whole or not at all", () => {
  const changed = assigned(DEFAULT_KEY_BINDINGS, "moveUp", { code: "MouseRight", label: "Right mouse" });
  expect(parseKeyBindings(JSON.parse(JSON.stringify(changed)))).toEqual(changed);
  const bad: unknown[] = [
    undefined,
    "keys",
    { ...changed, moveDown: changed.moveUp },
    { ...changed, jump: bind("KeyT") },
    { ...changed, moveDown: bind("F5") },
    { ...changed, moveDown: bind("KeyK") },
    { ...changed, moveDown: { code: "KeyT" } },
    { moveUp: bind("KeyT") },
  ];
  for (const value of bad) expect(parseKeyBindings(value)).toEqual(DEFAULT_KEY_BINDINGS);
});

test("no sequence of assignments puts two actions on one key", () => {
  const change = fc.tuple(
    fc.constantFrom(...ACTION_IDS),
    fc.constantFrom("KeyW", "KeyS", "KeyT", "Space", "MouseRight", "KeyK", "F5", "ShiftLeft"),
  );
  fc.assert(
    fc.property(fc.array(change), (changes) => {
      let keys = DEFAULT_KEY_BINDINGS;
      for (const [action, code] of changes) {
        const result = assignKey(keys, action, bind(code));
        if (result.ok) keys = result.bindings;
        expect(new Set(ACTION_IDS.map((id) => keys[id].code)).size).toBe(ACTION_IDS.length);
      }
    }),
  );
});
