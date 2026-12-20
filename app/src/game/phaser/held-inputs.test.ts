import { expect, test } from "vitest";
import { HeldInputs } from "./held-inputs";

test("an action is held from its press to its release", () => {
  const held = new HeldInputs();
  held.press("moveUp");
  expect(held.has("moveUp")).toBe(true);
  held.release("moveUp");
  expect(held.has("moveUp")).toBe(false);
});

test("a key held through a pause counts again only after a new press", () => {
  const held = new HeldInputs();
  held.press("moveUp");
  held.suppressHeld();
  expect(held.has("moveUp")).toBe(false);
  held.press("moveUp", true);
  expect(held.has("moveUp")).toBe(false);
  held.press("moveUp");
  expect(held.has("moveUp")).toBe(true);
});

test("a release ends the suppression", () => {
  const held = new HeldInputs();
  held.press("moveUp");
  held.suppressHeld();
  held.release("moveUp");
  held.press("moveUp", true);
  expect(held.has("moveUp")).toBe(true);
});

test("one action can be suppressed before its repeat arrives", () => {
  const held = new HeldInputs();
  held.suppress("rotateLeft");
  held.press("rotateLeft", true);
  expect(held.has("rotateLeft")).toBe(false);
});

test("clear forgets what is held and suppressed", () => {
  const held = new HeldInputs();
  held.press("moveUp");
  held.suppress("moveDown");
  held.clear();
  expect(held.has("moveUp")).toBe(false);
  held.press("moveDown", true);
  expect(held.has("moveDown")).toBe(true);
});

test("opposite directions are held side by side and released alone", () => {
  const held = new HeldInputs();
  held.press("moveLeft");
  held.press("moveRight");
  expect([held.has("moveLeft"), held.has("moveRight")]).toEqual([true, true]);
  held.release("moveLeft");
  expect([held.has("moveLeft"), held.has("moveRight")]).toEqual([false, true]);
});
