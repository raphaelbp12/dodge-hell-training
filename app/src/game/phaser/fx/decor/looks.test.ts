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

it("dresses the Sun, the Wanderer and the Lamp with their own looks", () => {
  expect(lookOf("orrery-core").kind).toBe("sun");
  expect(lookOf("orrery-wanderer").kind).toBe("planet");
  expect(lookOf("orrery-lamp").kind).toBe("lamp");
  expect(lookOf("orrery-star").kind).toBe("none");
});

it("dresses the Crucible and the Furnace with their own looks, not the shadow-only fallback", () => {
  expect(lookOf("foundry-crucible").kind).toBe("crucible");
  expect(lookOf("foundry-furnace").kind).toBe("furnace");
});

it("dresses the Shunter, the signal lamp and the wagon with their own looks, and hides the post", () => {
  expect(lookOf("switchyard-shunter").kind).toBe("shunter");
  expect(lookOf("switchyard-signal").kind).toBe("signal");
  expect(lookOf("switchyard-wagon").kind).toBe("wagon");
  expect(lookOf("switchyard-post").kind).toBe("none");
});

it("draws only the generic Umi boss; controller and lantern anchor are hidden", () => {
  expect(lookOf("umi-boss").kind).toBe("generic");
  expect(lookOf("umi-lantern").kind).toBe("none");
  expect(lookOf("umi-controller").kind).toBe("none");
});

it("falls back to a plain shadow for an unknown archetype", () => {
  expect(lookOf("not-an-archetype")).toBe(FALLBACK_LOOK);
  expect(FALLBACK_LOOK.kind).toBe("generic");
});
