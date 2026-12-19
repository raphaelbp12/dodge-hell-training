import { expect, test } from "vitest";
import { AUTHORED_APPEARANCES } from "./data";
import projectilesData from "../data/projectiles.json";

// The extract's `Rotation` is an element of the shot's drawing object, in milliseconds a radian: 57295.78 / Rotation degrees a second,
// clockwise, for every shot with that object whatever its motion (the recreation's client, CombatSystem.cs, ShotTurn).
// [appearance, extract object, Rotation, degrees a second]; Rotation 0 means the object has none and the picture stays still.
const NONE = 0;
const SPINS: readonly (readonly [string, string, number, number | undefined])[] = [
  ["umi-foxfire", "MV Flame Spear", NONE, undefined],
  ["umi-foxfire-80", "MV Flame Spear", NONE, undefined],
  ["umi-foxfire-90", "MV Flame Spear", NONE, undefined],
  ["umi-cage", "MV Flame Wave", NONE, undefined],
  ["umi-cage-small", "MV Flame Wave", NONE, undefined],
  ["umi-cage-90", "MV Flame Wave", NONE, undefined],
  ["umi-marker", "MV Spirit Projectile", NONE, undefined],
  ["umi-rain", "MV Spirit Projectile", NONE, undefined],
  ["umi-rain-small", "MV Spirit Projectile", NONE, undefined],
  ["umi-mine", "MV Flame Vortex", 360, 159],
  ["umi-fourway", "MV Flame Bolt", NONE, undefined],
  ["umi-curse", "MV Firework Trail", NONE, undefined],
  ["umi-curse-180", "MV Firework Trail", NONE, undefined],
  ["umi-wall", "MV Flame Twirl", 240, 239],
  ["umi-wall-110", "MV Flame Twirl", 240, 239],
  ["umi-star", "MV Firework Vortex", 360, 159],
  ["umi-star-125", "MV Firework Vortex", 360, 159],
  ["umi-scythe", "MV Flame Scythe", 240, 239],
  ["miko-petal", "MV Large Cherry Petal", NONE, undefined],
  ["miko-cherry-petal-100", "MV Large Cherry Petal", NONE, undefined],
  ["miko-cherry-petal-110", "MV Large Cherry Petal", NONE, undefined],
  ["miko-cherry-petal-130", "MV Large Cherry Petal", NONE, undefined],
  ["miko-bolt", "MV Flower Bolt", NONE, undefined],
  ["miko-bolt-90", "MV Flower Bolt", NONE, undefined],
  ["miko-bolt-80", "MV Flower Bolt", NONE, undefined],
  ["miko-leaf", "MV Leaf Scythe", 240, 239],
  ["miko-petal-small-100", "MV Small Petal", 720, 80],
  ["miko-petal-small-90", "MV Small Petal", 720, 80],
  ["miko-petal-small-75", "MV Small Petal", 720, 80],
  ["miko-petal-scythe-80", "MV Petal Scythe", 240, 239],
  ["miko-petal-scythe-85", "MV Petal Scythe", 240, 239],
  ["miko-petal-scythe-90", "MV Petal Scythe", 240, 239],
  ["miko-petal-scythe-100", "MV Petal Scythe", 240, 239],
  ["miko-flower-star-110", "MV Flower Star", 360, 159],
  ["miko-flower-star-120", "MV Flower Star", 360, 159],
  ["miko-flower-star-variant-90", "MV Flower Star Variant", 360, 159],
  ["miko-flower-star-variant-100", "MV Flower Star Variant", 360, 159],
  ["miko-petal-bolt-110", "MV Petal Bolt", NONE, undefined],
  ["miko-petal-bolt-120", "MV Petal Bolt", NONE, undefined],
  ["miko-petal-spike-100", "MV Petal Spike", NONE, undefined],
  ["miko-petal-spike-120", "MV Petal Spike", NONE, undefined],
  ["miko-autumn-leaves-100", "MV Autumn Leaves", 1080, 53],
  ["miko-autumn-leaves-110", "MV Autumn Leaves", 1080, 53],
  ["miko-warning-100", "MV Warning Projectile", NONE, undefined],
  ["miko-warning-150", "MV Warning Projectile", NONE, undefined],
  ["miko-warning-180", "MV Warning Projectile", NONE, undefined],
  // Moonlight Village's other two bosses carry the same rule.
  ["kaguya-static-ball-85", "MV Static Ball", 360, 159],
  ["kaguya-static-ball-90", "MV Static Ball", 360, 159],
  ["kaguya-static-ball-100", "MV Static Ball", 360, 159],
  ["kaguya-static-ball-110", "MV Static Ball", 360, 159],
  ["kaguya-static-ball-120", "MV Static Ball", 360, 159],
  ["kaguya-static-ball-140", "MV Static Ball", 360, 159],
  ["kaguya-small-static-ball-100", "MV Small Static Ball", 240, 239],
  ["genji-water-twirl-90", "MV Water Twirl", 150, 382],
  ["genji-water-twirl-100", "MV Water Twirl", 150, 382],
  ["genji-water-twirl-110", "MV Water Twirl", 150, 382],
  ["genji-water-spinner-100", "MV Water Spinner", 180, 318],
  ["genji-water-spinner-110", "MV Water Spinner", 180, 318],
  ["genji-bubble-70", "MV Bubble", 360, 159],
  ["genji-bubble-80", "MV Bubble", 360, 159],
  ["genji-bubble-87", "MV Bubble", 360, 159],
  ["genji-bubble-94", "MV Bubble", 360, 159],
  ["genji-water-scythe-105", "MV Water Scythe", 240, 239],
  ["genji-water-scythe-110", "MV Water Scythe", 240, 239],
];

test.each(SPINS)("%s (%s, Rotation %i) turns %s degrees a second", (appearance, _object, rotation, degrees) => {
  expect(AUTHORED_APPEARANCES.appearances[appearance]!.spinDegreesPerSecond).toBe(degrees);
  if (rotation !== NONE) expect(Math.round(57295.78 / rotation)).toBe(degrees);
});

test("no projectile carries a motion spin: the turn belongs to the drawing", () => {
  for (const [id, projectile] of Object.entries(projectilesData.projectiles))
    expect("spinDegreesPerSecond" in ((projectile as { motion?: object }).motion ?? {}), id).toBe(false);
});
