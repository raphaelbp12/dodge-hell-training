import { expect, test } from "vitest";
import { bulletOf, encounterConfigOf } from "../config/encounter";
import { advanceShard, createShard, shardOverlapsPlayer } from "../simulation/projectiles";
import { shardSpriteRotation, shardSpriteTint } from "./shard-sprite";

test("a heading-turning sprite keeps its world heading and authored offset", () => {
  expect(shardSpriteRotation({}, 1.1, 0)).toBeCloseTo(1.1, 12);
  expect(
    shardSpriteRotation({ rotationOffsetDegrees: 45 }, 1.1, 0),
  ).toBeCloseTo(1.1 + Math.PI / 4, 12);
  expect(
    shardSpriteRotation({ rotatesWithHeading: true }, 1.1, 0.7),
  ).toBeCloseTo(1.1, 12);
});

test("a fixed-rotation sprite ignores its heading but stays upright under the camera", () => {
  for (const cameraRotation of [0, 0.7, Math.PI / 2, -2.4]) {
    expect(
      shardSpriteRotation({ rotatesWithHeading: false }, 1.1, cameraRotation),
    ).toBeCloseTo(-cameraRotation, 12);
    expect(
      shardSpriteRotation(
        { rotatesWithHeading: false, rotationOffsetDegrees: 45 },
        1.1,
        cameraRotation,
      ),
    ).toBeCloseTo(-cameraRotation + Math.PI / 4, 12);
  }
});

test("a tint cycle takes its colours in turn and starts again; without one the sprite keeps its own colours", () => {
  const tintCycle = { secondsPerColor: 0.5, colors: ["#E8FF7F", "#FF7F8E"] };
  expect([0, 0.49, 0.5, 0.99, 1].map((age) => shardSpriteTint({ tintCycle }, age))).toEqual([
    0xe8ff7f, 0xe8ff7f, 0xff7f8e, 0xff7f8e, 0xe8ff7f,
  ]);
  expect(shardSpriteTint({}, 3)).toBe(0xffffff);
});

// The fan game's art is drawn turned from its heading, and the mine spins: what hits must be what is drawn.
test.each([
  "umi-foxfire-slow",
  "umi-foxfire",
  "umi-cage-9",
  "umi-cage-10",
  "umi-cage-14-5",
  "umi-mine",
  "umi-fourway",
  "umi-curse",
  "umi-foxfire-fast",
  "umi-wall",
  "umi-rain-slow",
  "umi-rain-fast",
  "umi-spiral-five",
  "umi-spiral-six",
  "umi-fence",
  "umi-explosion-slow",
  "umi-explosion-fast",
  "umi-explosion-rainbow",
  "umi-flame-12",
  "umi-flame-10",
  "umi-star-fast",
  "umi-star-spiral",
  "umi-wave",
  "umi-wave-long-wait",
  "umi-scythe",
  "umi-spirit-12",
])("%s hits exactly where its pixels are drawn", (id) => {
  const umi = encounterConfigOf("kitsune-umi");
  const projectile = bulletOf(umi, id);
  const appearance = projectile.appearance!;
  const dot = 0.01;
  const config = {
    ...umi,
    player: {
      ...umi.player,
      verticesTiles: [{ x: -dot, y: -dot }, { x: dot, y: -dot }, { x: dot, y: dot }, { x: -dot, y: dot }],
    },
  };
  const context = { config, collisionBoundingRadiusTiles: 2 };
  const away = { x: 50, y: 50 };
  for (const heading of [0, 0.4, Math.PI / 2, 2.5, -1.9]) {
    const shard = createShard(projectile, 1, { x: 3, y: -2 }, heading);
    for (let step = 0; step < 70; step++) advanceShard(context, shard, 1 / 60, away, away);
    const rotation = shardSpriteRotation(appearance, shard.orientationRadians, 0);
    const at = shard.positionTiles;
    appearance.pixels.forEach((row, rowIndex) =>
      row.forEach((colour, column) => {
        const x = (column + 0.5 - appearance.nativeWidthPixels / 2) / appearance.pixelsPerTile;
        const y = (rowIndex + 0.5 - appearance.nativeHeightPixels / 2) / appearance.pixelsPerTile;
        const player = {
          x: at.x + x * Math.cos(rotation) - y * Math.sin(rotation),
          y: at.y + x * Math.sin(rotation) + y * Math.cos(rotation),
        };
        expect(
          shardOverlapsPlayer(context, at, at, player, player, shard),
          `heading ${heading}, pixel ${column},${rowIndex}`,
        ).toBe(colour !== null);
      }),
    );
  }
});
