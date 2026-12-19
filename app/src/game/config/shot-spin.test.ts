import { expect, test } from "vitest";
import { AUTHORED_APPEARANCES } from "./data";
import projectilesData from "../data/projectiles.json";

// The extract's `Rotation` is an element of the shot's drawing object, in milliseconds a radian: 57295.78 / Rotation degrees a second,
// clockwise, for every shot with that object whatever its motion (the recreation's client, CombatSystem.cs, ShotTurn).
// [appearance, extract object, Rotation, degrees a second, AngleCorrection]; Rotation 0 means the object has none and the picture stays still.
const NONE = 0;
// The drawing's `rotationOffsetDegrees` is AngleCorrection x 45 where our grid is the sheet cell unturned. Every Genji and Kaguya row is compared too; Rain Drop's AngleCorrection 7 is written -1 (315 degrees is -45).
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
  // Sage Genji and Drummer Kaguya: every appearance of both, the still ones too.
  ["kaguya-white-sonic-boom-120", "MV White Sonic Boom", NONE, undefined, 1],
  ["kaguya-white-sonic-boom-140", "MV White Sonic Boom", NONE, undefined, 1],
  ["kaguya-white-sonic-boom-150", "MV White Sonic Boom", NONE, undefined, 1],
  ["kaguya-white-sonic-boom-180", "MV White Sonic Boom", NONE, undefined, 1],
  ["kaguya-static-ball-85", "MV Static Ball", 360, 159, 0],
  ["kaguya-static-ball-90", "MV Static Ball", 360, 159, 0],
  ["kaguya-static-ball-100", "MV Static Ball", 360, 159, 0],
  ["kaguya-static-ball-110", "MV Static Ball", 360, 159, 0],
  ["kaguya-static-ball-120", "MV Static Ball", 360, 159, 0],
  ["kaguya-lightning-spike-80", "MV Lightning Spike", NONE, undefined, 1],
  ["kaguya-lightning-spike-90", "MV Lightning Spike", NONE, undefined, 1],
  ["kaguya-lightning-spike-100", "MV Lightning Spike", NONE, undefined, 1],
  ["kaguya-lightning-spike-120", "MV Lightning Spike", NONE, undefined, 1],
  ["kaguya-gold-sonic-boom-110", "MV Gold Sonic Boom", NONE, undefined, 1],
  ["kaguya-gold-sonic-boom-115", "MV Gold Sonic Boom", NONE, undefined, 1],
  ["kaguya-gold-sonic-boom-120", "MV Gold Sonic Boom", NONE, undefined, 1],
  ["kaguya-gold-sonic-boom-140", "MV Gold Sonic Boom", NONE, undefined, 1],
  ["kaguya-electric-spike-90", "MV Electric Spike", NONE, undefined, 1],
  ["kaguya-electric-spike-120", "MV Electric Spike", NONE, undefined, 1],
  ["kaguya-warning-150", "MV Warning Projectile", NONE, undefined, 2],
  ["kaguya-warning-160", "MV Warning Projectile", NONE, undefined, 2],
  ["kaguya-warning-180", "MV Warning Projectile", NONE, undefined, 2],
  ["kaguya-warning-200", "MV Warning Projectile", NONE, undefined, 2],
  ["kaguya-long-lightning-90", "MV Long Lightning", NONE, undefined, 1],
  ["kaguya-long-lightning-100", "MV Long Lightning", NONE, undefined, 1],
  ["kaguya-long-lightning-110", "MV Long Lightning", NONE, undefined, 1],
  ["kaguya-warning-variant-120", "MV Warning Projectile Variant", NONE, undefined, 0],
  ["kaguya-short-lightning-100", "MV Short Lightning", NONE, undefined, 1],
  ["kaguya-small-static-ball-100", "MV Small Static Ball", 240, 239, 0],
  ["genji-water-bolt-100", "MV Water Bolt", NONE, undefined, 1],
  ["genji-water-bolt-110", "MV Water Bolt", NONE, undefined, 1],
  ["genji-wave-120", "MV Wave", NONE, undefined, 1],
  ["genji-water-twirl-80", "MV Water Twirl", 150, 382, 0],
  ["genji-water-twirl-90", "MV Water Twirl", 150, 382, 0],
  ["genji-water-twirl-95", "MV Water Twirl", 150, 382, 0],
  ["genji-water-twirl-100", "MV Water Twirl", 150, 382, 0],
  ["genji-water-twirl-105", "MV Water Twirl", 150, 382, 0],
  ["genji-water-twirl-110", "MV Water Twirl", 150, 382, 0],
  ["genji-water-spinner-100", "MV Water Spinner", 180, 318, 0],
  ["genji-water-spinner-110", "MV Water Spinner", 180, 318, 0],
  ["genji-bubble-70", "MV Bubble", 360, 159, 0],
  ["genji-bubble-80", "MV Bubble", 360, 159, 0],
  ["genji-bubble-85", "MV Bubble", 360, 159, 0],
  ["genji-bubble-87", "MV Bubble", 360, 159, 0],
  ["genji-bubble-94", "MV Bubble", 360, 159, 0],
  ["genji-bubble-95", "MV Bubble", 360, 159, 0],
  ["genji-bolt-variant-140", "MV Water Bolt Variant", NONE, undefined, 0],
  ["genji-bolt-variant-150", "MV Water Bolt Variant", NONE, undefined, 0],
  ["genji-bolt-variant-160", "MV Water Bolt Variant", NONE, undefined, 0],
  ["genji-bolt-variant-180", "MV Water Bolt Variant", NONE, undefined, 0],
  ["genji-warning-120", "MV Warning Projectile", NONE, undefined, 2],
  ["genji-warning-150", "MV Warning Projectile", NONE, undefined, 2],
  ["genji-warning-170", "MV Warning Projectile", NONE, undefined, 2],
  ["genji-rain-drop-75", "MV Rain Drop", NONE, undefined, -1],
  ["genji-rain-drop-90", "MV Rain Drop", NONE, undefined, -1],
  ["genji-rain-drop-105", "MV Rain Drop", NONE, undefined, -1],
  ["genji-water-scythe-105", "MV Water Scythe", 240, 239, 0],
  ["genji-water-scythe-110", "MV Water Scythe", 240, 239, 0],
  ["genji-small-water-bolt-90", "MV Small Water Bolt", NONE, undefined, 1],
  ["genji-ice-shard-105", "MV Ice Shard", NONE, undefined, 1],
];

test.each(SPINS)("%s (%s, Rotation %i) turns %s degrees a second", (appearance, _object, rotation, degrees, angleCorrection) => {
  expect(AUTHORED_APPEARANCES.appearances[appearance]!.spinDegreesPerSecond).toBe(degrees);
  if (rotation !== NONE) expect(Math.round(57295.78 / rotation)).toBe(degrees);
  if (angleCorrection !== undefined)
    expect(AUTHORED_APPEARANCES.appearances[appearance]!.rotationOffsetDegrees ?? 0, "rotationOffsetDegrees").toBe(TURNED[appearance]?.[0] ?? angleCorrection * 45);
});

test("every Genji and Kaguya appearance is in the table, the still ones too", () => {
  const listed = new Set(SPINS.map(([id]) => id));
  const all = Object.keys(AUTHORED_APPEARANCES.appearances).filter((id) => /^(genji|kaguya)-/.test(id));
  // Our own strike markers have no extract object.
  expect(all.filter((id) => !listed.has(id) && !id.startsWith("kaguya-strike-"))).toEqual([]);
});

test("no projectile carries a motion spin: the turn belongs to the drawing", () => {
  for (const [id, projectile] of Object.entries(projectilesData.projectiles))
    expect("spinDegreesPerSecond" in ((projectile as { motion?: object }).motion ?? {}), id).toBe(false);
});
