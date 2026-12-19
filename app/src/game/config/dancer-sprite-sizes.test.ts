import { expect, test } from "vitest";
import appearances from "../data/projectile-appearances.json";

// "Sprite Sizes" rule 6 of docs/exalted-sanctum/moonlight-village-plan.md. Each row: appearance, sheet (8 for 8x8, 16 for 16x16), and the `Size` of the shot in the object XML (typed from the dancers' sheets).
const SHEET_NUMERATOR = { 8: 1057, 16: 2079 } as const;
const SIZES: readonly (readonly [string, 8 | 16, number])[] = [
  ["miko-petal-small-100", 8, 100],
  ["miko-petal-small-90", 8, 90],
  ["miko-petal-small-75", 8, 75],
  ["miko-petal-scythe-80", 8, 80],
  ["miko-petal-scythe-85", 8, 85],
  ["miko-petal-scythe-90", 8, 90],
  ["miko-petal-scythe-100", 8, 100],
  ["miko-flower-star-110", 8, 110],
  ["miko-flower-star-120", 8, 120],
  ["miko-flower-star-variant-90", 8, 90],
  ["miko-flower-star-variant-100", 8, 100],
  ["miko-petal-bolt-110", 8, 110],
  ["miko-petal-bolt-120", 8, 120],
  ["miko-petal-spike-100", 8, 100],
  ["miko-petal-spike-120", 8, 120],
  ["miko-cherry-petal-100", 16, 100],
  ["miko-cherry-petal-110", 16, 110],
  ["miko-cherry-petal-130", 16, 130],
  ["miko-autumn-leaves-100", 8, 100],
  ["miko-autumn-leaves-110", 8, 110],
  ["miko-warning-100", 16, 100],
  ["miko-warning-150", 16, 150],
  ["miko-warning-180", 16, 180],
  ["kaguya-white-sonic-boom-120", 16, 120],
  ["kaguya-white-sonic-boom-140", 16, 140],
  ["kaguya-white-sonic-boom-150", 16, 150],
  ["kaguya-white-sonic-boom-180", 16, 180],
  ["kaguya-static-ball-85", 8, 85],
  ["kaguya-static-ball-90", 8, 90],
  ["kaguya-static-ball-100", 8, 100],
  ["kaguya-static-ball-110", 8, 110],
  ["kaguya-static-ball-120", 8, 120],
  ["kaguya-static-ball-140", 8, 140],
  ["kaguya-lightning-spike-80", 8, 80],
  ["kaguya-lightning-spike-90", 8, 90],
  ["kaguya-lightning-spike-100", 8, 100],
  ["kaguya-lightning-spike-120", 8, 120],
  ["kaguya-gold-sonic-boom-110", 16, 110],
  ["kaguya-gold-sonic-boom-115", 16, 115],
  ["kaguya-gold-sonic-boom-120", 16, 120],
  ["kaguya-gold-sonic-boom-140", 16, 140],
  ["kaguya-electric-spike-90", 8, 90],
  ["kaguya-electric-spike-120", 8, 120],
  ["kaguya-warning-150", 16, 150],
  ["kaguya-warning-160", 16, 160],
  ["kaguya-warning-180", 16, 180],
  ["kaguya-warning-200", 16, 200],
  ["kaguya-long-lightning-90", 8, 90],
  ["kaguya-long-lightning-100", 8, 100],
  ["kaguya-long-lightning-110", 8, 110],
  ["kaguya-warning-variant-120", 16, 120],
  ["kaguya-short-lightning-100", 8, 100],
  ["kaguya-small-static-ball-100", 8, 100],
  ["genji-water-bolt-100", 8, 100],
  ["genji-water-bolt-110", 8, 110],
  ["genji-wave-120", 16, 120],
  ["genji-water-twirl-80", 8, 80],
  ["genji-water-twirl-90", 8, 90],
  ["genji-water-twirl-95", 8, 95],
  ["genji-water-twirl-100", 8, 100],
  ["genji-water-twirl-105", 8, 105],
  ["genji-water-twirl-110", 8, 110],
  ["genji-water-spinner-100", 8, 100],
  ["genji-water-spinner-110", 8, 110],
  ["genji-bubble-70", 8, 70],
  ["genji-bubble-80", 8, 80],
  ["genji-bubble-85", 8, 85],
  ["genji-bubble-87", 8, 87],
  ["genji-bubble-94", 8, 94],
  ["genji-bubble-95", 8, 95],
  ["genji-bolt-variant-140", 16, 140],
  ["genji-bolt-variant-150", 16, 150],
  ["genji-bolt-variant-160", 16, 160],
  ["genji-bolt-variant-180", 16, 180],
  ["genji-warning-120", 16, 120],
  ["genji-warning-150", 16, 150],
  ["genji-warning-170", 16, 170],
  ["genji-rain-drop-75", 8, 75],
  ["genji-rain-drop-90", 8, 90],
  ["genji-rain-drop-105", 8, 105],
  ["genji-water-scythe-105", 8, 105],
  ["genji-water-scythe-110", 8, 110],
  ["genji-small-water-bolt-90", 8, 90],
  ["genji-ice-shard-105", 8, 105],
];

test.each(SIZES)("%s draws %i-sheet Size %i at 1057 or 2079 divided by Size, within 1%%", (id, sheet, size) => {
  const entry = (appearances.appearances as unknown as Record<string, { pixelsPerTile: number }>)[id];
  expect(entry, `${id} exists`).toBeDefined();
  const expected = SHEET_NUMERATOR[sheet] / size;
  expect(Math.abs(entry.pixelsPerTile - expected) / expected).toBeLessThan(0.01);
});

test("every added dancer appearance is in the table", () => {
  const listed = new Set(SIZES.map(([id]) => id));
  const added = Object.keys(appearances.appearances).filter((id) => /^(miko|kaguya|genji)-.*-\d+$/.test(id) && !/^miko-bolt-(80|90)$/.test(id));
  expect(added.filter((id) => !listed.has(id))).toEqual([]);
  expect(listed.size).toBe(84);
});
