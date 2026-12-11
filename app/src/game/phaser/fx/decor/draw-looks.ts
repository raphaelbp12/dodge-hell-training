import type { LookKind } from "./looks";
import { decorAlphas as a, decorColours as c } from "./palette";
import type { Pen } from "./pen";

/** Per-entity inputs of one drawn frame; reused, never reallocated. */
export type DecorContext = {
  /** Decoration clock, seconds. */
  t: number;
  /** Unit direction the eyes look, in the body's drawn frame (zero: straight ahead). */
  lookX: number;
  lookY: number;
  blink: boolean;
  accent: number;
  /** Per-entity offset so neighbours do not flap in step. */
  seed: number;
};

type Layer = (pen: Pen, ctx: DecorContext) => void;

/** Under-body layers use body units (the hull spans -1..1); over-body layers use detail-box units (the box spans -1..1). */
export type LookDrawing = Readonly<{ under: Layer; over: Layer }>;

const PUPIL_TRAVEL = 0.09;
const SIDES = [-1, 1] as const;

export function shadow(pen: Pen): void {
  pen.ellipse(0, 0.82, 0.95, 0.42, c.shadow, a.shadow);
}

/** Two eyes centred at height `v`, `gap` apart, that follow `ctx.look` and blink. */
export function eyes(pen: Pen, ctx: DecorContext, v: number, gap: number, radius: number): void {
  for (const side of SIDES) {
    const u = side * gap;
    if (ctx.blink) {
      pen.line(u - radius, v, u + radius, v, radius * 0.4, c.ink);
      continue;
    }
    pen.circle(u, v, radius * 1.25, c.ink).circle(u, v, radius, c.eyeWhite);
    pen.circle(
      u + ctx.lookX * radius * PUPIL_TRAVEL * 4,
      v + ctx.lookY * radius * PUPIL_TRAVEL * 4,
      radius * 0.55,
      c.ink,
    );
  }
}

function wings(pen: Pen, ctx: DecorContext, size: number, v: number): void {
  const flap = 0.72 + 0.28 * Math.abs(Math.sin(ctx.t * 14 + ctx.seed));
  for (const side of SIDES)
    pen
      .ellipse(side * 0.95, v, size * flap, size * 0.55, ctx.accent, a.wing, side * -0.45)
      .ellipse(side * 0.75, v + size * 0.55, size * 0.6 * flap, size * 0.36, ctx.accent, a.wing, side * -0.15);
}

function stripes(pen: Pen, from: number): void {
  for (let v = from; v <= 0.8; v += 0.4) pen.quad(-0.95, v, 0.95, v, 0.95, v + 0.2, -0.95, v + 0.2, c.ink);
}

function crownTips(pen: Pen, colour: number): void {
  for (const u of [-0.5, 0, 0.5])
    pen.triangle(u - 0.2, -0.8, u + 0.2, -0.8, u, u === 0 ? -1.45 : -1.3, colour);
}

const bee: LookDrawing = {
  under: (pen, ctx) => {
    shadow(pen);
    wings(pen, ctx, 0.75, -0.45);
    pen.triangle(-0.22, 0.8, 0.22, 0.8, 0, 1.4, c.goldDark);
    for (const side of SIDES) pen.line(side * 0.25, -0.8, side * 0.6, -1.35, 0.08, c.ink);
  },
  over: (pen, ctx) => {
    stripes(pen, 0.22);
    eyes(pen, ctx, -0.4, 0.45, 0.3);
  },
};

const DRAWINGS: Readonly<Record<Exclude<LookKind, "none">, LookDrawing>> = {
  queen: {
    under: (pen, ctx) => {
      shadow(pen);
      wings(pen, ctx, 1.05, -0.35);
      crownTips(pen, c.gold);
      pen.triangle(-0.25, 0.8, 0.25, 0.8, 0, 1.55, c.goldDark);
    },
    over: (pen, ctx) => {
      pen.quad(-0.8, -0.98, 0.8, -0.98, 0.8, -0.8, -0.8, -0.8, c.gold);
      stripes(pen, 0.22);
      eyes(pen, ctx, -0.38, 0.45, 0.3);
    },
  },
  bee,
  nest: {
    under: (pen, ctx) => {
      shadow(pen);
      pen.line(0, -0.8, 0, -1.4, 0.16, c.goldDark);
      pen.circle(0.8, -0.6 + 0.08 * Math.sin(ctx.t * 3 + ctx.seed), 0.14, ctx.accent, a.wing);
    },
    over: (pen, ctx) => {
      for (const [u, v] of NEST_CELLS) pen.circle(u, v, 0.24, c.comb).circle(u, v, 0.12, ctx.accent);
    },
  },
  crystal: {
    under: (pen, ctx) => {
      shadow(pen);
      pen.circle(0, 0, 1.3 + 0.08 * Math.sin(ctx.t * 2.4), ctx.accent, a.aura);
      for (const [u, v] of DIAGONALS)
        pen.triangle(u * 0.55 - v * 0.2, v * 0.55 + u * 0.2, u * 0.55 + v * 0.2, v * 0.55 - u * 0.2, u * 1.5, v * 1.5, ctx.accent, 0.8);
    },
    over: (pen, ctx) => {
      for (const [u, v] of DIAGONALS) pen.line(0, 0.3, u * 0.85, v * 0.85, 0.06, c.crystalLine);
      pen.circle(0, 0.35, 0.3 + 0.04 * Math.sin(ctx.t * 4), c.crystalLine).circle(0, 0.35, 0.2, ctx.accent);
      eyes(pen, ctx, -0.45, 0.42, 0.22);
    },
  },
  portal: {
    under: (pen, ctx) => {
      shadow(pen);
      for (let i = 0; i < 6; i++) {
        const angle = ctx.t * 1.6 + (i * Math.PI) / 3;
        pen.circle(Math.cos(angle) * 1.25, Math.sin(angle) * 1.25, 0.14, ctx.accent, 0.6);
      }
    },
    over: (pen, ctx) => {
      pen.circle(0, 0, 0.9, c.ink).circle(0, 0, 0.62, ctx.accent);
      for (let i = 0; i < 3; i++) {
        const angle = -ctx.t * 2.5 + (i * Math.PI * 2) / 3;
        pen.line(0, 0, Math.cos(angle) * 0.6, Math.sin(angle) * 0.6, 0.12, c.ink);
      }
      pen.circle(0, 0, 0.18, c.ink);
    },
  },
  cube: {
    under: (pen, ctx) => {
      shadow(pen);
      for (let i = 0; i < 3; i++) {
        const angle = ctx.t * 0.7 + (i * Math.PI * 2) / 3;
        pen.circle(Math.cos(angle) * 0.9, Math.sin(angle) * 0.9, 0.55 + 0.08 * Math.sin(ctx.t * 2 + i), ctx.accent, a.aura);
      }
    },
    over: (pen, ctx) => {
      pen.line(-0.9, -0.9, 0.9, -0.9, 0.08, c.ink).line(0.9, -0.9, 0.9, 0.9, 0.08, c.ink);
      pen.line(0.9, 0.9, -0.9, 0.9, 0.08, c.ink).line(-0.9, 0.9, -0.9, -0.9, 0.08, c.ink);
      if (ctx.blink) pen.line(-0.4, 0, 0.4, 0, 0.12, c.ink);
      else pen.circle(0, 0, 0.5, c.ink).circle(0, 0, 0.38, ctx.accent).circle(ctx.lookX * 0.15, ctx.lookY * 0.15, 0.2, c.ink);
    },
  },
  king: {
    under: (pen, ctx) => {
      shadow(pen);
      const sway = 0.08 * Math.sin(ctx.t * 1.8);
      pen.quad(-0.9, -0.3, 0.9, -0.3, 1.2 + sway, 1.25, -1.2 + sway, 1.25, ctx.accent);
      crownTips(pen, c.gold);
    },
    over: (pen, ctx) => {
      pen.quad(-0.8, -0.98, 0.8, -0.98, 0.8, -0.8, -0.8, -0.8, c.gold);
      for (const side of SIDES) pen.line(side * 0.7, -0.75, side * 0.18, -0.58, 0.1, c.ink);
      eyes(pen, ctx, -0.35, 0.42, 0.2);
      pen.line(-0.3, 0.45, 0.3, 0.45, 0.08, c.ink);
    },
  },
  shade: {
    under: (pen, ctx) => {
      for (let i = 1; i <= 3; i++)
        pen.circle(0.25 * Math.sin(ctx.t * 2 + i + ctx.seed), 0.7 + i * 0.32, 0.55 - i * 0.12, ctx.accent, a.wisp / i);
    },
    over: (pen, ctx) => {
      for (const side of SIDES) {
        const u = side * 0.4;
        pen.ellipse(u, -0.3, 0.26, 0.34, c.ink);
        if (!ctx.blink) pen.circle(u + ctx.lookX * 0.08, -0.3 + ctx.lookY * 0.1, 0.12, ctx.accent);
      }
      pen.ellipse(0, 0.5, 0.2, 0.28, c.ink);
    },
  },
  loom: {
    under: (pen, ctx) => {
      shadow(pen);
      for (let i = 0; i < 4; i++) {
        const angle = ctx.t * 0.9 + (i * Math.PI) / 2;
        pen.line(0, 0, Math.cos(angle) * 1.8, Math.sin(angle) * 1.8, 0.12, ctx.accent, a.thread);
      }
    },
    over: (pen, ctx) => {
      pen.circle(0, 0, 0.92, c.ink).circle(0, 0, 0.78, c.goldDark).circle(0, 0, 0.6, c.ink);
      eyes(pen, ctx, -0.05, 0.27, 0.2);
    },
  },
  turret: {
    under: (pen, ctx) => {
      shadow(pen);
      pen.line(0, 0, ctx.lookX * 1.45, ctx.lookY * 1.45, 0.3, c.ink);
    },
    over: (pen, ctx) => {
      pen.circle(0, 0, 0.85, c.ink).circle(0, 0, 0.62, ctx.accent);
      if (!ctx.blink) pen.circle(ctx.lookX * 0.25, ctx.lookY * 0.25, 0.3, c.ink);
    },
  },
  generic: {
    under: (pen) => shadow(pen),
    over: (pen, ctx) => eyes(pen, ctx, -0.25, 0.42, 0.26),
  },
};

const NEST_CELLS: readonly (readonly [number, number])[] = [
  [-0.45, -0.5], [0.45, -0.5], [0, -0.05], [-0.45, 0.4], [0.45, 0.4], [0, 0.75],
];
const DIAGONALS: readonly (readonly [number, number])[] = [
  [0.75, -0.75], [-0.75, -0.75], [0.75, 0.75], [-0.75, 0.75], [0, -1], [1, 0], [0, 1], [-1, 0],
];

export function drawingOf(kind: Exclude<LookKind, "none">): LookDrawing {
  return DRAWINGS[kind];
}
