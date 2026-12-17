import { render } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import { BOSS_CARDS } from "../home/bossCards";
import { BOSS_EMBLEMS } from "../home/bossEmblems";
import { BossArt, PixelArt, type ArtId } from "./PixelArt";
import pixelArt from "./pixel-art.json";

describe.each(Object.entries(pixelArt))("the %s grid", (id, { palette, rows }) => {
  test("is rectangular, trimmed, and uses only its palette", () => {
    expect(new Set(rows.map((row) => row.length)).size).toBe(1);
    expect(rows[0]).toMatch(/[^.]/);
    expect(rows.at(-1)).toMatch(/[^.]/);
    for (const colour of palette) expect(colour).toMatch(/^#[0-9a-f]{6}$/);
    for (const cell of rows.join("").replaceAll(".", "")) expect(parseInt(cell, 36)).toBeLessThan(palette.length);
  });

  test("draws exactly its filled cells", () => {
    const { container } = render(<PixelArt id={id as ArtId} />);
    const drawn = [...container.querySelectorAll("path")]
      .flatMap((path) => [...path.getAttribute("d")!.matchAll(/ \d+h(\d+)v/g)])
      .reduce((total, [, width]) => total + Number(width), 0);
    expect(drawn).toBe(rows.join("").replaceAll(".", "").length);
  });
});

test("every fight has a sprite, or an emblem when it is a Dodge Hell original", () => {
  for (const { encounterIds, group } of BOSS_CARDS)
    for (const id of encounterIds) {
      expect(id in (group === "Custom" ? BOSS_EMBLEMS : pixelArt), id).toBe(true);
      const { container } = render(<BossArt encounterId={id} />);
      expect(container.querySelectorAll("[data-art]"), id).toHaveLength(group === "Custom" ? 0 : 1);
    }
});
