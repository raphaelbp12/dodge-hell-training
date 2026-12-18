import type { LookKind } from "./looks";
import { decorAlphas as a, decorColours as c } from "./palette";
import type { Pen } from "./pen";

/** Per-entity inputs of one drawn frame; reused, never reallocated. */
export type DecorContext = {
  /** Decoration clock, seconds. */
  t: number;
  /** Unit direction toward the player, in the body's drawn frame (zero: none). */
  lookX: number;
  lookY: number;
  accent: number;
  /** Per-entity offset so neighbours do not flap in step. */
  seed: number;
};

type Layer = (pen: Pen, ctx: DecorContext) => void;

/** Under-body layers use body units (the hull spans -1..1); over-body layers use detail-box units (the box spans -1..1). */
export type LookDrawing = Readonly<{ under: Layer; over: Layer }>;

// No faces, and nothing sharp or solid outside a hull: a spike beside a body reads as
// something that hurts, and only the hitbox and the shots do.
const SIDES = [-1, 1] as const;
const nothing: Layer = () => undefined;

export function shadow(pen: Pen): void {
  pen.ellipse(0, 0.82, 0.95, 0.42, c.shadow, a.shadow);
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

/** A crown worn as a gold band inside the hull. */
function crownBand(pen: Pen): void {
  pen.quad(-0.8, -0.98, 0.8, -0.98, 0.8, -0.8, -0.8, -0.8, c.gold);
}

const bee: LookDrawing = {
  under: (pen, ctx) => {
    shadow(pen);
    wings(pen, ctx, 0.75, -0.45);
  },
  over: (pen) => stripes(pen, -0.6),
};

const DRAWINGS: Readonly<Record<Exclude<LookKind, "none">, LookDrawing>> = {
  queen: {
    under: (pen, ctx) => {
      shadow(pen);
      wings(pen, ctx, 1.05, -0.35);
    },
    over: (pen) => {
      crownBand(pen);
      stripes(pen, -0.5);
    },
  },
  bee,
  nest: {
    under: (pen, ctx) => {
      shadow(pen);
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
    },
    over: (pen, ctx) => {
      for (const [u, v] of DIAGONALS) pen.line(0, 0, u * 0.85, v * 0.85, 0.06, c.crystalLine);
      pen.circle(0, 0, 0.34 + 0.04 * Math.sin(ctx.t * 4), c.crystalLine).circle(0, 0, 0.22, ctx.accent);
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
      pen.circle(0, 0, 0.5, c.ink).circle(0, 0, 0.32 + 0.05 * Math.sin(ctx.t * 2), ctx.accent);
    },
  },
  king: {
    under: (pen, ctx) => {
      shadow(pen);
      const sway = 0.08 * Math.sin(ctx.t * 1.8);
      pen.quad(-0.9, -0.3, 0.9, -0.3, 1.2 + sway, 1.25, -1.2 + sway, 1.25, ctx.accent);
    },
    over: (pen, ctx) => {
      crownBand(pen);
      // A mantle over the shoulders, clasped in gold.
      pen.quad(-1, -0.1, 1, -0.1, 1, 0.3, -1, 0.3, ctx.accent);
      pen.circle(0, 0.1, 0.16, c.gold);
    },
  },
  shade: {
    under: (pen, ctx) => {
      for (let i = 1; i <= 3; i++)
        pen.circle(0.25 * Math.sin(ctx.t * 2 + i + ctx.seed), 0.7 + i * 0.32, 0.55 - i * 0.12, ctx.accent, a.wisp / i);
    },
    // An empty hood.
    over: (pen) => void pen.ellipse(0, -0.15, 0.5, 0.6, c.ink),
  },
  loom: {
    under: shadow,
    over: (pen, ctx) => {
      pen.circle(0, 0, 0.92, c.ink).circle(0, 0, 0.78, c.goldDark).circle(0, 0, 0.6, c.ink);
      // The spinning threads stay inside the hull.
      for (let i = 0; i < 4; i++) {
        const angle = ctx.t * 0.9 + (i * Math.PI) / 2;
        pen.line(0, 0, Math.cos(angle) * 0.56, Math.sin(angle) * 0.56, 0.1, ctx.accent, a.thread);
      }
    },
  },
  turret: {
    under: (pen, ctx) => {
      shadow(pen);
      // A blunt barrel toward the player.
      pen.line(0, 0, ctx.lookX * 1.45, ctx.lookY * 1.45, 0.3, c.ink);
    },
    over: (pen, ctx) => {
      pen.circle(0, 0, 0.85, c.ink).circle(0, 0, 0.62, ctx.accent).circle(0, 0, 0.2, c.ink);
    },
  },
  sun: {
    under: shadow,
    over: (pen, ctx) => {
      pen.circle(0, 0, 0.9, ctx.accent).circle(0, 0, 0.6, c.paleGold);
      // Three short arcs turn clockwise (screen y points down), all inside the hull.
      for (let i = 0; i < 3; i++) {
        const start = ctx.t * 0.5 + (i * Math.PI * 2) / 3;
        for (let s = 0; s < 3; s++) {
          const from = start + s * 0.3;
          const to = from + 0.3;
          pen.line(Math.cos(from) * 0.75, Math.sin(from) * 0.75, Math.cos(to) * 0.75, Math.sin(to) * 0.75, 0.06, c.brass);
        }
      }
    },
  },
  planet: {
    under: shadow,
    over: (pen, ctx) => {
      pen.circle(0, 0, 0.85, ctx.accent);
      // Two darker bands across the disc, then one thin tilted ring, all inside the hull.
      pen.quad(-0.8, -0.32, 0.8, -0.32, 0.8, -0.18, -0.8, -0.18, c.nightBlue, 0.6);
      pen.quad(-0.78, 0.2, 0.78, 0.2, 0.78, 0.36, -0.78, 0.36, c.nightBlue, 0.6);
      const tilt = -0.4;
      for (let i = 0; i < 16; i++) {
        const [a, b] = [(i / 16) * Math.PI * 2, ((i + 1) / 16) * Math.PI * 2];
        const at = (angle: number) => [
          Math.cos(angle) * 0.8 * Math.cos(tilt) - Math.sin(angle) * 0.25 * Math.sin(tilt),
          Math.cos(angle) * 0.8 * Math.sin(tilt) + Math.sin(angle) * 0.25 * Math.cos(tilt),
        ] as const;
        const [from, to] = [at(a), at(b)];
        pen.line(from[0], from[1], to[0], to[1], 0.05, c.paleGold, 0.8);
      }
    },
  },
  lamp: {
    under: shadow,
    // DC-V59-24: one solid circle; the zone itself is drawn on the floor by survive-zone-ring.ts.
    over: (pen, ctx) => void pen.circle(0, 0, 0.7, ctx.accent),
  },
  // Plan V60 "Look". No eye: the Crucible's disc is cut by six vents and has nothing at its centre.
  crucible: {
    under: shadow,
    over: (pen, ctx) => {
      pen.circle(0, 0, 0.92, ctx.accent).circle(0, 0, 0.66, c.heat);
      for (let i = 0; i < 6; i++) {
        const angle = (i * Math.PI) / 3 + Math.PI / 6;
        pen.line(Math.cos(angle) * 0.2, Math.sin(angle) * 0.2, Math.cos(angle) * 0.66, Math.sin(angle) * 0.66, 0.1, c.soot);
      }
    },
  },
  // An iron disc with a grate of three upright heat slots, and three soot rivets. One bright centre would read as an eye.
  furnace: {
    under: shadow,
    over: (pen, ctx) => {
      pen.circle(0, 0, 0.9, ctx.accent);
      for (const u of [-0.36, 0, 0.36]) pen.quad(u - 0.1, -0.4, u + 0.1, -0.4, u + 0.1, 0.4, u - 0.1, 0.4, c.heat);
      for (let i = 0; i < 3; i++) {
        const angle = Math.PI / 2 + (i * Math.PI * 2) / 3;
        pen.circle(Math.cos(angle) * 0.7, Math.sin(angle) * 0.7, 0.09, c.soot);
      }
    },
  },
  // Plan V61 "Look". No faces: the Shunter is a steel block with three pale bars, the wagon the same with one.
  shunter: {
    under: shadow,
    over: (pen, ctx) => {
      pen.quad(-0.8, -0.8, 0.8, -0.8, 0.8, 0.8, -0.8, 0.8, ctx.accent);
      for (const v of [-0.45, 0, 0.45]) pen.quad(-0.6, v - 0.08, 0.6, v - 0.08, 0.6, v + 0.08, -0.6, v + 0.08, c.paleSteel);
    },
  },
  wagon: {
    under: shadow,
    over: (pen, ctx) => {
      pen.quad(-0.8, -0.8, 0.8, -0.8, 0.8, 0.8, -0.8, 0.8, ctx.accent);
      pen.quad(-0.6, -0.1, 0.6, -0.1, 0.6, 0.1, -0.6, 0.1, c.paleSteel);
    },
  },
  // An amber ring crossed by one bar. A disc, or a ring round a dot, would read as an eye.
  signal: {
    under: shadow,
    over: (pen, ctx) => {
      const steps = 16;
      for (let i = 0; i < steps; i++) {
        const [from, to] = [(i / steps) * Math.PI * 2, ((i + 1) / steps) * Math.PI * 2];
        pen.line(Math.cos(from) * 0.72, Math.sin(from) * 0.72, Math.cos(to) * 0.72, Math.sin(to) * 0.72, 0.16, ctx.accent);
      }
      pen.quad(-0.72, -0.08, 0.72, -0.08, 0.72, 0.08, -0.72, 0.08, ctx.accent);
    },
  },
  generic: { under: shadow, over: nothing },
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
