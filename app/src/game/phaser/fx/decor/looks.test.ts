import { expect, it } from "vitest";
import pixelArt from "../../../../ui/art/pixel-art.json";
import { FALLBACK_LOOK, LOOKS, lookOf } from "./looks";

const enemyFiles = import.meta.glob<{ drawAs?: string; health?: object; phases: { strikeClockMultiplier?: number }[]; body: { widthTiles: number; heightTiles: number } }>("../../../data/enemies/*.json", {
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
  expect(new Set(sprites.map((sprite) => sprite.art)).size).toBe(13);
});

it("draws Dancer Miko as the sprite of her boss card, centred on her 2 x 2 hit area (offset 0.79 tiles up, MV-11), and hides her lantern anchor", () => {
  expect(lookOf("miko-dancer").sprite).toMatchObject({ art: "dancer-miko", cellsPerTile: 7.27, positionShare: 0.5 });
  expect(enemyFiles["../../../data/enemies/miko-dancer.json"]!.body).toMatchObject({ widthTiles: 2, heightTiles: 2, offsetYTiles: -0.79 });
  expect(enemyFiles["../../../data/enemies/miko-dancer.json"]!.health).toBeUndefined();
  expect(lookOf("miko-lantern").kind).toBe("none");
});

it.each(sprites.filter((sprite) => sprite.positionShare === 0.5))("the sprite of $id exists and is as large as its hitbox, or a little larger", ({ id, art, cellsPerTile }) => {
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
    // Genji's hit area is the extract's 2 x 2 centred on his position, so his sprite sits lower (see his line in looks.ts).
    if (struck && id !== "genji-sage") expect(positionShare, `${id}: move the hit area with body.offsetYTiles, not the sprite with positionShare`).toBe(0.5);
  }
});

it("falls back to a plain shadow for an unknown archetype", () => {
  expect(lookOf("not-an-archetype")).toBe(FALLBACK_LOOK);
  expect(FALLBACK_LOOK.kind).toBe("generic");
});
