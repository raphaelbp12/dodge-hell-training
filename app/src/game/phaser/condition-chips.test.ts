import { describe, expect, it } from "vitest";
import type Phaser from "phaser";
import { CONDITION_KEYS, conditionChipLabel, type VisibleCondition } from "../simulation/conditions";
import { drawConditionChipsFor } from "./condition-chips";
import { presentation } from "./presentation";
import { shownWhenVisible } from "./overlay-visibility";

type FakeText = {
  label: string;
  style: { color: string };
  width: number;
  height: number;
  scale: number;
  position: { x: number; y: number };
  rotation: number;
  setOrigin(): FakeText;
  setScale(s: number): FakeText;
  setDepth(): FakeText;
  setRotation(r: number): FakeText;
  setPosition(x: number, y: number): FakeText;
};

function fakeScene(texts: FakeText[]) {
  return {
    add: {
      text: (_x: number, _y: number, label: string, style: { color: string }) => {
        const t: FakeText = {
          label,
          style,
          width: 40,
          height: 10,
          scale: 1,
          position: { x: 0, y: 0 },
          rotation: 0,
          setOrigin: () => t,
          setScale: (s) => ((t.scale = s), t),
          setDepth: () => t,
          setRotation: (r) => ((t.rotation = r), t),
          setPosition: (x, y) => ((t.position = { x, y }), t),
        };
        texts.push(t);
        return t;
      },
    },
  } as unknown as Phaser.Scene;
}

function fakeChips() {
  const calls = { cleared: 0, fills: [] as number[], rects: [] as number[][] };
  const g = {
    clear: () => ((calls.cleared += 1), g),
    fillStyle: (c: number) => (calls.fills.push(c), g),
    fillRect: (...r: number[]) => (calls.rects.push(r), g),
  };
  return { g: g as unknown as Phaser.GameObjects.Graphics, calls };
}

const cond = (over: Partial<VisibleCondition>): VisibleCondition =>
  ({ key: CONDITION_KEYS[0], remainingSeconds: 2.5, inert: false, ...over });

describe("drawConditionChipsFor", () => {
  const anchor = { x: 0, y: 0 };

  it("clears the graphics and returns nothing for no conditions", () => {
    const texts: FakeText[] = [];
    const { g, calls } = fakeChips();
    expect(drawConditionChipsFor(fakeScene(texts), g, [], anchor, 0, 0, 0, 1, 0)).toEqual([]);
    expect(calls.cleared).toBe(1);
    expect(calls.rects).toEqual([]);
  });

  it("stacks one labelled chip per condition downward with the policy gaps", () => {
    const texts: FakeText[] = [];
    const { g, calls } = fakeChips();
    const conditions = [cond({}), cond({ inert: true })];
    const out = drawConditionChipsFor(fakeScene(texts), g, conditions, anchor, 10, 20, 2, 2, 0);
    const p = presentation.conditionChip;
    expect(out).toHaveLength(2);
    expect(texts.map((t) => t.label)).toEqual(conditions.map(conditionChipLabel));
    const firstTop = 20 + 2 + p.gapAboveHealthBarCssPixels / 2;
    const height = p.heightCssPixels / 2;
    expect(calls.rects[0]).toEqual([10, firstTop, 40 / 2 + p.horizontalPaddingCssPixels, height]);
    expect(calls.rects[1]?.[1]).toBeCloseTo(firstTop + height + p.gapBetweenCssPixels / 2);
    expect(calls.fills).toEqual([p.activeFill, p.inertFill]);
    expect(texts.map((t) => t.style.color)).toEqual([p.activeTextColor, p.inertTextColor]);
    expect(texts[0]?.scale).toBe(0.5);
  });

  it("counter-rotates the text against the camera", () => {
    const texts: FakeText[] = [];
    drawConditionChipsFor(fakeScene(texts), fakeChips().g, [cond({})], anchor, 0, 0, 0, 1, 0.7);
    expect(texts[0]?.rotation).toBeCloseTo(-0.7);
  });

  it("draws no rect and no text when overlays are hidden, even with active conditions", () => {
    const texts: FakeText[] = [];
    const { g, calls } = fakeChips();
    const hidden = shownWhenVisible(false, [cond({}), cond({ inert: true })]);
    expect(drawConditionChipsFor(fakeScene(texts), g, hidden, anchor, 0, 0, 0, 1, 0)).toEqual([]);
    expect(texts).toEqual([]);
    expect(calls.rects).toEqual([]);
    expect(calls.cleared).toBe(1);
  });
});
