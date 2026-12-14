import { expect, test } from "vitest";
import type { DamageNumberEntry } from "./damage-numbers";
import { hitNumberInspection, type DamageNumberLabel } from "./inspect-view";
import { pixelsPerTile } from "./presentation";

test("a hit number reports its anchor in world pixels and its size at the zoom", () => {
  const label = {
    shardId: 3,
    damageHp: 40,
    text: { text: "-40", style: { color: "#fff" }, y: 7, displayWidth: 10, displayHeight: 4 },
  } as unknown as DamageNumberLabel;
  const entry: DamageNumberEntry<DamageNumberLabel> = {
    capGroupId: "player",
    ageSeconds: 0.5,
    positionTiles: { x: 1, y: 2 },
    bottomTiles: 0,
    offsetXTiles: 0,
    payload: label,
  };
  expect(hitNumberInspection([entry], 2)).toEqual([
    {
      shardId: 3,
      damageHp: 40,
      ageSeconds: 0.5,
      text: "-40",
      color: "#fff",
      capGroupId: "player",
      anchorWorldY: 2 * pixelsPerTile,
      textWorldY: 7,
      widthCssPixels: 20,
      heightCssPixels: 8,
    },
  ]);
});
