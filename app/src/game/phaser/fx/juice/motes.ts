import type { Rng } from "./particle-field";

export type Mote = { x: number; y: number; vx: number; vy: number; phase: number };

export type View = Readonly<{ x: number; y: number; width: number; height: number }>;

/** Slow dust drifting through the camera view; wraps at the view edges so the count stays fixed. */
export function createMotes(count: number, view: View, rng: Rng): Mote[] {
  return Array.from({ length: count }, () => ({
    x: view.x + rng() * view.width,
    y: view.y + rng() * view.height,
    vx: (rng() - 0.5) * 8,
    vy: -2 - rng() * 6,
    phase: rng() * Math.PI * 2,
  }));
}

export function stepMotes(motes: Mote[], view: View, deltaSeconds: number): void {
  for (const m of motes) {
    m.phase += deltaSeconds;
    m.x += (m.vx + Math.sin(m.phase) * 3) * deltaSeconds;
    m.y += m.vy * deltaSeconds;
    m.x = wrap(m.x, view.x, view.width);
    m.y = wrap(m.y, view.y, view.height);
  }
}

function wrap(value: number, start: number, length: number): number {
  return start + ((((value - start) % length) + length) % length);
}
