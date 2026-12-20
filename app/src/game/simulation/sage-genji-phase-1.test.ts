import { expect, test } from "vitest";
import type { Vector2 } from "../models";
import { apart, atTime, CONFIG, distance, expectBearings, expectTimes, from, polar, SLOW, volleysOf, watch, type Run } from "./sage-genji-test-support";
import { createSimulation } from "./simulation";
import { IDLE_INPUT as idle } from "./test-support";

// Phase 1, Unyielding Water on Stone, against sheets/genji.md. The numbers are the sheet's, typed here and not read from our data.
let memo: Run | undefined;
const idleRun = (): Run => (memo ??= watch(0, 62));

const A = [59.2, 14.5, 38.2, 67.2, 23.2, 50.6, 2.1, 27.9, 55.6, 14.6, 21.9, 50.8, 11.8, 50.5, 38.9, 1.6, 42.2, 14.5, 60.8, 33.8, 9.0, 50.6, 36.9, 16.6, 55.1, 14.6, 40.5, 68.1, 23.2, 50.6, 71.7, 25.9, 54.3, 14.6, 18.4, 48.2, 10.4, 50.6, 35.6, 71.9, 41.9, 14.6, 59.9, 35.2, 10.6, 50.6, 45.2, 21.2, 56.6, 14.6, 41.1, 68.0, 22.8, 50.6, 68.9, 23.5, 52.8, 14.6, 14.7, 45.5, 9.1, 50.6, 32.4, 70.4, 42.0, 14.6, 59.7, 37.9];
const SPOTS: [number, number, number][] = [[-6, -9, -123.69], [-6, 9, 123.69], [0, -9.75, -90], [0, 9.75, 90], [6, -9, -56.31], [6, 9, 56.31]];
const TRIPLES = [[-5, 0, 7], [-5, -1, 3], [-4, 2, 6], [-6, -2, 4], [-1, 3, 6], [-6, 0, 4], [-4, 0, 6], [-3, 1, 5]];
/** Genji's place at time t: north at 1.40625 tiles/s to radius 4.5, then clockwise at 19.1 degrees a second. */
const bossAt = (t: number): Vector2 => (t < 3.2 ? { x: 0, y: -1.40625 * t } : polar(4.5, -90 + 19.1 * (t - 3.2)));

test("Sage Genji's encounter: Training rules version, his arena, a body of 2.0 x 2.0 on his position, with no offset", () => {
  expect(CONFIG.rulesVersion).toBe("sage-genji-paladin-v1");
  expect(CONFIG.arena.shape).toMatchObject({ halfWidthTiles: 7.5, halfHeightTiles: 9.5 });
  const state = createSimulation(CONFIG, 1);
  expect(state.player.positionTiles).toEqual({ x: 0, y: 4 });
  expect(state.enemies.map((enemy) => enemy.archetypeId)).toEqual(["genji-sage", "genji-rig-1", "genji-lantern"]);
  const boss = CONFIG.archetypes["genji-sage"]!;
  const [xs, ys] = [boss.verticesTiles.map((point) => point.x), boss.verticesTiles.map((point) => point.y)];
  expect([Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys), boss.bodyOffsetYTiles]).toEqual([2, 2, undefined]);
});

test("the phase clears at 60 s alone, silences the player throughout, and ends in 36 s beside the lantern (the clock runs 5/3 times within 1.75 tiles)", { timeout: SLOW }, () => {
  expect(idleRun().seconds).toBeCloseTo(60, 1);
  expect(idleRun().end).toBe("cleared");
  expect(idleRun().silenced).toBe(true);
  const near = watch(0, 70, { x: 0, y: 0 }, (state) => {
    const lantern = state.enemies.find((enemy) => enemy.archetypeId === "genji-lantern")?.positionTiles ?? { x: 0, y: 0 };
    const move = { x: lantern.x - state.player.positionTiles.x, y: lantern.y - state.player.positionTiles.y };
    return distance(lantern, state.player.positionTiles) > 0.5 ? { ...idle, moveVector: move } : idle;
  });
  expect(near.seconds).toBeGreaterThan(35.5);
  expect(near.seconds).toBeLessThan(36.5);
});

test("Genji walks north to 4.5 tiles in 3.2 s and then clockwise at 19.1 degrees a second; the lantern circles 4.3 tiles out from 1.7 s", { timeout: SLOW }, () => {
  for (const t of [2, 4, 10, 30, 58]) expect(distance(atTime(idleRun().boss, t), bossAt(t))).toBeLessThan(0.1);
  for (const t of [2, 10, 30, 58]) expect(distance(atTime(idleRun().lantern, t), polar(4.3, 28.88 + 19.1 * t))).toBeLessThan(0.1);
});

test("row 1: twenty water waves, four in each of five arms, leave Genji every 0.6 s from 1.8 s, one start angle from the list of 68 each; the volley due at 60.0 s still leaves", { timeout: SLOW }, () => {
  const volleys = volleysOf(idleRun(), "genji-g-6");
  expectTimes(volleys, Array.from({ length: 98 }, (_, j) => 1.8 + 0.6 * j));
  volleys.forEach((volley, j) => {
    expectBearings(volley, [0, 1, 2, 3, 4].flatMap((arm) => [0, 1, 2, 3].map((shot) => A[j % 68]! + 72 * arm + 14.3 * shot)), 0.01);
    for (const shot of volley) expect(distance(shot.position, bossAt(1.8 + 0.6 * j))).toBeLessThan(0.3);
  });
  // The three places the sheet gives for the first volleys.
  expect(distance(volleys[0]![0]!.position, { x: 0, y: -2.531 })).toBeLessThan(0.15);
  expect(distance(volleys[1]![0]!.position, { x: 0, y: -3.375 })).toBeLessThan(0.15);
  expect(distance(volleys[2]![0]!.position, { x: 0, y: -4.219 })).toBeLessThan(0.15);
});

test("row 2: a warning flies north from each of six spots every 6.6 s", { timeout: SLOW }, () => {
  const warnings = volleysOf(idleRun(), "genji-h2-35");
  expectTimes(warnings, Array.from({ length: 10 }, (_, k) => 6.6 * k));
  for (const volley of warnings) {
    expectBearings(volley, Array(6).fill(270), 0.01);
    for (const [x, y] of SPOTS) expect(volley.filter((shot) => distance(shot.position, { x, y }) < 0.3)).toHaveLength(1);
  }
});

test("rows 3 to 5: from each spot two opposite bolts leave once, twice and three times a cycle, 1.0 s after the warning", { timeout: SLOW }, () => {
  for (const [x, y, b] of SPOTS) {
    for (const [projectile, aim, offsets] of [["genji-h2-18", b + 90, [1.0]], ["genji-h2-19", b - 140, [1.0, 1.4]], ["genji-h2-20", b - 100, [1.0, 1.4, 1.8]]] as const) {
      const shots = from(idleRun(), projectile, { x, y }, 0.5);
      const times = Array.from({ length: 9 }, (_, k) => offsets.map((offset) => offset + 6.6 * k)).flat();
      const volleys: typeof shots[] = [];
      for (const shot of shots) (volleys.at(-1)?.[0]?.time === shot.time ? volleys.at(-1)! : volleys[volleys.push([]) - 1]!).push(shot);
      expectTimes(volleys, times);
      for (const volley of volleys) expectBearings(volley, [aim, aim + 180], 0.01);
    }
  }
});

type Line = { name: string; projectile: string; heading: number; events: number[]; volleys: number; wall: "x" | "y"; at: number };
const LINES: Line[] = [
  { name: "west", projectile: "genji-ha-27", heading: 0, events: [0, 3, 5, 7, 9, 11, 13, 15], volleys: 3, wall: "x", at: -8 },
  { name: "east", projectile: "genji-ha-27", heading: 180, events: [2, 3, 5, 7, 9, 11, 13, 15], volleys: 3, wall: "x", at: 8 },
  { name: "north", projectile: "genji-hb-8", heading: 90, events: [1, 4, 6, 8, 10, 12, 14], volleys: 4, wall: "y", at: -10 },
  { name: "south", projectile: "genji-hb-8", heading: 270, events: [3, 4, 6, 8, 10, 12, 14], volleys: 4, wall: "y", at: 10 },
];

test("rows 6 and 7: three or four volleys 0.4 s apart leave one of eight triples of places on the walls, at events 3.8 s apart", { timeout: SLOW }, () => {
  for (const line of LINES) {
    const volleys = volleysOf(idleRun(), line.projectile, (shot) => apart(shot.bearing, line.heading) < 0.01);
    expectTimes(volleys, line.events.flatMap((k) => Array.from({ length: line.volleys }, (_, i) => 0.4 + 3.8 * k + 0.4 * i)));
    line.events.forEach((_, event) => {
      const group = volleys.slice(event * line.volleys, (event + 1) * line.volleys);
      const along = (shot: { position: Vector2 }) => shot.position[line.wall === "x" ? "y" : "x"];
      for (const volley of group) {
        expectBearings(volley, Array(3).fill(line.heading), 0.01);
        const places = volley.map(along).sort((a, b) => a - b);
        // The shot has flown for at most two steps along its heading, which does not change its place across the line.
        expect(TRIPLES.some((triple) => triple.slice().sort((a, b) => a - b).every((v, i) => Math.abs(v - places[i]!) < 0.01))).toBe(true);
        for (const shot of volley) expect(Math.abs(shot.position[line.wall] - line.at)).toBeLessThan(0.4);
      }
      // One draw for the whole event: every volley of it leaves the same three places.
      for (const volley of group) expect(volley.map(along).sort((a, b) => a - b)).toEqual(group[0]!.map(along).sort((a, b) => a - b));
    });
  }
});

