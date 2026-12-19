import { expect, test } from "vitest";
import { bulletOf, encounterConfigOf } from "../config/encounter";
import { advanceShard, createShard } from "./projectiles";

// The extract's Rotation turns the picture only (see shot-spin.test.ts): the shard's heading, and the hit area taken from it, stay.
test.each(["umi-scythe", "umi-wall", "umi-mine"])("%s keeps its heading while it flies", (id) => {
  const umi = encounterConfigOf("kitsune-umi");
  const shard = createShard(bulletOf(umi, id), 1, { x: 0, y: 0 }, 0.7);
  const away = { x: 50, y: 50 };
  for (let step = 0; step < 60; step++) advanceShard({ config: umi, collisionBoundingRadiusTiles: 2 }, shard, 1 / 60, away, away);
  expect(shard.orientationRadians).toBe(0.7);
});
