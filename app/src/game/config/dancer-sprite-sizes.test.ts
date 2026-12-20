import { expect, test } from "vitest";
import appearances from "../data/projectile-appearances.json";

// "Sprite Sizes" rule 6 of docs/exalted-sanctum/moonlight-village-plan.md. Each row: appearance, sheet (8 for 8x8, 16 for 16x16), the `Size` of a shot that uses it, the drawing's object (its `File` is the sheet), and that shot's object and projectile id, all in the object XML, so a reader can check a row there: `<Object id=shooter><Projectile id=n>` has `ObjectId` and `Size`.
const SHEET_NUMERATOR = { 8: 1000, 16: 2000 } as const;
const SIZES: readonly (readonly [string, 8 | 16, number, string, string, number])[] = [
  ["miko-petal", 16, 140, "MV Large Cherry Petal", "MV Dancer Miko", 28],
  ["miko-bolt", 8, 100, "MV Flower Bolt", "MV Pattern Helper A", 32],
  ["miko-bolt-90", 8, 90, "MV Flower Bolt", "MV Pattern Helper A", 34],
  ["miko-bolt-80", 8, 80, "MV Flower Bolt", "MV Pattern Helper A", 36],
  ["miko-leaf", 8, 90, "MV Leaf Scythe", "MV Pattern Helper 2", 16],
  ["miko-petal-small-100", 8, 100, "MV Small Petal", "MV Dancer Miko", 7],
  ["miko-petal-small-90", 8, 90, "MV Small Petal", "MV Dancer Miko", 11],
  ["miko-petal-small-75", 8, 75, "MV Small Petal", "MV Pattern Helper 1", 15],
  ["miko-petal-scythe-80", 8, 80, "MV Petal Scythe", "MV Dancer Miko", 21],
  ["miko-petal-scythe-85", 8, 85, "MV Petal Scythe", "MV Dancer Miko", 25],
  ["miko-petal-scythe-90", 8, 90, "MV Petal Scythe", "MV Pattern Helper 1", 17],
  ["miko-petal-scythe-100", 8, 100, "MV Petal Scythe", "MV Pattern Helper 1", 23],
  ["miko-flower-star-110", 8, 110, "MV Flower Star", "MV Pattern Helper A", 38],
  ["miko-flower-star-120", 8, 120, "MV Flower Star", "MV Pattern Helper 1", 25],
  ["miko-flower-star-variant-90", 8, 90, "MV Flower Star Variant", "MV Dancer Miko", 23],
  ["miko-flower-star-variant-100", 8, 100, "MV Flower Star Variant", "MV Dancer Miko", 20],
  ["miko-petal-bolt-110", 8, 110, "MV Petal Bolt", "MV Dancer Miko", 26],
  ["miko-petal-bolt-120", 8, 120, "MV Petal Bolt", "MV Dancer Miko", 22],
  ["miko-petal-spike-100", 8, 100, "MV Petal Spike", "MV Dancer Miko", 27],
  ["miko-petal-spike-120", 8, 120, "MV Petal Spike", "MV Pattern Helper A", 24],
  ["miko-cherry-petal-100", 16, 100, "MV Large Cherry Petal", "MV Pattern Helper A", 22],
  ["miko-cherry-petal-110", 16, 110, "MV Large Cherry Petal", "MV Pattern Helper 1", 18],
  ["miko-cherry-petal-130", 16, 130, "MV Large Cherry Petal", "MV Pattern Helper 1", 14],
  ["miko-autumn-leaves-100", 8, 100, "MV Autumn Leaves", "MV Pattern Helper A", 21],
  ["miko-autumn-leaves-110", 8, 110, "MV Autumn Leaves", "MV Pattern Helper 1", 26],
  ["miko-warning-100", 16, 100, "MV Warning Projectile", "MV Dancer Miko", 19],
  ["miko-warning-150", 16, 150, "MV Warning Projectile", "MV Dancer Miko", 18],
  ["miko-warning-180", 16, 180, "MV Warning Projectile", "MV Pattern Helper A", 41],
  ["kaguya-white-sonic-boom-120", 16, 120, "MV White Sonic Boom", "MV Pattern Helper B", 2],
  ["kaguya-white-sonic-boom-140", 16, 140, "MV White Sonic Boom", "MV Pattern Helper A", 39],
  ["kaguya-white-sonic-boom-150", 16, 150, "MV White Sonic Boom", "MV Drummer Kaguya", 30],
  ["kaguya-white-sonic-boom-180", 16, 180, "MV White Sonic Boom", "MV Drummer Kaguya", 0],
  ["kaguya-static-ball-85", 8, 85, "MV Static Ball", "MV Pattern Helper 4", 8],
  ["kaguya-static-ball-90", 8, 90, "MV Static Ball", "MV Pattern Helper A", 29],
  ["kaguya-static-ball-100", 8, 100, "MV Static Ball", "MV Drummer Kaguya", 2],
  ["kaguya-static-ball-110", 8, 110, "MV Static Ball", "MV Pattern Helper 2", 13],
  ["kaguya-static-ball-120", 8, 120, "MV Static Ball", "MV Drummer Kaguya", 8],
  ["kaguya-lightning-spike-80", 8, 80, "MV Lightning Spike", "MV Pattern Helper 1", 12],
  ["kaguya-lightning-spike-90", 8, 90, "MV Lightning Spike", "MV Pattern Helper 1", 11],
  ["kaguya-lightning-spike-100", 8, 100, "MV Lightning Spike", "MV Pattern Helper 1", 10],
  ["kaguya-lightning-spike-120", 8, 120, "MV Lightning Spike", "MV Drummer Kaguya", 4],
  ["kaguya-gold-sonic-boom-110", 16, 110, "MV Gold Sonic Boom", "MV Pattern Helper A", 12],
  ["kaguya-gold-sonic-boom-115", 16, 115, "MV Gold Sonic Boom", "MV Pattern Helper B", 10],
  ["kaguya-gold-sonic-boom-120", 16, 120, "MV Gold Sonic Boom", "MV Drummer Kaguya", 5],
  ["kaguya-gold-sonic-boom-140", 16, 140, "MV Gold Sonic Boom", "MV Pattern Helper 1", 7],
  ["kaguya-electric-spike-90", 8, 90, "MV Electric Spike", "MV Drummer Kaguya", 20],
  ["kaguya-electric-spike-120", 8, 120, "MV Electric Spike", "MV Pattern Helper 1", 6],
  ["kaguya-warning-150", 16, 150, "MV Warning Projectile", "MV Pattern Helper A", 17],
  ["kaguya-warning-160", 16, 160, "MV Warning Projectile", "MV Pattern Helper 1", 38],
  ["kaguya-warning-180", 16, 180, "MV Warning Projectile", "MV Pattern Helper A", 31],
  ["kaguya-warning-200", 16, 200, "MV Warning Projectile", "MV Drummer Kaguya", 29],
  ["kaguya-long-lightning-90", 8, 90, "MV Long Lightning", "MV Pattern Helper 2", 31],
  ["kaguya-long-lightning-100", 8, 100, "MV Long Lightning", "MV Pattern Helper 3", 19],
  ["kaguya-long-lightning-110", 8, 110, "MV Long Lightning", "MV Pattern Helper 1", 13],
  ["kaguya-warning-variant-120", 16, 120, "MV Warning Projectile Variant", "MV Pattern Helper 3", 20],
  ["kaguya-short-lightning-100", 8, 100, "MV Short Lightning", "MV Pattern Helper A", 13],
  ["kaguya-small-static-ball-100", 8, 100, "MV Small Static Ball", "MV Pattern Helper A", 28],
  ["genji-water-bolt-100", 8, 100, "MV Water Bolt", "MV Sage Genji", 3],
  ["genji-water-bolt-110", 8, 110, "MV Water Bolt", "MV Sage Genji", 2],
  ["genji-wave-120", 16, 120, "MV Wave", "MV Sage Genji", 6],
  ["genji-water-twirl-80", 8, 80, "MV Water Twirl", "MV Pattern Helper 1", 30],
  ["genji-water-twirl-90", 8, 90, "MV Water Twirl", "MV Pattern Helper 3", 14],
  ["genji-water-twirl-95", 8, 95, "MV Water Twirl", "MV Pattern Helper 1", 37],
  ["genji-water-twirl-100", 8, 100, "MV Water Twirl", "MV Pattern Helper 1", 2],
  ["genji-water-twirl-105", 8, 105, "MV Water Twirl", "MV Pattern Helper 1", 28],
  ["genji-water-twirl-110", 8, 110, "MV Water Twirl", "MV Sage Genji", 7],
  ["genji-water-spinner-100", 8, 100, "MV Water Spinner", "MV Sage Genji", 8],
  ["genji-water-spinner-110", 8, 110, "MV Water Spinner", "MV Pattern Helper 3", 33],
  ["genji-bubble-70", 8, 70, "MV Bubble", "MV Pattern Helper 3", 6],
  ["genji-bubble-80", 8, 80, "MV Bubble", "MV Sage Genji", 10],
  ["genji-bubble-85", 8, 85, "MV Bubble", "MV Pattern Helper 2", 8],
  ["genji-bubble-87", 8, 87, "MV Bubble", "MV Pattern Helper 3", 15],
  ["genji-bubble-94", 8, 94, "MV Bubble", "MV Pattern Helper 3", 16],
  ["genji-bubble-95", 8, 95, "MV Bubble", "MV Pattern Helper 2", 6],
  ["genji-bolt-variant-140", 16, 140, "MV Water Bolt Variant", "MV Pattern Helper 1", 19],
  ["genji-bolt-variant-150", 16, 150, "MV Water Bolt Variant", "MV Pattern Helper 4", 5],
  ["genji-bolt-variant-160", 16, 160, "MV Water Bolt Variant", "MV Pattern Helper 1", 20],
  ["genji-bolt-variant-180", 16, 180, "MV Water Bolt Variant", "MV Pattern Helper 1", 21],
  ["genji-warning-120", 16, 120, "MV Warning Projectile", "MV Pattern Helper 4", 9],
  ["genji-warning-150", 16, 150, "MV Warning Projectile", "MV Pattern Helper A", 40],
  ["genji-warning-170", 16, 170, "MV Warning Projectile", "MV Pattern Helper 1", 47],
  ["genji-rain-drop-75", 8, 75, "MV Rain Drop", "MV Pattern Helper 2", 14],
  ["genji-rain-drop-90", 8, 90, "MV Rain Drop", "MV Pattern Helper 2", 0],
  ["genji-rain-drop-105", 8, 105, "MV Rain Drop", "MV Pattern Helper 2", 15],
  ["genji-water-scythe-105", 8, 105, "MV Water Scythe", "MV Pattern Helper A", 2],
  ["genji-water-scythe-110", 8, 110, "MV Water Scythe", "MV Pattern Helper 4", 2],
  ["genji-small-water-bolt-90", 8, 90, "MV Small Water Bolt", "MV Pattern Helper A", 0],
  ["genji-ice-shard-105", 8, 105, "MV Ice Shard", "MV Pattern Helper A", 3],
];

test.each(SIZES)("%s draws %i-sheet Size %i at 1000 or 2000 divided by Size, within 1%%", (id, sheet, size) => {
  const entry = (appearances.appearances as unknown as Record<string, { pixelsPerTile: number }>)[id];
  expect(entry, `${id} exists`).toBeDefined();
  const expected = SHEET_NUMERATOR[sheet] / size;
  expect(Math.abs(entry.pixelsPerTile - expected) / expected).toBeLessThan(0.01);
});

test("every added dancer appearance is in the table", () => {
  const listed = new Set(SIZES.map(([id]) => id));
  const added = Object.keys(appearances.appearances).filter((id) => /^(miko|kaguya|genji)-.*-\d+$/.test(id));
  expect(added.filter((id) => !listed.has(id))).toEqual([]);
  expect(listed.size).toBe(88);
});
