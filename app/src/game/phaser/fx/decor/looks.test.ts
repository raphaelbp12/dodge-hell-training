import { expect, it } from "vitest";
import pixelArt from "../../../../ui/art/pixel-art.json";
import { ENCOUNTER_CONFIGS } from "../../../config/encounter";
import { FALLBACK_LOOK, LOOKS, lookOf } from "./looks";

const enemyFiles = import.meta.glob<{ drawAs?: string; health?: object; phases: { strikeClockMultiplier?: number }[]; body: { widthTiles: number; heightTiles: number; offsetYTiles?: number } }>("../../../data/enemies/*.json", {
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

it("dresses the Wanderer and the Lamp with their own looks", () => {
  expect(lookOf("orrery-wanderer").kind).toBe("planet");
  expect(lookOf("orrery-lamp").kind).toBe("lamp");
  expect(lookOf("orrery-star").kind).toBe("none");
});

it("dresses the Furnace with its own look, not the shadow-only fallback", () => {
  expect(lookOf("foundry-furnace").kind).toBe("furnace");
});

it("dresses the signal lamp and the wagon with their own looks, and hides the post", () => {
  expect(lookOf("switchyard-signal").kind).toBe("signal");
  expect(lookOf("switchyard-wagon").kind).toBe("wagon");
  expect(lookOf("switchyard-post").kind).toBe("none");
});

it("draws only the Umi boss; controller and lantern anchor are hidden", () => {
  expect(lookOf("umi-boss").sprite).toBeDefined();
  expect(lookOf("umi-lantern").kind).toBe("none");
  expect(lookOf("umi-controller").kind).toBe("none");
});

// A sprite hides the hitbox polygon, so it must cover it: a sword aimed at what is drawn has to reach the boss.
const sprites = Object.entries(LOOKS).flatMap(([id, { sprite }]) => (sprite ? [{ id, ...sprite }] : []));

it("draws the boss of every fight as a sprite", () => {
  expect(new Set(sprites.map((sprite) => sprite.art)).size).toBe(14);
});

it("draws Dancer Miko as the sprite of her boss card, with her feet half a tile below her position, and hides her lantern anchor", () => {
  expect(lookOf("miko-dancer").sprite).toMatchObject({ art: "dancer-miko" });
  expect(lookOf("miko-dancer").sprite!.cellsPerTile).toBeCloseTo(1000 / 140, 6);
  expect(enemyFiles["../../../data/enemies/miko-dancer.json"]!.health).toBeUndefined();
  expect(lookOf("miko-lantern").kind).toBe("none");
});

// The owner's rule "always follow the extracted data": these fights' struck area is exactly the extract's 2.0 x 2.0 tiles
// (CustomHitbox scale 2.0) centred on the enemy's position, so their body is that and not "a little smaller than the sprite".
// Each one is checked whatever its sprite's positionShare.
const struckAreaFromSource = ["dancer-miko", "drummer-kaguya", "sage-genji"].flatMap((encounter) =>
  encounter in ENCOUNTER_CONFIGS ? [{ encounter, id: ENCOUNTER_CONFIGS[encounter]!.primaryArchetypeId }] : [],
);
const fromSource = new Set(struckAreaFromSource.map(({ id }) => id));

// The client draws a character's feet on its position and a shot 0.5 tiles above its point; ours are on the point, so the
// feet of a boss of the table (and of Umi) stand 0.5 tiles below its position.
it.each([...struckAreaFromSource.map(({ id }) => id), "umi-boss"])("the feet of %s stand half a tile below its position", (id) => {
  const { art, cellsPerTile, positionShare } = lookOf(id).sprite!;
  const rows = (pixelArt as Record<string, { rows: string[] }>)[art]!.rows.length;
  expect(1 - positionShare, id).toBeCloseTo((0.5 * cellsPerTile) / rows, 9);
});

it("scales Dancer Miko at 1000 / Size and Kitsune Umi at its original's 16 cells in 2.08 tiles", () => {
  expect(lookOf("miko-dancer").sprite).toMatchObject({ positionShare: expect.closeTo(0.777, 3) });
  expect(lookOf("umi-boss").sprite).toMatchObject({ cellsPerTile: expect.closeTo(8.173, 3), positionShare: expect.closeTo(0.76, 3) });
});

it("has the Dancer Miko encounter in the struck-area table", () => {
  expect(struckAreaFromSource.map(({ encounter }) => encounter)).toContain("dancer-miko");
});

it.each(struckAreaFromSource)("the body of $encounter is exactly the extract's 2.0 x 2.0 tiles, without an offset", ({ id }) => {
  const { body } = enemyFiles[`../../../data/enemies/${id}.json`]!;
  expect([body.widthTiles, body.heightTiles, body.offsetYTiles ?? 0]).toEqual([2, 2, 0]);
});

it.each(sprites.filter((sprite) => sprite.positionShare === 0.5 && !fromSource.has(sprite.id)))("the sprite of $id exists and is as large as its hitbox, or a little larger", ({ id, art, cellsPerTile }) => {
  const { rows } = (pixelArt as Record<string, { rows: string[] }>)[art]!;
  const { body } = enemyFiles[`../../../data/enemies/${id}.json`]!;
  for (const [cells, tiles] of [[rows[0]!.length, body.widthTiles], [rows.length, body.heightTiles]]) {
    expect(cells / cellsPerTile).toBeGreaterThan(tiles - 0.001);
    expect(cells / cellsPerTile).toBeLessThanOrEqual(tiles * 1.35);
  }
});

it("centres the sprite of every boss that can be struck on its hit area, so the size check above covers it", () => {
  for (const { id, positionShare } of sprites) {
    const { health, phases } = enemyFiles[`../../../data/enemies/${id}.json`]!;
    const struck = health !== undefined || phases.some((phase) => phase.strikeClockMultiplier !== undefined);
    // The three dancers and Umi are the exceptions (the struck-area test above proves each dancer): the extract strikes them at their position, near their feet, and draws them above it.
    if (struck && id !== "umi-boss" && !fromSource.has(id)) expect(positionShare, `${id}: move the hit area with body.offsetYTiles, not the sprite with positionShare`).toBe(0.5);
  }
});

it("falls back to a plain shadow for an unknown archetype", () => {
  expect(lookOf("not-an-archetype")).toBe(FALLBACK_LOOK);
  expect(FALLBACK_LOOK.kind).toBe("generic");
});
