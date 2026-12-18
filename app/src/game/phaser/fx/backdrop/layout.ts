import type { ArenaShape } from "../../../models";
import { octagonStaircaseRows } from "../../arena-staircase";
import { pixelsPerTile, presentation } from "../../presentation";

/** Seeded generator (mulberry32): the same scenery on every run. */
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type ThemeId = "hive" | "crystal" | "loom" | "miasma" | "patience" | "celestial" | "orrery" | "foundry" | "switchyard";

const THEME_BY_ARCHETYPE: Readonly<Record<string, ThemeId>> = {
  "killer-bee-queen": "hive",
  "crystal-worm-child-head": "crystal",
  "loom-core": "loom",
  "miasma-cube": "miasma",
  "patience-king": "patience",
  "celestial-prism": "celestial",
  "orrery-core": "orrery",
  "foundry-crucible": "foundry",
  "switchyard-shunter": "switchyard",
  "leucoryx-cylinder": "celestial",
};

/** Unknown ids get the stone hall: neutral and dark. */
export function themeFor(primaryArchetypeId: string): ThemeId {
  return THEME_BY_ARCHETYPE[primaryArchetypeId] ?? "patience";
}

/** How far past the arena the scenery reaches, so no camera zoom shows the void. */
export const scenerySpreadTiles = 36;
/** Clear band between the floor edge and any scenery, where the rim sits. */
/** Baked texture scale against world pixels: dim scenery tolerates the softness. */
export const bakeScale = 0.25;
export const maxTextureSidePixels = 2048;
/** Tiles over which the baked edge fades into the scene background. */
export const edgeFadeTiles = 10;
export const maxAnimatedPrims = 40;
export const rimClearanceTiles = 2.2;

export type Animation = Readonly<{
  kind: "pulse" | "drift";
  phase: number;
  periodSeconds: number;
  /** Drift distance in tiles. Unused by pulse. */
  amountTiles: number;
}>;

/** One drawn primitive, in world tiles. circle: x y r; line: x1 y1 x2 y2; poly: x y pairs. */
export type Prim = Readonly<{
  shape: "circle" | "line" | "poly";
  pts: readonly number[];
  widthTiles?: number;
  colour: number;
  alpha: number;
  anim?: Animation;
}>;

export type Scenery = Readonly<{
  baseColour: number;
  baseHalfTiles: number;
  centre: { x: number; y: number };
  still: readonly Prim[];
  animated: readonly Prim[];
}>;

export const rimColours = { shadow: 0x050408, lip: 0x2c2436 } as const;

/** Palette per theme; checked against the reserved canvas colours in the test. */
export const themePalettes: Readonly<Record<ThemeId, Readonly<Record<string, number>>>> = {
  hive: { base: 0x0b0807, wall: 0x241a12, empty: 0x0d0a09, honey: 0x3a2a10, glowCell: 0x4a3210, glow: 0x7a4a12 },
  crystal: { base: 0x090a10, rock: 0x12141c, rockDark: 0x0e1018, shard: 0x1b4a55, facet: 0x2a7f8a, glint: 0x58c8d0 },
  loom: { base: 0x0c0a11, thread: 0x1c1626, threadLight: 0x241b2e, shimmer: 0x3a2e4a },
  miasma: { base: 0x090d0b, poolRim: 0x20382a, pool: 0x15261c, fog: 0x2a3d2c, bubble: 0x4f7a3c },
  patience: { base: 0x0b0a0e, slabA: 0x1a1822, slabB: 0x1d1a26, slabC: 0x15131c, crack: 0x06050a, mote: 0x3a3446, glow: 0x2b3552 },
  celestial: { base: 0x06050c, nebulaA: 0x241838, nebulaB: 0x162036, star: 0x9aa0c8, twinkle: 0xb4b8d8 },
  // Plan V59 "Look": night #0B1026, brass #B08D4A, moonlight #CFE3FF, each nudged one step where it equals a shot colour.
  orrery: { base: 0x0b1026, brass: 0xb08d4b, star: 0xcfe3fe, arc: 0x1b2650 },
  // Plan V60 "Look": soot #17120F and iron #4A4540 (nudged one step, with the body iron). Dim on purpose: shots are copper and heat.
  foundry: { base: 0x17120e, plate: 0x4a4541, gear: 0x2a2421 },
  // Plan V61 "Look": ballast #14171C, steel #6C7785 and signal teal #6FE0C0; ballast and teal equal shot colours, so each is nudged one step.
  switchyard: { base: 0x14171d, steel: 0x6c7785, light: 0x6fe0c1 },
};

export function allBackdropColours(): readonly number[] {
  return [...Object.values(themePalettes).flatMap((p) => Object.values(p)), ...Object.values(rimColours), presentation.background];
}

/** Tiles from the arena centre outward to the farthest floor edge. */
export function arenaExtentTiles(shape: ArenaShape): number {
  if (shape.kind === "circle") return shape.radiusTiles;
  if (shape.kind === "square") return shape.halfWidthTiles;
  if (shape.kind === "rectangle")
    return Math.max(shape.halfWidthTiles, shape.halfHeightTiles);
  return shape.flatHalfWidthTiles;
}

function segmentDistance(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const lx = bx - ax;
  const ly = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * lx + (py - ay) * ly) / (lx * lx + ly * ly || 1)));
  return Math.hypot(px - (ax + t * lx), py - (ay + t * ly));
}

/** Euclidean distance outside the floor (0 inside), so clearance hugs the real shape. */
export function distanceOutsideArena(shape: ArenaShape, x: number, y: number): number {
  const dx = Math.abs(x - shape.centerTiles.x);
  const dy = Math.abs(y - shape.centerTiles.y);
  if (shape.kind === "circle") return Math.max(0, Math.hypot(dx, dy) - shape.radiusTiles);
  if (shape.kind === "square") return Math.hypot(Math.max(0, dx - shape.halfWidthTiles), Math.max(0, dy - shape.halfWidthTiles));
  if (shape.kind === "rectangle") return Math.hypot(Math.max(0, dx - shape.halfWidthTiles), Math.max(0, dy - shape.halfHeightTiles));
  const flat = shape.flatHalfWidthTiles;
  const cut = shape.cornerSumTiles - flat;
  if (dx <= flat && dy <= flat && dx + dy <= shape.cornerSumTiles) return 0;
  // First quadrant outline: up the x = flat flat, along the 45-degree face, along y = flat.
  return Math.min(
    segmentDistance(dx, dy, flat, 0, flat, cut),
    segmentDistance(dx, dy, flat, cut, cut, flat),
    segmentDistance(dx, dy, cut, flat, 0, flat),
  );
}

/** True when (x, y) lies inside the floor grown by `marginTiles`. Coordinates are world tiles. */
export function insideArena(shape: ArenaShape, x: number, y: number, marginTiles: number): boolean {
  return distanceOutsideArena(shape, x, y) <= marginTiles;
}

type Rng = () => number;
const range = (rng: Rng, low: number, high: number) => low + rng() * (high - low);
const pick = <T>(rng: Rng, items: readonly T[]): T => items[Math.floor(rng() * items.length)]!;

function blob(rng: Rng, x: number, y: number, radius: number, points: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < points; i++) {
    const angle = (i / points) * Math.PI * 2;
    const r = radius * range(rng, 0.7, 1.15);
    out.push(x + Math.cos(angle) * r, y + Math.sin(angle) * r);
  }
  return out;
}

function hexagon(x: number, y: number, radius: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < 6; i++) {
    const angle = Math.PI / 6 + (i * Math.PI) / 3;
    out.push(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius);
  }
  return out;
}

/** Expanded floor outline as prims: wide soft shadow layers, then a stone lip. */
export function rimPrims(shape: ArenaShape): Prim[] {
  const layers: Array<[number, number, number]> = [
    [3.4, rimColours.shadow, 0.22],
    [2.4, rimColours.shadow, 0.28],
    [1.5, rimColours.shadow, 0.4],
    [0.5, rimColours.lip, 1],
  ];
  const { x: cx, y: cy } = shape.centerTiles;
  const prims: Prim[] = [];
  for (const [grow, colour, alpha] of layers) {
    if (shape.kind === "circle") {
      prims.push({ shape: "circle", pts: [cx, cy, shape.radiusTiles + grow], colour, alpha });
    } else if (shape.kind === "square") {
      const h = shape.halfWidthTiles + grow;
      prims.push({ shape: "poly", pts: [cx - h, cy - h, cx + h, cy - h, cx + h, cy + h, cx - h, cy + h], colour, alpha });
    } else if (shape.kind === "rectangle") {
      const hw = shape.halfWidthTiles + grow;
      const hh = shape.halfHeightTiles + grow;
      prims.push({ shape: "poly", pts: [cx - hw, cy - hh, cx + hw, cy - hh, cx + hw, cy + hh, cx - hw, cy + hh], colour, alpha });
    } else {
      // One rectangle per staircase row, grown on every side, follows the stepped outline.
      for (const row of octagonStaircaseRows(shape)) {
        const l = cx - row.halfWidthTiles - grow;
        const r = cx + row.halfWidthTiles + grow;
        const t = cy + row.rowCenterTiles - 0.5 - grow;
        const b = cy + row.rowCenterTiles + 0.5 + grow;
        prims.push({ shape: "poly", pts: [l, t, r, t, r, b, l, b], colour, alpha });
      }
    }
  }
  return prims;
}

type Generator = (ctx: Ctx) => void;
type Ctx = {
  rng: Rng;
  shape: ArenaShape;
  cx: number;
  cy: number;
  half: number;
  still: Prim[];
  animated: Prim[];
  outside: (x: number, y: number, margin: number) => boolean;
  palette: Readonly<Record<string, number>>;
};

const generators: Readonly<Record<ThemeId, Generator>> = {
  hive({ rng, cx, cy, half, still, animated, outside, palette }) {
    const radius = 1.7;
    const stepX = Math.sqrt(3) * radius;
    const stepY = 1.5 * radius;
    let glowCells = 0;
    for (let row = 0, y = cy - half; y < cy + half; row++, y += stepY) {
      for (let x = cx - half + (row % 2) * (stepX / 2); x < cx + half; x += stepX) {
        if (!outside(x, y, radius)) continue;
        const fade = 1 - 0.45 * Math.min(1, Math.hypot(x - cx, y - cy) / half);
        const roll = rng();
        still.push({ shape: "poly", pts: hexagon(x, y, radius * 0.97), colour: palette.wall!, alpha: fade });
        const inner = roll < 0.04 && glowCells < 24 ? palette.glowCell! : roll < 0.24 ? palette.honey! : palette.empty!;
        still.push({ shape: "poly", pts: hexagon(x, y, radius * 0.8), colour: inner, alpha: fade });
        if (inner === palette.glowCell) {
          glowCells++;
          animated.push({
            shape: "circle", pts: [x, y, radius * 0.5], colour: palette.glow!, alpha: 0.4,
            anim: { kind: "pulse", phase: rng() * 6.28, periodSeconds: range(rng, 5, 9), amountTiles: 0 },
          });
        }
      }
    }
  },
  crystal({ rng, cx, cy, half, still, animated, outside, palette }) {
    for (let i = 0; i < 220; i++) {
      const x = cx + range(rng, -half, half);
      const y = cy + range(rng, -half, half);
      if (!outside(x, y, 4)) continue;
      still.push({ shape: "poly", pts: blob(rng, x, y, range(rng, 2, 5), 8), colour: pick(rng, [palette.rock!, palette.rockDark!]), alpha: 1 });
    }
    let glints = 0;
    for (let i = 0; i < 70; i++) {
      const x = cx + range(rng, -half, half);
      const y = cy + range(rng, -half, half);
      if (!outside(x, y, 3)) continue;
      for (let s = 0, n = 3 + Math.floor(rng() * 4); s < n; s++) {
        const angle = range(rng, -Math.PI, Math.PI);
        const length = range(rng, 0.9, 2.6);
        const width = range(rng, 0.25, 0.5);
        const nx = Math.cos(angle);
        const ny = Math.sin(angle);
        const tipX = x + nx * length;
        const tipY = y + ny * length;
        still.push({
          shape: "poly", pts: [x - ny * width, y + nx * width, tipX, tipY, x + ny * width, y - nx * width],
          colour: rng() < 0.5 ? palette.shard! : palette.facet!, alpha: 0.75,
        });
        if (glints < 28 && rng() < 0.2) {
          glints++;
          animated.push({
            shape: "circle", pts: [tipX, tipY, 0.28], colour: palette.glint!, alpha: 0.35,
            anim: { kind: "pulse", phase: rng() * 6.28, periodSeconds: range(rng, 3, 7), amountTiles: 0 },
          });
        }
      }
    }
  },
  loom({ rng, cx, cy, half, still, animated, outside, palette }) {
    for (let i = 0; i < 220; i++) {
      const x = cx + range(rng, -half, half);
      const y = cy + range(rng, -half, half);
      if (!outside(x, y, 1)) continue;
      // Mostly warp (vertical) and weft (horizontal) threads, a few slanted.
      const base = rng() < 0.45 ? 0 : rng() < 0.85 ? Math.PI / 2 : range(rng, 0.3, 1.2);
      const angle = base + range(rng, -0.06, 0.06);
      const length = range(rng, 10, 26);
      const prim: Prim = {
        shape: "line",
        pts: [x - Math.cos(angle) * length, y - Math.sin(angle) * length, x + Math.cos(angle) * length, y + Math.sin(angle) * length],
        widthTiles: range(rng, 0.08, 0.3),
        colour: rng() < 0.6 ? palette.thread! : palette.threadLight!,
        alpha: range(rng, 0.6, 1),
      };
      if (animated.length < 18 && rng() < 0.12) {
        animated.push({
          ...prim, colour: palette.shimmer!, alpha: 0.25,
          anim: { kind: "pulse", phase: rng() * 6.28, periodSeconds: range(rng, 6, 12), amountTiles: 0 },
        });
      }
      still.push(prim);
    }
  },
  miasma({ rng, cx, cy, half, still, animated, outside, palette }) {
    for (let i = 0; i < 70; i++) {
      const x = cx + range(rng, -half, half);
      const y = cy + range(rng, -half, half);
      if (!outside(x, y, 6)) continue;
      const radius = range(rng, 2, 6);
      still.push({ shape: "poly", pts: blob(rng, x, y, radius * 1.12, 10), colour: palette.poolRim!, alpha: 0.7 });
      still.push({ shape: "poly", pts: blob(rng, x, y, radius, 10), colour: palette.pool!, alpha: 1 });
      if (animated.length < 12 && rng() < 0.25) {
        animated.push({
          shape: "circle", pts: [x + radius * 0.2, y, 0.3], colour: palette.bubble!, alpha: 0.35,
          anim: { kind: "pulse", phase: rng() * 6.28, periodSeconds: range(rng, 4, 8), amountTiles: 0 },
        });
      }
    }
    for (let i = 0; i < 8; i++) {
      const x = cx + range(rng, -half, half);
      const y = cy + range(rng, -half, half);
      if (!outside(x, y, 5)) continue;
      animated.push({
        shape: "circle", pts: [x, y, range(rng, 4, 8)], colour: palette.fog!, alpha: 0.1,
        anim: { kind: "drift", phase: rng() * 6.28, periodSeconds: range(rng, 40, 70), amountTiles: range(rng, 2, 4) },
      });
    }
  },
  patience({ rng, cx, cy, half, still, animated, outside, palette }) {
    const cell = 4;
    for (let y = cy - half; y < cy + half; y += cell) {
      for (let x = cx - half; x < cx + half; x += cell) {
        const mx = x + cell / 2;
        const my = y + cell / 2;
        if (!outside(mx, my, cell * 0.75)) continue;
        const corner = () => range(rng, -0.35, 0.35);
        const pts = [x + 0.2 + corner(), y + 0.2 + corner(), x + cell - 0.2 + corner(), y + 0.2 + corner(),
          x + cell - 0.2 + corner(), y + cell - 0.2 + corner(), x + 0.2 + corner(), y + cell - 0.2 + corner()];
        still.push({ shape: "poly", pts, colour: pick(rng, [palette.slabA!, palette.slabB!, palette.slabC!]), alpha: 1 });
        if (rng() < 0.35) {
          const sx = x + range(rng, 0.5, cell - 0.5);
          const sy = y + range(rng, 0.5, cell - 0.5);
          still.push({
            shape: "line", pts: [sx, sy, sx + range(rng, -2, 2), sy + range(rng, -2, 2)],
            widthTiles: 0.1, colour: palette.crack!, alpha: 1,
          });
        }
      }
    }
    for (let i = 0; i < 16; i++) {
      const x = cx + range(rng, -half, half);
      const y = cy + range(rng, -half, half);
      if (!outside(x, y, 3)) continue;
      animated.push({
        shape: "circle", pts: [x, y, 0.12], colour: palette.mote!, alpha: 0.35,
        anim: { kind: "drift", phase: rng() * 6.28, periodSeconds: range(rng, 20, 40), amountTiles: range(rng, 1, 2.5) },
      });
    }
    for (let i = 0; i < 6; i++) {
      const x = cx + range(rng, -half, half);
      const y = cy + range(rng, -half, half);
      if (!outside(x, y, 6)) continue;
      animated.push({
        shape: "circle", pts: [x, y, range(rng, 4, 7)], colour: palette.glow!, alpha: 0.12,
        anim: { kind: "pulse", phase: rng() * 6.28, periodSeconds: range(rng, 8, 14), amountTiles: 0 },
      });
    }
  },
  celestial({ rng, cx, cy, half, still, animated, outside, palette }) {
    for (let i = 0; i < 16; i++) {
      const x = cx + range(rng, -half, half);
      const y = cy + range(rng, -half, half);
      if (!outside(x, y, 8)) continue;
      still.push({ shape: "circle", pts: [x, y, range(rng, 6, 14)], colour: rng() < 0.5 ? palette.nebulaA! : palette.nebulaB!, alpha: 0.12 });
    }
    for (let i = 0; i < 1100; i++) {
      const x = cx + range(rng, -half, half);
      const y = cy + range(rng, -half, half);
      if (!outside(x, y, 0.5)) continue;
      const radius = range(rng, 0.06, 0.2);
      if (animated.length < 40 && rng() < 0.22) {
        animated.push({
          shape: "circle", pts: [x, y, radius * 1.3], colour: palette.twinkle!, alpha: 0.7,
          anim: { kind: "pulse", phase: rng() * 6.28, periodSeconds: range(rng, 2, 6), amountTiles: 0 },
        });
      } else {
        still.push({ shape: "circle", pts: [x, y, radius], colour: palette.star!, alpha: range(rng, 0.35, 0.7) });
      }
    }
  },
  orrery({ rng, shape, cx, cy, half, still, animated, outside, palette }) {
    // The dial scales with the arena (radius 11.5 in the encounter): orbits at 4 and 7 tiles, hub ring, rim ticks.
    const radius = arenaExtentTiles(shape);
    const unit = radius / 11.5;
    const faint = { colour: palette.brass!, alpha: 0.22, widthTiles: 0.08 } as const;
    const ring = (r: number, alpha: number) => {
      const segments = 72;
      for (let i = 0; i < segments; i++) {
        const a = (i / segments) * Math.PI * 2;
        const b = ((i + 1) / segments) * Math.PI * 2;
        still.push({ shape: "line", pts: [cx + Math.cos(a) * r, cy + Math.sin(a) * r, cx + Math.cos(b) * r, cy + Math.sin(b) * r], ...faint, alpha });
      }
    };
    ring(4 * unit, 0.16);
    ring(7 * unit, 0.16);
    ring(1.6 * unit, 0.22);
    for (let bearing = 0; bearing < 360; bearing += 30) {
      const angle = (bearing * Math.PI) / 180;
      const [dx, dy] = [Math.cos(angle), Math.sin(angle)];
      still.push({ shape: "line", pts: [cx + dx * 10.4 * unit, cy + dy * 10.4 * unit, cx + dx * 10.9 * unit, cy + dy * 10.9 * unit], ...faint });
    }
    for (let i = 0; i < 160; i++) {
      const x = cx + range(rng, -half, half);
      const y = cy + range(rng, -half, half);
      if (!outside(x, y, 0.5)) continue;
      still.push({ shape: "circle", pts: [x, y, range(rng, 0.05, 0.14)], colour: palette.star!, alpha: range(rng, 0.25, 0.55) });
    }
    // Two large thin crescents far outside the floor, drifting slowly; still under reduced motion like every backdrop.
    for (const [index, ringRadius] of [radius + 12, radius + 20].entries()) {
      const start = rng() * Math.PI * 2;
      const outer: number[] = [];
      const inner: number[] = [];
      for (let i = 0; i <= 16; i++) {
        const angle = start + (i / 16) * 1.2;
        outer.push(cx + Math.cos(angle) * ringRadius, cy + Math.sin(angle) * ringRadius);
        inner.unshift(cx + Math.cos(angle) * (ringRadius - 0.35), cy + Math.sin(angle) * (ringRadius - 0.35));
      }
      animated.push({
        shape: "poly", pts: [...outer, ...inner], colour: palette.arc!, alpha: 0.5,
        anim: { kind: "drift", phase: index * 2.1, periodSeconds: 90 + index * 30, amountTiles: 2 },
      });
    }
  },
  foundry({ rng, cx, cy, half, still, animated, outside, palette }) {
    // Faint iron plates tile the ground; the floor covers the part under it, so only plates outside are kept.
    const plate = 4;
    const seam = 0.16;
    for (let y = cy - half; y < cy + half; y += plate) {
      for (let x = cx - half; x < cx + half; x += plate) {
        if (!outside(x + plate / 2, y + plate / 2, 0)) continue;
        still.push({
          shape: "poly", colour: palette.plate!, alpha: range(rng, 0.08, 0.16),
          pts: [x + seam, y + seam, x + plate - seam, y + seam, x + plate - seam, y + plate - seam, x + seam, y + plate - seam],
        });
      }
    }
    // Four large gear outlines far outside the floor: flat-topped blunt teeth round a soot hub, drifting very slowly.
    // shortcut: they drift rather than turn (Animation has no rotation); add a "turn" kind if the owner wants it.
    for (let g = 0; g < 4; g++) {
      const angle = ((g * 90 + 25) * Math.PI) / 180 + range(rng, -0.15, 0.15);
      const dist = range(rng, 25, 29);
      const [gx, gy] = [cx + Math.cos(angle) * dist, cy + Math.sin(angle) * dist];
      const radius = range(rng, 5, 7);
      const teeth = 12;
      const turn = rng() * Math.PI * 2;
      const outline: number[] = [];
      for (let i = 0; i < teeth; i++) {
        const pitch = (Math.PI * 2) / teeth;
        // Root start, tooth top start and end, root end: a trapezoid tooth whose top is half a pitch wide.
        for (const [offset, r] of [[0.08, 0.82], [0.2, 1], [0.5, 1], [0.62, 0.82]] as const) {
          const t = turn + (i + offset) * pitch;
          outline.push(gx + Math.cos(t) * radius * r, gy + Math.sin(t) * radius * r);
        }
      }
      const anim: Animation = { kind: "drift", phase: g * 1.7, periodSeconds: 90 + g * 20, amountTiles: 0.6 };
      animated.push({ shape: "poly", pts: outline, colour: palette.gear!, alpha: 0.6, anim });
      animated.push({ shape: "circle", pts: [gx, gy, radius * 0.62], colour: palette.base!, alpha: 1, anim });
    }
  },
  switchyard({ rng, shape, cx, cy, still, animated, outside, palette }) {
    // Pairs of rails with sleepers, laid outside the floor only (it is opaque and would hide them). Each track has a siding that leaves the main line and rejoins it.
    const gauge = 0.9;
    const length = 14;
    type Route = ReadonlyArray<readonly [number, number]>;
    const routes: readonly Route[] = [
      [[0, 0], [length, 0]],
      [[3, 0], [4.5, 0.9], [6, 2], [10, 2], [11.5, 0.9], [13, 0]],
    ];
    const offsetAt = (route: Route, s: number) => {
      const i = Math.max(0, route.findIndex((stop) => stop[0] >= s) - 1);
      const [[s0, o0], [s1, o1]] = [route[i]!, route[i + 1]!];
      return o0 + ((o1 - o0) * (s - s0)) / (s1 - s0);
    };
    const reach = arenaExtentTiles(shape);
    let kept = 0;
    for (let attempt = 0; attempt < 200 && kept < 10; attempt++) {
      const bearing = rng() * Math.PI * 2;
      const distance = reach + range(rng, 3, 12);
      const [x0, y0] = [cx + Math.cos(bearing) * distance, cy + Math.sin(bearing) * distance];
      const [ux, uy] = rng() < 0.5 ? [1, 0] : [0, 1];
      const at = (s: number, o: number): [number, number] => [x0 + ux * s - uy * o, y0 + uy * s + ux * o];
      const marks: Prim[] = [];
      for (const route of routes) {
        for (let i = 0; i < route.length - 1; i++)
          for (const side of [-0.5, 0.5])
            marks.push({ shape: "line", pts: [...at(route[i]![0], route[i]![1] + side * gauge), ...at(route[i + 1]![0], route[i + 1]![1] + side * gauge)], widthTiles: 0.18, colour: palette.steel!, alpha: 0.4 });
        for (let s = route[0]![0]; s <= route[route.length - 1]![0]; s += 1.1) {
          const o = offsetAt(route, s);
          marks.push({ shape: "line", pts: [...at(s, o - 0.7), ...at(s, o + 0.7)], widthTiles: 0.24, colour: palette.steel!, alpha: 0.28 });
        }
      }
      const lights = [at(-1, 0), at(length + 1, 0)];
      const ends = [...marks.flatMap((m) => [[m.pts[0]!, m.pts[1]!], [m.pts[2]!, m.pts[3]!]]), ...lights];
      if (!ends.every(([x, y]) => outside(x!, y!, 0))) continue;
      kept++;
      still.push(...marks);
      for (const [x, y] of lights)
        animated.push({ shape: "circle", pts: [x, y, 0.2], colour: palette.light!, alpha: 0.9, anim: { kind: "pulse", phase: rng() * 6.28, periodSeconds: range(rng, 5, 9), amountTiles: 0 } });
    }
  },
};

export function buildScenery(shape: ArenaShape, primaryArchetypeId: string): Scenery {
  const theme = themeFor(primaryArchetypeId);
  const half = Math.min(
    arenaExtentTiles(shape) + scenerySpreadTiles,
    maxTextureSidePixels / (2 * pixelsPerTile * bakeScale),
  );
  const palette = themePalettes[theme];
  const seed = [...theme].reduce((sum, ch) => (sum * 31 + ch.charCodeAt(0)) >>> 0, 17);
  const still: Prim[] = [];
  const animated: Prim[] = [];
  const { x: cx, y: cy } = shape.centerTiles;
  generators[theme]({
    rng: seededRandom(seed), shape, cx, cy, half, still, animated, palette,
    outside: (x, y, margin) => !insideArena(shape, x, y, margin + rimClearanceTiles),
  });
  const { x: cx2, y: cy2 } = shape.centerTiles;
  const square = (h: number) => [cx2 - h, cy2 - h, cx2 + h, cy2 - h, cx2 + h, cy2 + h, cx2 - h, cy2 + h];
  const base: Prim = { shape: "poly", pts: square(half), colour: palette.base!, alpha: 1 };
  const fade: Prim[] = [];
  const rect = (x1: number, y1: number, x2: number, y2: number, alpha: number) =>
    fade.push({ shape: "poly", pts: [x1, y1, x2, y1, x2, y2, x1, y2], colour: presentation.background, alpha });
  for (let i = 0; i < edgeFadeTiles; i++) {
    // One-tile strips along each edge, ramping from clear (inner) to opaque (outer).
    const alpha = 1 - i / edgeFadeTiles;
    const o = half - i;
    rect(cx2 - half, cy2 - o, cx2 + half, cy2 - o + 1, alpha);
    rect(cx2 - half, cy2 + o - 1, cx2 + half, cy2 + o, alpha);
    rect(cx2 - o, cy2 - half, cx2 - o + 1, cy2 + half, alpha);
    rect(cx2 + o - 1, cy2 - half, cx2 + o, cy2 + half, alpha);
  }
  return { baseColour: palette.base!, baseHalfTiles: half, centre: { x: cx, y: cy }, still: [base, ...still, ...rimPrims(shape), ...fade], animated: animated.slice(0, maxAnimatedPrims) };
}

/** Animated alpha factor and offset at `seconds`; both pure so a test can pin them. */
export function animationAt(anim: Animation, seconds: number): { alpha: number; dx: number; dy: number } {
  const turn = (seconds / anim.periodSeconds) * Math.PI * 2 + anim.phase;
  if (anim.kind === "pulse") return { alpha: 0.55 + 0.45 * Math.sin(turn), dx: 0, dy: 0 };
  return { alpha: 1, dx: Math.sin(turn) * anim.amountTiles, dy: Math.cos(turn * 0.7) * anim.amountTiles * 0.6 };
}
