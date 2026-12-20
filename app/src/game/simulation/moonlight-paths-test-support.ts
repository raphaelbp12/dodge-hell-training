import type { Vector2 } from "../models";
import type { Fight } from "./moonlight-fight-test-support";

// The script moves a dancer by chasing a point of the phase's path at 8 tiles/s (`Follow`, MoonlightVillage.cs.txt:390), so from a
// few seconds into a phase she stands on that path wherever she started. The paths are the script's formulas (MvPaths in
// MoonlightVillage.Festival.cs.txt), typed here with s the seconds since the phase began; angles are degrees, 0 east, 90 south.
export const SLOW = 240_000;
export const off = (r: number, degrees: number): Vector2 => ({ x: r * Math.cos((degrees * Math.PI) / 180), y: r * Math.sin((degrees * Math.PI) / 180) });
export const loop = (speed: number, ...pts: number[]) => (s: number): Vector2 => {
  const n = pts.length / 2;
  const len = Array.from({ length: n }, (_, i) => Math.hypot(pts[2 * ((i + 1) % n)]! - pts[2 * i]!, pts[2 * ((i + 1) % n) + 1]! - pts[2 * i + 1]!));
  let at = (speed * s) % len.reduce((a, b) => a + b, 0);
  for (let i = 0; i < n; i++) {
    if (at > len[i]! && i < n - 1) {
      at -= len[i]!;
      continue;
    }
    const j = (i + 1) % n;
    const f = len[i]! <= 0 ? 0 : Math.min(1, at / len[i]!);
    return { x: pts[2 * i]! + (pts[2 * j]! - pts[2 * i]!) * f, y: pts[2 * i + 1]! + (pts[2 * j + 1]! - pts[2 * i + 1]!) * f };
  }
  return { x: pts[0]!, y: pts[1]! };
};
const diamond = loop(2.47, 7, 0, 0, 7, -7, 0, 0, -7);

export type Path = ((s: number) => Vector2) | null;
// Kaguya: 1 Rhythm (not compared: it is the first phase and starts at the fight's start, where the script's walk at 6 tiles/s begins), 2 Thunder Dome, 3 Chorus, 4 Lightning Rod, 5 Sonic Projection, 6 Unfaltering Drums, 7 the finale.
export const KAGUYA: Path[] = [
  null,
  (s) => off(1.15, -35.8 * s),
  (s) => off(0.49, -45.9 * s),
  () => ({ x: 0, y: 0 }),
  (s) => off(2.4, -31 * s),
  (s) => off(0.78, -71.5 * s),
  loop(2.2, -2.2, -1.2, 2.2, -1.2, 0, 2.5),
];
// Genji: 1 Unyielding Water, 2 Bursting Fountain, 3 Torrent, 4 Crashing Waves (not compared: the script walks to the sides in an order drawn at random, at a speed it works out from the time left, `Walk()` in Festival.cs.txt:1213, so its path has no formula), 5 Downpour, 6 Converging Tides, 7 Surging Rapids, 8 Tears in the Rain.
export const GENJI: Path[] = [
  (s) => (s < 3.2 ? off((4.5 * s) / 3.2, -90) : off(4.5, -90 + 19.1 * (s - 3.2))),
  (s) => ({ x: 2.8 * Math.sin(0.83 * s), y: 2.8 * Math.sin(1.21 * s + 1) }),
  () => ({ x: 0, y: 0 }),
  null,
  (s) => (s < 2.9 ? { x: (7 * s) / 2.9, y: 0 } : diamond(s - 2.9)),
  (s) => off(4, 20.1 * s),
  (s) => off(9, -73 - 16.25 * s),
  loop(1, 0, -3.5, 1.6, -3.5, -1.6, -3.5),
];

/** The worst distance of the boss from the path of each phase, from 2.1 s of the phase on, over a recorded whole fight. */
export function worstOf(fight: Fight, paths: Path[]): number[] {
  const result = paths.map(() => 0);
  for (const step of fight.steps) {
    const { boss } = step;
    const path = paths[boss.phaseIndex];
    const s = step.elapsed - boss.phaseEnteredAtSeconds;
    if (!path || boss.resting || s < 2.1) continue;
    const at = path(s);
    result[boss.phaseIndex] = Math.max(result[boss.phaseIndex]!, Math.hypot(boss.position.x - at.x, boss.position.y - at.y));
  }
  return result;
}
