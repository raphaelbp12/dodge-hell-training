import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { encounterConfigOf, primaryArchetype, projectileOf } from "./encounter";
import { resolveBearings } from "../simulation/patterns";
import { advanceSimulation, createSimulation } from "../simulation/simulation";

// Plan V61: the source-backed phase-4 glaive circle of the original Exalted
// Sanctum EH King Bee fight.
const queenConfig = encounterConfigOf("killer-bee-queen");
const archetype = primaryArchetype(queenConfig);
const phases = archetype.phases;
const phase4 = phases[3];
const rings = [
  { id: "yellow-glaive-spread-ring", projectileId: "yellow-glaive-v1", initialDegrees: 271, speed: 2.5 },
  { id: "red-glaive-spread-ring", projectileId: "red-glaive-v2", initialDegrees: 294, speed: 4 },
  { id: "blue-glaive-spread-ring", projectileId: "blue-glaive-v1", initialDegrees: 316, speed: 6 },
];
const idle = { north: false, south: false, east: false, west: false };

test("phase 4 is the glaive circle and keeps its three rings plus the two compass rings", () => {
  expect(phase4.id).toBe("phase-4-glaive-circle");
  expect(phase4.attacks.map((attack) => attack.id)).toEqual([
    ...rings.map((ring) => ring.id),
    "white-bomb-compass-cardinal",
    "white-bomb-compass-diagonal",
  ]);
});

test("each ring fires on one 1.4 s cadence with no marks and no wave count", () => {
  for (const ring of rings) {
    const attack = phase4.attacks.find((entry) => entry.id === ring.id)!;
    expect(attack.marks).toBeUndefined();
    expect(attack.cadence).toMatchObject({
      shotsPerBurst: 1,
      cooldownAfterLastShotSeconds: 1.4,
      initialDelaySeconds: 0,
    });
    expect(attack.tuningSource).toBe("fan-game-extracted");
  }
});

test("each ring is one arm of a 20-glaive 1672-degree fan starting at 271, 294 and 316 degrees and advancing -45 degrees per wave", () => {
  const round = (value: number) => Math.round(value * 1e6) / 1e6;
  const normalize = (value: number) => ((value % 360) + 360) % 360;
  const sorted = (values: number[]) => values.map((v) => round(normalize(v))).sort((a, b) => a - b);
  for (const ring of rings) {
    const attack = phase4.attacks.find((entry) => entry.id === ring.id)!;
    if (attack.pattern.kind !== "ring") throw new Error("expected ring");
    expect(attack.pattern.arms).toBe(1);
    expect(attack.pattern.clockwiseDegreesPerSecond).toBe(0);
    expect(attack.pattern.perBurstAdvanceDegrees).toBe(-45);
    expect(attack.pattern.armPattern).toEqual({
      kind: "spread",
      shots: 20,
      arcDegrees: 1672,
    });
    expect(attack.pattern.initialPhaseRadians).toBeCloseTo(
      (ring.initialDegrees * Math.PI) / 180,
      9,
    );
    const degreesAt = (burstsFired: number) =>
      resolveBearings(attack.pattern, {
        enemyPositionTiles: { x: 0, y: 0 },
        playerPositionTiles: { x: 1, y: 0 },
        ringPhaseRadians:
          attack.pattern.kind === "ring" ? attack.pattern.initialPhaseRadians : 0,
        volleyIndexInBurst: 0,
        burstsFired,
        secondsSinceEpoch: 0,
      }).map((bearing) => (bearing.bearingRadians * 180) / Math.PI);
    const first = degreesAt(0);
    expect(first).toHaveLength(20);
    expect(sorted(first)).toEqual(
      sorted(Array.from({ length: 20 }, (_, i) => ring.initialDegrees - 836 + i * 88)),
    );
    for (const wave of [1, 2, 3]) {
      expect(sorted(degreesAt(wave))).toEqual(
        sorted(
          Array.from(
            { length: 20 },
            (_, i) => ring.initialDegrees - 45 * wave - 836 + i * 88,
          ),
        ),
      );
    }
  }
});

test("the glaive speeds stay 2.5, 4 and 6 tiles per second", () => {
  for (const ring of rings) {
    const projectile = projectileOf(queenConfig, ring.projectileId);
    expect("speedTilesPerSecond" in projectile && projectile.speedTilesPerSecond).toBe(ring.speed);
  }
});

test("phase 4 fires its first wave 2.8 s in, then every 1.4 s for over two minutes", () => {
  const state = createSimulation(queenConfig, 1, { startPhaseIndex: 3 });
  state.debugSettings = { ...state.debugSettings, godMode: true };
  const entered = state.elapsedSeconds;
  const stepSeconds = queenConfig.simulation.fixedStepSeconds;
  const seenIds = new Set<number>();
  const waveTimes: number[] = [];
  const perWave: number[] = [];
  const colourId = rings[0].projectileId;
  for (let tick = 0; tick * stepSeconds < 130; tick++) {
    advanceSimulation(state, stepSeconds, idle);
    let fresh = 0;
    for (const shard of state.shards) {
      if (shard.projectileId !== colourId || seenIds.has(shard.id)) continue;
      seenIds.add(shard.id);
      fresh++;
    }
    if (fresh > 0) {
      waveTimes.push(state.elapsedSeconds - entered);
      perWave.push(fresh);
    }
    state.player.healthHp = 1e9;
  }
  expect(waveTimes.length).toBeGreaterThan(85);
  expect(waveTimes[0]).toBeCloseTo(2.8, 1);
  for (let index = 1; index < waveTimes.length; index++) {
    expect(waveTimes[index] - waveTimes[index - 1]).toBeCloseTo(1.4, 1);
  }
  expect(new Set(perWave)).toEqual(new Set([20]));
});

test("the Queen circles 0.8 tile from the arena centre, counter-clockwise, at 88.808 deg/s after 2.8 s", () => {
  expect(phase4.movement).toEqual({
    kind: "orbit",
    radiusTiles: 0.8,
    degreesPerSecond: 88.808,
    direction: "ccw",
    approachSpeedTilesPerSecond: 1.24,
    startAfterSeconds: 2.8,
  });
  const state = createSimulation(queenConfig, 1, { startPhaseIndex: 3 });
  state.debugSettings = { ...state.debugSettings, godMode: true };
  const stepSeconds = queenConfig.simulation.fixedStepSeconds;
  const centre = queenConfig.arena.shape.centerTiles;
  const queen = () => state.enemies.find((enemy) => enemy.spawnedByEnemyId === null)!;
  for (let tick = 0; tick * stepSeconds < 6; tick++) advanceSimulation(state, stepSeconds, idle);
  const angleOf = () =>
    Math.atan2(queen().positionTiles.y - centre.y, queen().positionTiles.x - centre.x);
  let previous = angleOf();
  let travelled = 0;
  const lapSeconds = 360 / 88.808;
  for (let tick = 0; tick * stepSeconds < lapSeconds; tick++) {
    advanceSimulation(state, stepSeconds, idle);
    const distance = Math.hypot(queen().positionTiles.x - centre.x, queen().positionTiles.y - centre.y);
    expect(distance).toBeCloseTo(0.8, 6);
    let delta = angleOf() - previous;
    if (delta > Math.PI) delta -= 2 * Math.PI;
    if (delta < -Math.PI) delta += 2 * Math.PI;
    travelled += delta;
    previous = angleOf();
  }
  expect(travelled).toBeLessThan(0);
  expect(Math.abs(travelled)).toBeGreaterThan(2 * Math.PI * 0.97);
});

// SHA-256 (first 16 hex digits) of each phase's authored JSON after plan V61's
// full rewrite of the Queen: any later edit to a phase other than 4 changes its hash.
const BASE_PHASE_HASHES: Readonly<Record<string, string>> = {
  "phase-1-honey-pond": "defaf7b898829e91",
  "phase-2-color-chase": "06c7a24b1a10f672",
  "phase-3-pond-barrage": "a323fecf361de96d",
  "phase-5-color-return": "f1e4043dd483b4ed",
  "phase-6-nests": "101cb52c1e0416c3",
  "phase-7-beehemoths": "4c50384def822c73",
  "phase-8-final": "6ddcd3cb9daa9614",
};

test("phases other than 4 keep their full authored data unchanged", () => {
  const authored = JSON.parse(
    readFileSync(new URL("../data/enemies/killer-bee-queen.json", import.meta.url), "utf8"),
  ) as { phases: { id: string }[] };
  const hashOf = (phase: unknown) =>
    createHash("sha256").update(JSON.stringify(phase)).digest("hex").slice(0, 16);
  const others = authored.phases.filter((phase) => phase.id !== phase4.id);
  expect(Object.fromEntries(others.map((phase) => [phase.id, hashOf(phase)]))).toEqual(BASE_PHASE_HASHES);
  expect(phases[2].movement).not.toEqual(phase4.movement);
});
