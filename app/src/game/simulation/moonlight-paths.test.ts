import { expect, test } from "vitest";
import { encounterConfigOf } from "../config/encounter/authored";
import type { Vector2 } from "../models";
import { advanceSimulation, createSimulation } from "./simulation";
import { IDLE_INPUT } from "./test-support";

// The script moves a dancer by chasing a point of the phase's path at 8 tiles/s (`Follow`, MoonlightVillage.cs.txt:390), so from a
// few seconds into a phase she stands on that path wherever she started. The paths are the script's formulas (MvPaths in
// MoonlightVillage.Festival.cs.txt), typed here with s the seconds since the phase began; angles are degrees, 0 east, 90 south.
const SLOW = 240_000;
const off = (r: number, degrees: number): Vector2 => ({ x: r * Math.cos((degrees * Math.PI) / 180), y: r * Math.sin((degrees * Math.PI) / 180) });
const loop = (speed: number, ...pts: number[]) => (s: number): Vector2 => {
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

type Path = ((s: number) => Vector2) | null;
// Kaguya: 1 Rhythm (not compared: it is the first phase and starts at the fight's start, where the script's walk at 6 tiles/s begins), 2 Thunder Dome, 3 Chorus, 4 Lightning Rod, 5 Sonic Projection, 6 Unfaltering Drums, 7 the finale.
const KAGUYA: Path[] = [
  null,
  (s) => off(1.15, -35.8 * s),
  (s) => off(0.49, -45.9 * s),
  () => ({ x: 0, y: 0 }),
  (s) => off(2.4, -31 * s),
  (s) => off(0.78, -71.5 * s),
  loop(2.2, -2.2, -1.2, 2.2, -1.2, 0, 2.5),
];
// Genji: 1 Unyielding Water, 2 Bursting Fountain, 3 Torrent, 4 Crashing Waves (not compared: the script walks to the sides in an order drawn at random, at a speed it works out from the time left, `Walk()` in Festival.cs.txt:1213, so its path has no formula), 5 Downpour, 6 Converging Tides, 7 Surging Rapids, 8 Tears in the Rain.
const GENJI: Path[] = [
  (s) => (s < 3.2 ? off((4.5 * s) / 3.2, -90) : off(4.5, -90 + 19.1 * (s - 3.2))),
  (s) => ({ x: 2.8 * Math.sin(0.83 * s), y: 2.8 * Math.sin(1.21 * s + 1) }),
  () => ({ x: 0, y: 0 }),
  null,
  (s) => (s < 2.9 ? { x: (7 * s) / 2.9, y: 0 } : diamond(s - 2.9)),
  (s) => off(4, 20.1 * s),
  (s) => off(9, -73 - 16.25 * s),
  loop(1, 0, -3.5, 1.6, -3.5, -1.6, -3.5),
];

/** Whole fight, the player a) idle in a corner b) standing where the lantern last stood; the worst distance from the path from 2 s of each phase on. */
function worst(encounter: string, bossId: string, paths: Path[], follow: boolean): number[] {
  const config = encounterConfigOf(encounter);
  const step = config.simulation.fixedStepSeconds;
  const state = createSimulation(config, 20261219);
  const result = paths.map(() => 0);
  let stand: Vector2 = { x: -6.5, y: 8 };
  const lanternId = encounter === "sage-genji" ? "genji-lantern" : "kaguya-lantern";
  while (state.phase === "playing" && state.elapsedSeconds < 520) {
    state.player.healthHp = 1e9;
    state.player.positionTiles = { ...stand };
    advanceSimulation(state, step, IDLE_INPUT);
    const boss = state.enemies.find((enemy) => enemy.archetypeId === bossId);
    if (!boss) break;
    const lantern = state.enemies.find((enemy) => enemy.archetypeId === lanternId);
    if (follow && lantern) stand = { ...lantern.positionTiles };
    const path = paths[boss.phaseIndex];
    const s = state.elapsedSeconds - boss.phaseEnteredAtSeconds;
    if (!path || boss.restUntilTick !== undefined || s < 2.1) continue;
    const at = path(s);
    result[boss.phaseIndex] = Math.max(result[boss.phaseIndex]!, Math.hypot(boss.positionTiles.x - at.x, boss.positionTiles.y - at.y));
  }
  return result;
}

/** Each phase on its own (a drill), the dancer put at a corner of the arena first: the worst distance from the path from 2.5 s on. */
function worstFrom(encounter: string, bossId: string, paths: Path[], start: Vector2): number[] {
  const config = encounterConfigOf(encounter);
  const step = config.simulation.fixedStepSeconds;
  return paths.map((path, index) => {
    if (!path || index === 0) return 0; // the first phase starts at the fight's start, not from anywhere
    const state = createSimulation(config, 20261219, { drill: { phaseIndices: [index], loop: false } });
    state.player.positionTiles = { x: -6.5, y: 8 };
    state.enemies.find((enemy) => enemy.archetypeId === bossId)!.positionTiles = { ...start };
    let result = 0;
    while (state.phase === "playing" && state.elapsedSeconds < 14) {
      state.player.healthHp = 1e9;
      advanceSimulation(state, step, IDLE_INPUT);
      const boss = state.enemies.find((enemy) => enemy.archetypeId === bossId)!;
      const s = state.elapsedSeconds - boss.phaseEnteredAtSeconds;
      if (s < 2.1) continue;
      const at = path(s);
      result = Math.max(result, Math.hypot(boss.positionTiles.x - at.x, boss.positionTiles.y - at.y));
    }
    return result;
  });
}
const CORNERS: Vector2[] = [{ x: -7, y: 0 }, { x: 7, y: 0 }, { x: 0, y: 7 }, { x: 0, y: -7 }, { x: 0, y: 0 }, { x: 9, y: 0 }, { x: -6, y: -6 }];
test.concurrent.each(["drummer-kaguya", "sage-genji"])("%s: from any start she stands on the path from 2.1 s of a phase", { timeout: SLOW }, (encounter) => {
  const boss = encounter === "sage-genji" ? "genji-sage" : "kaguya-drummer";
  const paths = encounter === "sage-genji" ? GENJI : KAGUYA;
  CORNERS.forEach((start) => {
    worstFrom(encounter, boss, paths, start).forEach((distance, index) => expect(distance, `phase ${index + 1} from (${start.x}, ${start.y})`).toBeLessThanOrEqual(0.2));
  });
});

test.concurrent.each([false, true])("Kaguya stands on the script's path from 2 s of each phase (player follows the lantern: %s)", { timeout: SLOW }, (follow) => {
  const w = worst("drummer-kaguya", "kaguya-drummer", KAGUYA, follow);
  w.forEach((distance, index) => expect(distance, `phase ${index + 1}`).toBeLessThanOrEqual(0.2));
});

test.concurrent.each([false, true])("Genji stands on the script's path from 2 s of each phase (player follows the lantern: %s)", { timeout: SLOW }, (follow) => {
  const w = worst("sage-genji", "genji-sage", GENJI, follow);
  w.forEach((distance, index) => expect(distance, `phase ${index + 1}`).toBeLessThanOrEqual(0.2));
});

// A looped drill enters the same phase again with the dancer already on the circle: she walks to the point that has turned meanwhile
// (at 8 tiles/s, the script's `Follow`) and never jumps to the start angle.
test.concurrent.each([
  ["sage-genji", "genji-sage", 5],
  ["drummer-kaguya", "kaguya-drummer", 1],
  ["drummer-kaguya", "kaguya-drummer", 2],
  ["drummer-kaguya", "kaguya-drummer", 4],
  ["drummer-kaguya", "kaguya-drummer", 5],
] as const)("%s %s phase index %s of a looped drill: no step moves the dancer farther than 8 tiles/s", { timeout: SLOW }, (encounter, bossId, phase) => {
  const config = encounterConfigOf(encounter);
  const step = config.simulation.fixedStepSeconds;
  const state = createSimulation(config, 20261219, { drill: { phaseIndices: [phase], loop: true } });
  let previous = { ...state.enemies.find((enemy) => enemy.archetypeId === bossId)!.positionTiles };
  let farthest = 0;
  while (state.phase === "playing" && state.elapsedSeconds < 140) {
    state.player.healthHp = 1e9;
    state.player.positionTiles = { x: -6.5, y: 8 };
    advanceSimulation(state, step, IDLE_INPUT);
    const at = state.enemies.find((enemy) => enemy.archetypeId === bossId)!.positionTiles;
    farthest = Math.max(farthest, Math.hypot(at.x - previous.x, at.y - previous.y));
    previous = { ...at };
  }
  expect(state.elapsedSeconds).toBeGreaterThan(100);
  expect(farthest).toBeLessThanOrEqual(8 * step + 1e-6);
});
