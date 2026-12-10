import { expect, test } from "vitest";
import { primaryArchetype, type EncounterConfig, type PhaseSpec } from "../config/encounter";
import type { SimulationInput } from "../models";
import { SWARM_CONFIG } from "../../test/swarm-config";
import { advanceSimulation, createSimulation } from "./simulation";

// Plan V51 phase 149, step 149.2: despawn age and per-phase contact (DC-V51-5).

const idle: SimulationInput = { north: false, south: false, east: false, west: false };
const STEP = SWARM_CONFIG.simulation.fixedStepSeconds;
const PRIMARY = primaryArchetype(SWARM_CONFIG);
const HIT_HP = 10;

type Overrides = Readonly<{
  contactDamageHp?: number;
  contactCooldownSeconds?: number;
  despawnAfterSeconds?: number;
  phases?: readonly Partial<PhaseSpec>[];
}>;

function configWith(overrides: Overrides): EncounterConfig {
  const base = { ...PRIMARY.phases[0], movement: { kind: "stationary" as const }, attacks: [], spawns: null };
  const { phases = [{}], ...archetype } = overrides;
  const owner = {
    ...PRIMARY,
    contactDamageHp: 0,
    contactConditions: [],
    contactArmorPiercing: true,
    contactCooldownSeconds: 0.5,
    ...archetype,
    phases: phases.map((phase) => ({ ...base, ...phase })),
  };
  return {
    ...SWARM_CONFIG,
    spawns: { ...SWARM_CONFIG.spawns, firstSpawnSeconds: 0, everySeconds: null, maxConcurrent: 1 },
    archetypes: { [PRIMARY.id]: owner },
  };
}

/** Runs with the player standing inside the enemy; returns the enemy and the hit times. */
function run(config: EncounterConfig, seconds: number) {
  const state = createSimulation(config, 7);
  const hits: number[] = [];
  let spawned = false;
  let lastHp = state.player.healthHp;
  const aliveAt: boolean[] = [];
  for (let tick = 0; tick < Math.round(seconds / STEP); tick++) {
    if (state.enemies[0] && !spawned) spawned = true;
    if (state.enemies[0]) state.player.positionTiles = { ...state.enemies[0].positionTiles };
    advanceSimulation(state, STEP, idle);
    aliveAt.push(state.enemies.length > 0);
    if (state.player.healthHp < lastHp) {
      hits.push(state.elapsedSeconds);
      // Regeneration within the step shaves a fraction of an HP off the drop.
      expect(lastHp - state.player.healthHp).toBeCloseTo(HIT_HP, 0);
    }
    lastHp = state.player.healthHp;
  }
  return { state, hits, aliveAt };
}

test("an enemy despawns on the step its spawn age reaches despawnAfterSeconds", () => {
  const { aliveAt } = run(configWith({ despawnAfterSeconds: 0.5 }), 1);
  const gone = aliveAt.indexOf(false);
  expect((gone + 1) * STEP).toBeCloseTo(0.5, 9);
  expect(aliveAt.slice(0, gone).every(Boolean)).toBe(true);
});

test("an enemy without despawnAfterSeconds stays", () => {
  expect(run(configWith({}), 1).aliveAt.every(Boolean)).toBe(true);
});

test("an enemy without a phase override keeps its archetype contact damage and cooldown", () => {
  // The cooldown rounds up to a whole 1/60 s step, hence one digit of precision.
  const { hits } = run(configWith({ contactDamageHp: HIT_HP, contactCooldownSeconds: 0.5 }), 1.2);
  expect(hits.length).toBeGreaterThanOrEqual(3);
  expect(hits[1] - hits[0]).toBeCloseTo(0.5, 1);
});

test("a harmless archetype deals nothing in a harmless phase and its damaging phase hits once per cooldown", () => {
  const phases = [
    { exitAfterSeconds: 1 },
    { contactDamageHp: HIT_HP, contactCooldownSeconds: 0.5 },
  ];
  const { hits } = run(configWith({ phases }), 2.2);
  expect(hits.length).toBeGreaterThanOrEqual(2);
  expect(hits[0]).toBeGreaterThanOrEqual(1);
  expect(hits[1] - hits[0]).toBeCloseTo(0.5, 1);
  expect(hits.length).toBeLessThanOrEqual(3);
});

test("a phase override of zero silences an archetype that hurts", () => {
  const { hits } = run(configWith({ contactDamageHp: HIT_HP, phases: [{ contactDamageHp: 0 }] }), 1);
  expect(hits).toEqual([]);
});

test("a phase override falls back to the archetype for the field it omits", () => {
  const { hits } = run(configWith({ contactCooldownSeconds: 0.5, phases: [{ contactDamageHp: HIT_HP }] }), 1.2);
  expect(hits.length).toBeGreaterThanOrEqual(3);
  expect(hits[1] - hits[0]).toBeCloseTo(0.5, 1);
});
