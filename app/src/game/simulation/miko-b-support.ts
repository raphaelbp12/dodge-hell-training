import { expect } from "vitest";
import { primaryArchetype } from "../config/encounter/lookup";
import type { Vector2 } from "../models";
import { MIKO, TIME_SLACK, apart, distance, record, type Recording, type Shot } from "./miko-test-support";

// Helpers of Dancer Miko's last phases (Floral Burst, Youthful Spring, Finale): a phase is found by its id, never by its number.
export const phaseIndexOf = (id: string): number => {
  const index = primaryArchetype(MIKO).phases.findIndex((phase) => phase.id === id);
  if (index < 0) throw new Error(`no phase ${id}`);
  return index;
};

/** Records `seconds` of the phase with this id; options as in `record`. */
export const recordPhase = (id: string, seconds: number, options: { player?: Vector2; seed?: number } = {}): Recording =>
  record({ phase: phaseIndexOf(id), seconds, ...options });

/** The shots of the volleys of one time, grouped by step and sorted by time. */
export const byTime = (shots: Shot[]): Shot[][] => {
  const groups = new Map<number, Shot[]>();
  for (const shot of shots) groups.set(shot.time, [...(groups.get(shot.time) ?? []), shot]);
  return [...groups.entries()].sort((a, b) => a[0] - b[0]).map(([, group]) => group);
};

/** The eight leaf fires of the sheet (docs/exalted-sanctum/sheets/miko.md, "The Eight Leaf Fires"): place, first time, gap, middle bearing. */
export const LEAF_FIRES = [
  { place: { x: 4.8, y: -10 }, first: 0, every: 0.8, middle: 45 },
  { place: { x: -4.8, y: -10 }, first: 0, every: 0.8, middle: 135 },
  { place: { x: -4.8, y: 10 }, first: 0, every: 0.8, middle: 225 },
  { place: { x: 4.8, y: 10 }, first: 0, every: 0.8, middle: 315 },
  { place: { x: 8, y: -6.8 }, first: 1, every: 1, middle: 225 },
  { place: { x: -8, y: -6.8 }, first: 1, every: 1, middle: 315 },
  { place: { x: -8, y: 6.8 }, first: 1, every: 1, middle: 45 },
  { place: { x: 8, y: 6.8 }, first: 1, every: 1, middle: 135 },
];

/** Each leaf fire fires a fan of three, 15 degrees apart, on its times, the middle shot within 17.5 degrees of the sheet's middle. */
export function expectLeafFires(rec: Recording, seconds: number): void {
  for (const fire of LEAF_FIRES) {
    const fans = byTime(rec.shots.filter((shot) => shot.projectile === "miko-leaf" && distance(shot.position, fire.place) < 0.5));
    const due = Math.floor((seconds - fire.first - 0.1) / fire.every) + 1;
    expect(fans.length).toBeGreaterThanOrEqual(due - 1);
    fans.forEach((fan, index) => {
      expect(Math.abs(fan[0]!.time - (fire.first + fire.every * index))).toBeLessThanOrEqual(TIME_SLACK);
      expect(fan).toHaveLength(3);
      const [low, middle, high] = fan.map((shot) => shot.bearing).sort((a, b) => a - b);
      expect(high! - middle!).toBeCloseTo(15, 3);
      expect(middle! - low!).toBeCloseTo(15, 3);
      expect(apart(middle!, fire.middle)).toBeLessThanOrEqual(17.5 + 1e-6);
    });
  }
}
