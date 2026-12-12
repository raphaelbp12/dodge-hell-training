import { expect, test } from "vitest";
import { hexToNumber, palette } from "../../config/palette";
import { reservedColourReason } from "./reserved-colours";

test("the colours the browser tests count are reserved and nearby ones are free", () => {
  expect(reservedColourReason(hexToNumber(palette.entity.player))).toBe(
    "counted as the player",
  );
  expect(reservedColourReason(hexToNumber(palette.entity.enemy))).toBe(
    "counted as an enemy",
  );
  expect(reservedColourReason(hexToNumber(palette.hitNumber.fill))).toBe(
    "counted as a hit number",
  );
  for (const exact of [
    palette.arena.ground,
    palette.health.fill,
    palette.health.empty,
    palette.entity.shard,
    "#191919",
  ])
    expect(reservedColourReason(hexToNumber(exact))).toBe(
      "an exact floor, health-bar or shot colour",
    );
  expect(reservedColourReason(hexToNumber(palette.ui.wax))).toBeNull();
  expect(reservedColourReason(hexToNumber(palette.ui.honey))).toBeNull();
  expect(reservedColourReason(hexToNumber(palette.entity.shard) + 1)).toBeNull();
});
