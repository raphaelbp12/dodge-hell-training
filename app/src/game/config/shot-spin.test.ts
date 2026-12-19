import { expect, test } from "vitest";
import { AUTHORED_APPEARANCES } from "./data";
import projectilesData from "../data/projectiles.json";

// The extract's `Rotation` is an element of the shot's drawing object, in milliseconds a radian: 57295.78 / Rotation degrees a second,
// clockwise, for every shot with that object whatever its motion (the recreation's client, CombatSystem.cs, ShotTurn).
// [appearance, extract object, Rotation, degrees a second, AngleCorrection]; Rotation 0 means the object has none and the picture stays still.
const NONE = 0;
// The drawing's `rotationOffsetDegrees` is AngleCorrection x 45 where our grid is the sheet cell unturned. Genji and Kaguya rows carry undefined and are not compared.
// Grids drawn turned, with the reason:
const TURNED: Readonly<Record<string, readonly [number, string]>> = {
  "umi-marker": [0, "a harmless round disc that never turns with its heading (rotatesWithHeading: false), so the cell's own turn would show nothing"],
  "miko-warning-100": [270, "the warning's triangle is turned by 180 degrees in its appearance, because the engine keeps one heading for both stages (sheets/miko.md, the warning)"],
};
const SPINS: readonly (readonly [string, string, number, number | undefined, number | undefined])[] = [
  ["umi-foxfire", "MV Flame Spear", NONE, undefined, 1],
  ["umi-foxfire-80", "MV Flame Spear", NONE, undefined, 1],
  ["umi-foxfire-90", "MV Flame Spear", NONE, undefined, 1],
  ["umi-cage", "MV Flame Wave", NONE, undefined, 1],
  ["umi-cage-small", "MV Flame Wave", NONE, undefined, 1],
  ["umi-cage-90", "MV Flame Wave", NONE, undefined, 1],
  ["umi-marker", "MV Spirit Projectile", NONE, undefined, -2],
  ["umi-rain", "MV Spirit Projectile", NONE, undefined, -2],
  ["umi-rain-small", "MV Spirit Projectile", NONE, undefined, -2],
  ["umi-mine", "MV Flame Vortex", 360, 159, 0],
  ["umi-fourway", "MV Flame Bolt", NONE, undefined, 1],
  ["umi-curse", "MV Firework Trail", NONE, undefined, 1],
  ["umi-curse-180", "MV Firework Trail", NONE, undefined, 1],
  ["umi-wall", "MV Flame Twirl", 240, 239, 0],
  ["umi-wall-110", "MV Flame Twirl", 240, 239, 0],
  ["umi-star", "MV Firework Vortex", 360, 159, 0],
  ["umi-star-125", "MV Firework Vortex", 360, 159, 0],
  ["umi-scythe", "MV Flame Scythe", 240, 239, 0],
  ["miko-petal", "MV Large Cherry Petal", NONE, undefined, 1],
  ["miko-cherry-petal-100", "MV Large Cherry Petal", NONE, undefined, 1],
  ["miko-cherry-petal-110", "MV Large Cherry Petal", NONE, undefined, 1],
  ["miko-cherry-petal-130", "MV Large Cherry Petal", NONE, undefined, 1],
  ["miko-bolt", "MV Flower Bolt", NONE, undefined, 1],
  ["miko-bolt-90", "MV Flower Bolt", NONE, undefined, 1],
  ["miko-bolt-80", "MV Flower Bolt", NONE, undefined, 1],
  ["miko-leaf", "MV Leaf Scythe", 240, 239, 0],
  ["miko-petal-small-100", "MV Small Petal", 720, 80, 1],
  ["miko-petal-small-90", "MV Small Petal", 720, 80, 1],
  ["miko-petal-small-75", "MV Small Petal", 720, 80, 1],
  ["miko-petal-scythe-80", "MV Petal Scythe", 240, 239, 0],
  ["miko-petal-scythe-85", "MV Petal Scythe", 240, 239, 0],
  ["miko-petal-scythe-90", "MV Petal Scythe", 240, 239, 0],
  ["miko-petal-scythe-100", "MV Petal Scythe", 240, 239, 0],
  ["miko-flower-star-110", "MV Flower Star", 360, 159, 0],
  ["miko-flower-star-120", "MV Flower Star", 360, 159, 0],
  ["miko-flower-star-variant-90", "MV Flower Star Variant", 360, 159, 0],
  ["miko-flower-star-variant-100", "MV Flower Star Variant", 360, 159, 0],
  ["miko-petal-bolt-110", "MV Petal Bolt", NONE, undefined, 1],
  ["miko-petal-bolt-120", "MV Petal Bolt", NONE, undefined, 1],
  ["miko-petal-spike-100", "MV Petal Spike", NONE, undefined, 1],
  ["miko-petal-spike-120", "MV Petal Spike", NONE, undefined, 1],
  ["miko-autumn-leaves-100", "MV Autumn Leaves", 1080, 53, 1],
  ["miko-autumn-leaves-110", "MV Autumn Leaves", 1080, 53, 1],
  ["miko-warning-100", "MV Warning Projectile", NONE, undefined, 2],
  ["miko-warning-150", "MV Warning Projectile", NONE, undefined, 2],
  ["miko-warning-180", "MV Warning Projectile", NONE, undefined, 2],
  // Moonlight Village's other two bosses carry the same rule.
  ["kaguya-static-ball-85", "MV Static Ball", 360, 159, undefined],
  ["kaguya-static-ball-90", "MV Static Ball", 360, 159, undefined],
  ["kaguya-static-ball-100", "MV Static Ball", 360, 159, undefined],
  ["kaguya-static-ball-110", "MV Static Ball", 360, 159, undefined],
  ["kaguya-static-ball-120", "MV Static Ball", 360, 159, undefined],
  ["kaguya-static-ball-140", "MV Static Ball", 360, 159, undefined],
  ["kaguya-small-static-ball-100", "MV Small Static Ball", 240, 239, undefined],
  ["genji-water-twirl-90", "MV Water Twirl", 150, 382, undefined],
  ["genji-water-twirl-100", "MV Water Twirl", 150, 382, undefined],
  ["genji-water-twirl-110", "MV Water Twirl", 150, 382, undefined],
  ["genji-water-spinner-100", "MV Water Spinner", 180, 318, undefined],
  ["genji-water-spinner-110", "MV Water Spinner", 180, 318, undefined],
  ["genji-bubble-70", "MV Bubble", 360, 159, undefined],
  ["genji-bubble-80", "MV Bubble", 360, 159, undefined],
  ["genji-bubble-87", "MV Bubble", 360, 159, undefined],
  ["genji-bubble-94", "MV Bubble", 360, 159, undefined],
  ["genji-water-scythe-105", "MV Water Scythe", 240, 239, undefined],
  ["genji-water-scythe-110", "MV Water Scythe", 240, 239, undefined],
];

test.each(SPINS)("%s (%s, Rotation %i) turns %s degrees a second", (appearance, _object, rotation, degrees, angleCorrection) => {
  expect(AUTHORED_APPEARANCES.appearances[appearance]!.spinDegreesPerSecond).toBe(degrees);
  if (rotation !== NONE) expect(Math.round(57295.78 / rotation)).toBe(degrees);
  if (angleCorrection !== undefined)
    expect(AUTHORED_APPEARANCES.appearances[appearance]!.rotationOffsetDegrees ?? 0, "rotationOffsetDegrees").toBe(TURNED[appearance]?.[0] ?? angleCorrection * 45);
});

test("no projectile carries a motion spin: the turn belongs to the drawing", () => {
  for (const [id, projectile] of Object.entries(projectilesData.projectiles))
    expect("spinDegreesPerSecond" in ((projectile as { motion?: object }).motion ?? {}), id).toBe(false);
});
