import type Phaser from "phaser";
import { expect, test } from "vitest";
import { createNumberText } from "./hit-number-text";
import { presentation } from "./presentation";

test("a damage label reads -N, takes the colour and anchors at its bottom centre", () => {
  const calls: { content: string; style: Record<string, unknown>; origin?: number[]; depth?: number } = {
    content: "",
    style: {},
  };
  const text = {
    setOrigin: (x: number, y: number) => {
      calls.origin = [x, y];
      return text;
    },
    setDepth: (depth: number) => {
      calls.depth = depth;
      return text;
    },
  };
  const scene = {
    add: {
      text: (_x: number, _y: number, content: string, style: Record<string, unknown>) => {
        calls.content = content;
        calls.style = style;
        return text;
      },
    },
  } as unknown as Phaser.Scene;
  createNumberText(scene, 12, "#abcdef");
  expect(calls.content).toBe("-12");
  expect(calls.style["color"]).toBe("#abcdef");
  expect(calls.style["strokeThickness"]).toBe(presentation.hitNumbers.strokeCssPixels);
  expect(calls.origin).toEqual([0.5, 1]);
  expect(calls.depth).toBe(4);
});
