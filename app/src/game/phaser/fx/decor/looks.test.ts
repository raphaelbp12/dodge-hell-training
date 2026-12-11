import { expect, it } from "vitest";
import { FALLBACK_LOOK, LOOKS, lookOf } from "./looks";

const enemyFiles = import.meta.glob<{ drawAs?: string }>("../../../data/enemies/*.json", {
  eager: true,
  import: "default",
});
const enemies = Object.entries(enemyFiles).map(([path, data]) => ({
  id: path.replace(/^.*\/(.+)\.json$/, "$1"),
  drawAs: data.drawAs,
}));

it("finds the enemy data files", () => {
  expect(enemies.length).toBeGreaterThan(20);
});

it.each(enemies)("decides a look for $id", ({ id, drawAs }) => {
  expect(LOOKS[id], `add "${id}" to LOOKS`).toBeDefined();
  if (drawAs) expect(LOOKS[id]!.kind).toBe("none");
});

it("has no entry for a file that no longer exists", () => {
  expect(Object.keys(LOOKS).sort()).toEqual(enemies.map((enemy) => enemy.id).sort());
});

it("falls back to shadow and eyes for an unknown archetype", () => {
  expect(lookOf("not-an-archetype")).toBe(FALLBACK_LOOK);
  expect(FALLBACK_LOOK.kind).toBe("generic");
});
