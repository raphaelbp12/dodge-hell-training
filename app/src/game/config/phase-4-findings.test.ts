import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { encounterConfigOf, primaryArchetype, projectileOf } from "./encounter";
import { resolveBearings } from "../simulation/patterns";
import { advanceSimulation, createSimulation } from "../simulation/simulation";

// Plan V55 phase 160 (D-55-1 to D-55-7): the phase-4 findings applied to the Queen.
const queenConfig = encounterConfigOf("killer-bee-queen");
const archetype = primaryArchetype(queenConfig);
const phases = archetype.phases;
const phase4 = phases[3];
const rings = [
  { id: "yellow-glaive-spread-ring", projectileId: "yellow-glaive-v1", offset: 45, speed: 2.5 },
  { id: "red-glaive-spread-ring", projectileId: "red-glaive-v2", offset: -22.5, speed: 4 },
  { id: "blue-glaive-spread-ring", projectileId: "blue-glaive-v1", offset: 0, speed: 6 },
];
const idle = { north: false, south: false, east: false, west: false };

test("phase 4 is the glaive circle and keeps its three rings", () => {
  expect(phase4.id).toBe("phase-4-glaive-circle");
  expect(phase4.attacks.map((attack) => attack.id)).toEqual(rings.map((ring) => ring.id));
});

test("each ring fires on one 1.45 s cadence with no marks and no wave count", () => {
  for (const ring of rings) {
    const attack = phase4.attacks.find((entry) => entry.id === ring.id)!;
    expect(attack.marks).toBeUndefined();
    expect(attack.cadence).toMatchObject({
      shotsPerBurst: 1,
      cooldownAfterLastShotSeconds: 1.45,
      initialDelaySeconds: 0,
    });
    expect(attack.tuningSource).toBe("footage-measured");
  }
});

test("each ring is 4 arms of a 5-glaive fan 6 degrees apart, turning 22.5 degrees counter-clockwise per wave", () => {
  for (const ring of rings) {
    const attack = phase4.attacks.find((entry) => entry.id === ring.id)!;
    if (attack.pattern.kind !== "ring") throw new Error("expected ring");
    expect(attack.pattern.arms).toBe(4);
    expect(attack.pattern.clockwiseDegreesPerSecond).toBe(0);
    expect(attack.pattern.perBurstAdvanceDegrees).toBe(-22.5);
    expect(attack.pattern.armPattern).toEqual({ kind: "spread", shots: 5, arcDegrees: 24 });
    const degreesAt = (burstsFired: number) =>
      resolveBearings(attack.pattern, {
        enemyPositionTiles: { x: 0, y: 0 },
        playerPositionTiles: { x: 1, y: 0 },
        ringPhaseRadians: attack.pattern.kind === "ring" ? attack.pattern.initialPhaseRadians : 0,
        volleyIndexInBurst: 0,
        burstsFired,
        secondsSinceEpoch: 0,
      }).map((bearing) => (((bearing.bearingRadians * 180) / Math.PI) % 360 + 360) % 360);
    const first = degreesAt(0);
    expect(first).toHaveLength(20);
    const round = (value: number) => Math.round(value * 1e6) / 1e6;
    // The centre glaive of each fan points along arm bearing: offset + 90 * k.
    for (let arm = 0; arm < 4; arm++) {
      const centre = (((ring.offset + 90 * arm) % 360) + 360) % 360;
      for (const step of [-2, -1, 0, 1, 2]) {
        const expected = round((((centre + 6 * step) % 360) + 360) % 360);
        expect(first.map(round)).toContain(expected);
      }
    }
    // Bearings are atan2(dy, dx) with y south, so a larger angle is clockwise on screen (as
    // the Queen's `ccw` orbit decreases it): every wave turns 22.5 degrees counter-clockwise.
    const sorted = (values: number[]) => values.map(round).sort((a, b) => a - b);
    for (const wave of [1, 2, 3]) {
      expect(sorted(degreesAt(wave).map((degrees) => (degrees + 22.5 * wave) % 360))).toEqual(
        sorted(first),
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

test("phase 4 fires its first wave 3.067 s in, then every 1.45 s for over two minutes", () => {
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
  expect(waveTimes[0]).toBeCloseTo(3.067, 1);
  for (let index = 1; index < waveTimes.length; index++) {
    expect(waveTimes[index] - waveTimes[index - 1]).toBeCloseTo(1.45, 1);
  }
  expect(new Set(perWave)).toEqual(new Set([20]));
});

test("the Queen circles 0.58 tile from the arena centre, counter-clockwise, in about 3 s", () => {
  expect(phase4.movement).toEqual({
    kind: "orbit",
    radiusTiles: 0.58,
    degreesPerSecond: 121,
    direction: "ccw",
    approachSpeedTilesPerSecond: 3,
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
  const lapSeconds = 360 / 121;
  for (let tick = 0; tick * stepSeconds < lapSeconds; tick++) {
    advanceSimulation(state, stepSeconds, idle);
    const distance = Math.hypot(queen().positionTiles.x - centre.x, queen().positionTiles.y - centre.y);
    expect(distance).toBeCloseTo(0.58, 6);
    let delta = angleOf() - previous;
    if (delta > Math.PI) delta -= 2 * Math.PI;
    if (delta < -Math.PI) delta += 2 * Math.PI;
    travelled += delta;
    previous = angleOf();
  }
  expect(travelled).toBeLessThan(0);
  expect(Math.abs(travelled)).toBeGreaterThan(2 * Math.PI * 0.97);
});

// SHA-256 (first 16 hex digits) of each phase's authored JSON as it stood at
// base 6e1be48, before plan V55: any edit to a phase other than 4 changes its hash.
const BASE_PHASE_HASHES: Readonly<Record<string, string>> = {
  // Plan V56 phase 161 deliberately changed phase 1; this is its hash after that change.
  "phase-1-honey-pond": "51d520f94e01886a",
  "phase-2-color-chase": "ef0741d8ffc92ad4",
  "phase-3-pond-barrage": "17fbbb3637e133d6",
  "phase-5-color-return": "c93b738e6eeff3d3",
  "phase-6-nests": "ed08f3121bf28348",
  "phase-7-beehemoths": "9c7c1f30d5e67f60",
  "phase-8-final": "49a4fcdc35e9b26b",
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
