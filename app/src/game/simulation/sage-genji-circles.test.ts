import { expect, test } from "vitest";
import type { Vector2 } from "../models";
import { CONFIG, distance, SLOW, STEP } from "./sage-genji-test-support";
import { advanceSimulation, createSimulation } from "./simulation";
import { IDLE_INPUT as idle } from "./test-support";

// The six circling shots against the sheet's formula (sheets/genji.md, "Circle"): straight for 0.333 s at the shot's own speed,
// then a circle round the point it left, 60.06 degrees/s counter-clockwise (the bearing falls), at the speed v2.
const OMEGA = (60.06 * Math.PI) / 180;
const SHOTS: [string, number, number, number][] = [
  // id, speed, v2, drilled phase index
  ["genji-h1-19", 3, 1.0472, 2],
  ["genji-h1-20", 6, 2.0944, 2],
  ["genji-h1-21", 9, 3 * 1.0472, 2],
  ["genji-h2-18", 3, 1.0472, 0],
  ["genji-h2-19", 6, 2.0944, 0],
  ["genji-h2-20", 7, 2.4435, 2],
];

function track(phase: number, id: string): { time: number; position: Vector2; theta: number }[] {
  const state = createSimulation(CONFIG, 20261219, { drill: { phaseIndices: [phase], loop: false } });
  state.player.positionTiles = { x: -6.5, y: 8 };
  let shardId = -1;
  let theta = 0;
  const rows: { time: number; position: Vector2; theta: number }[] = [];
  while (state.phase === "playing" && state.elapsedSeconds < 12) {
    state.player.healthHp = 1e9;
    advanceSimulation(state, STEP, idle);
    if (shardId < 0) {
      const shard = state.shards.find((s) => s.projectileId === id);
      if (shard) {
        shardId = shard.id;
        theta = shard.spawnOrientationRadians;
      }
    }
    const shard = state.shards.find((s) => s.id === shardId);
    if (shard) rows.push({ time: state.elapsedSeconds, position: { ...shard.positionTiles }, theta });
    else if (shardId >= 0 && rows.length > 0) break;
  }
  return rows;
}

test.each(SHOTS)("%s flies straight 0.333 s, then circles its launch point at 60.06 deg/s, as the sheet's formula says", { timeout: SLOW }, (id, v1, v2, phase) => {
  const rows = track(phase, id);
  expect(rows.length).toBeGreaterThan(60);
  const first = rows[0]!;
  const theta = first.theta;
  // The shot was seen one step after it left; its launch point is one step back along the heading.
  const launch = { x: first.position.x - v1 * STEP * Math.cos(theta), y: first.position.y - v1 * STEP * Math.sin(theta) };
  const at = (age: number): Vector2 => {
    const straight = Math.min(age, 1 / 3);
    const p = { x: launch.x + v1 * straight * Math.cos(theta), y: launch.y + v1 * straight * Math.sin(theta) };
    const s = Math.max(0, age - 1 / 3);
    // The circle leaves at a right angle to the line from the launch point (turnDegrees -90): heading theta - 90 degrees, then falling.
    const h = theta - Math.PI / 2;
    return { x: p.x - (v2 / OMEGA) * (Math.sin(h - OMEGA * s) - Math.sin(h)), y: p.y + (v2 / OMEGA) * (Math.cos(h - OMEGA * s) - Math.cos(h)) };
  };
  for (const age of [0.2, 1.0, 2.5, 5.0]) {
    // Also: the circle's centre is the launch point.
    const row = rows.reduce((best, r) => (Math.abs(r.time - first.time - age) < Math.abs(best.time - first.time - age) ? r : best));
    const have = row.time - first.time + STEP;
    const radius = v2 / OMEGA;
    const bearingOf = (p: Vector2) => (Math.atan2(p.y - launch.y, p.x - launch.x) * 180) / Math.PI;
    const turn = Math.abs(((bearingOf(row.position) - bearingOf(at(have)) + 540) % 360) - 180);
    if (age <= 0.3) expect(distance(row.position, at(have)), `${id} straight leg`).toBeLessThan(1e-6);
    else {
      // The engine's turn is stepwise: it wanders from the ideal circle by up to 4 percent of the radius and 3.6 degrees round it.
      expect(Math.abs(distance(row.position, launch) - radius), `${id} radius at ${age} s`).toBeLessThan(0.06 * radius);
      expect(turn, `${id} angle at ${age} s`).toBeLessThan(4);
    }
  }
  // The circle's radius is v2 / 60.06 degrees: 1.0, 2.0, 2.33 or 3.0 tiles.
  expect(v2 / OMEGA).toBeCloseTo({ "1.0472": 1, "2.0944": 2, "3.1416": 3, "2.4435": 2.33 }[v2.toFixed(4)]!, 1);
});
