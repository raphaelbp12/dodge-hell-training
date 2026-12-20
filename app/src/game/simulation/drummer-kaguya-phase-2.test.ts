import { expect, test } from "vitest";
import { IDLE_INPUT } from "./test-support";
import { advanceSimulation, createSimulation } from "./simulation";
import type { Vector2 } from "../models";
import { apart, bossAt, CONFIG, distance, expectVolley, fight, headings, polar, SLOW, volleyAt, wrap, type Run } from "./kaguya-test-support";

// Thunder Dome against its sheet, docs/exalted-sanctum/sheets/kaguya.md. The numbers are the sheet's, typed here and
// not read from our data. Run as a drill of the phase (found by its id), 47 s alone in a far corner.
const PHASE = CONFIG.archetypes["kaguya-drummer"]!.phases.findIndex((phase) => phase.id === "phase-2-thunder-dome");
let memo: Run | undefined;
const run = (): Run => (memo ??= fight({ phase: PHASE, seconds: 47 }));
const her = (time: number) => polar(1.15, -35.8 * time);

test("the phase is found by its id, clears after 46.4 s of the survive clock, and she circles at radius 1.15, 35.8 degrees a second counter-clockwise", { timeout: SLOW }, () => {
  expect(PHASE).toBeGreaterThanOrEqual(0);
  expect(run().end).toBe("cleared");
  expect(run().seconds).toBeCloseTo(46.4, 1);
  for (const time of [1.1, 3, 10, 25, 44]) expect(distance(bossAt(run(), time), her(time)), `boss at ${time}`).toBeLessThan(0.15);
});

test("2.1: three bolts from her body, 0.8 s apart, from 270, then +60 and -30 by turns", { timeout: SLOW }, () => {
  // The script fires `Mv.Volley(C.Dancer, ...)`: from where she stands at that moment, on the path or not. In a drill she starts at the centre and walks 0.13 tiles a step to the circle, hence 0.3 on the first.
  expectVolley(run(), "kaguya-k-4", 0.016, headings([270, 30, 150]), { from: bossAt(run(), 0.016), tiles: 0.3 });
  expectVolley(run(), "kaguya-k-4", 0.8, headings([330, 90, 210]), { from: bossAt(run(), 0.8), tiles: 0.1 });
  expectVolley(run(), "kaguya-k-4", 1.6, headings([300, 60, 180]), { from: bossAt(run(), 1.6), tiles: 0.1 });
  // 270, 330, 300, 360, 330, 390, ...: volley k starts at 270 + 30 (k / 2) or 330 + 30 ((k - 1) / 2).
  for (const k of [3, 4, 5, 20, 40, 55]) {
    const first = k % 2 === 0 ? 270 + 30 * (k / 2) : 330 + 30 * ((k - 1) / 2);
    expectVolley(run(), "kaguya-k-4", 0.8 * k, headings([first, first + 120, first + 240]), { from: her(0.8 * k), tiles: 0.1 });
  }
});

/** The 18 shots of one dome ring lie on the circle of radius 12 around `place` and fly at `turn` from it. */
function dome(shots: ReturnType<typeof volleyAt>, place: { x: number; y: number }, turn: number) {
  expect(shots).toHaveLength(18);
  const angles = shots.map((shot) => {
    expect(Math.abs(distance(shot.position, place) - 12), "on the circle of 12").toBeLessThan(0.1);
    const a = wrap((Math.atan2(shot.position.y - place.y, shot.position.x - place.x) * 180) / Math.PI);
    expect(apart(shot.bearing, a + turn), "heading from the circle").toBeLessThan(0.8);
    return a;
  });
  return angles.sort((a, b) => a - b);
}

test("2.2 and 2.3: 23 domes, each two rings of two opposite arcs of nine shots, the second 0.2 s later and 7.5 degrees on", { timeout: SLOW }, () => {
  const times = [2.6, 4.4, 6.2, 8.0, 9.8, 11.6, 13.4, 16.2, 18.0, 19.8, 21.6, 23.4, 25.2, 27.0, 29.8, 31.6, 33.4, 35.2, 37.0, 38.8, 40.6, 43.4, 45.2];
  expect(times).toHaveLength(23);
  const kinds = [3, 2, 2, 3, 2, 3, 3]; // the sheet's proposed order; K-3 heads a + 225 and K-2 a + 135
  times.forEach((time, i) => {
    const kind = kinds[i % 7]!;
    const place = her(time);
    const first = dome(volleyAt(run(), `kaguya-k-${kind}`, time), place, kind === 2 ? 135 : 225);
    const second = dome(volleyAt(run(), `kaguya-k-${kind}`, time + 0.2), place, kind === 2 ? 135 : 225);
    const jumps = first.map((a, k) => wrap(first[(k + 1) % 18]! - a)).filter((step) => Math.abs(step - 15) > 0.8);
    expect(jumps, `two openings at ${time}`).toHaveLength(2);
    expect(first.every((a) => first.some((b) => apart(b, a + 180) < 0.8)), `opposite arcs at ${time}`).toBe(true);
    expect(second.every((a) => first.some((b) => apart(b + 7.5, a) < 0.8)), `7.5 on at ${time}`).toBe(true);
  });
  const rings = new Set(run().shots.filter((s) => /kaguya-k-[23]$/.test(s.projectile)).map((s) => s.time.toFixed(1)));
  expect(rings.size).toBe(46);
});

test("2.4 and 2.5: the mark, five pairs of two shots 15 degrees apart and twelve booms, on the circle of radius 6 at 30 + 100 j degrees, every 2.81 s", { timeout: SLOW }, () => {
  const marks = [{ x: 5.2, y: 3.0 }, { x: -3.86, y: 4.6 }, { x: -3.86, y: -4.6 }];
  const seen = new Set<number>();
  const pairsSeen: Run["shots"] = [];
  const pairs = [-15, 0, 57, 72, 129, 144, 201, 216, 273, 288];
  // A mark turns into its shot on the spot (the same shard changes its shot), so the pairs are read from the shards.
  const turned = fight({
    phase: PHASE,
    seconds: 16,
    input: (state) => {
      for (const shard of state.shards)
        if (shard.projectileId === "kaguya-ha-12" && !seen.has(shard.id)) {
          seen.add(shard.id);
          pairsSeen.push({ projectile: "kaguya-ha-12", time: state.elapsedSeconds, position: { ...shard.spawnPositionTiles }, bearing: wrap((shard.spawnOrientationRadians * 180) / Math.PI) });
        }
      return IDLE_INPUT;
    },
  });
  expect(turned.end).toBe("playing");
  marks.forEach((mark, j) => {
    expectVolley({ ...run(), shots: pairsSeen }, "kaguya-ha-12", 9.83 + 2.81 * j, headings(pairs), { from: mark, tiles: 0.05 });
    expectVolley(run(), "kaguya-ha-13", 10.03 + 2.81 * j, headings(Array.from({ length: 12 }, (_, k) => 180 + 30 * k)), { from: mark, tiles: 0.05 });
  });
  // Our mark shows the pairs from 8.45 s, 1.38 s before they fly.
  expectVolley(run(), "kaguya-mark", 8.45, headings(pairs), { from: marks[0]!, tiles: 0.05 });
});

test("2.1 in a whole fight: the first volley leaves from where she stands when the phase begins, about 7 tiles from the circle, as the script's Mv.Volley(C.Dancer)", { timeout: SLOW }, () => {
  const state = createSimulation(CONFIG, 20261219);
  let found: { shot: Vector2; boss: Vector2 } | undefined;
  while (state.phase === "playing" && state.elapsedSeconds < 150 && found === undefined) {
    state.player.healthHp = 1e9;
    advanceSimulation(state, CONFIG.simulation.fixedStepSeconds, IDLE_INPUT);
    const shard = state.shards.find((one) => one.projectileId === "kaguya-k-4");
    const boss = state.enemies.find((enemy) => enemy.archetypeId === "kaguya-drummer")!;
    if (shard !== undefined) found = { shot: { ...shard.spawnPositionTiles }, boss: { ...boss.positionTiles } };
  }
  expect(found).toBeDefined();
  expect(distance(found!.shot, found!.boss)).toBeLessThan(0.3);
  expect(distance(found!.shot, { x: 0, y: 0 })).toBeGreaterThan(5);
});
