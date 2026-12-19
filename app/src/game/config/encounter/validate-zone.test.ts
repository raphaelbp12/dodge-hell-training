import { expect, test } from "vitest";
import { SWARM_CONFIG } from "../../../test/swarm-config";
import { encounterConfigOf } from "./authored";
import type { EncounterConfig, EnemyArchetype, PhaseSpawnSpec, PhaseSpec, SubPhaseSpec } from "./types";
import { validateEncounterConfig } from "./validate";

// Plan V59: the zone archetype must be reachable from the primary or the timed spawn, also through phase and sub-phase spawns.
const BASE = encounterConfigOf("orrery");
const TEMPLATE = BASE.archetypes[BASE.primaryArchetypeId];
const PHASE = TEMPLATE.phases[0];
const SPAWN: PhaseSpawnSpec = PHASE.spawns![0];
const ZONE_ERROR = /surviveZone\.archetype/;

const spawnOf = (archetypeId: string): PhaseSpawnSpec => ({ ...SPAWN, archetypeId });
const archetype = (phase: Partial<PhaseSpec>): EnemyArchetype => ({
  ...TEMPLATE,
  phases: [{ ...PHASE, spawns: null, subPhases: null, ...phase }],
});
const subPhase = (spawns: PhaseSpawnSpec[] | null): SubPhaseSpec => ({
  id: "sub",
  durationSeconds: 1,
  telegraphSeconds: 0,
  invulnerableOnEnterSeconds: 0,
  movement: null,
  attacks: [],
  spawns,
});

/**
 * The zone check's own message, or null when it passes. The primary archetype
 * is "p", the timed spawn's is "t", the zone's is "z". A TypeError (a walk that
 * crashed) is rethrown, so "accepted" can never mean "crashed".
 */
function zoneError(archetypes: Record<string, EnemyArchetype>, zone = "z"): string | null {
  const config: EncounterConfig = {
    ...BASE,
    primaryArchetypeId: "p",
    spawns: { ...BASE.spawns, archetypeId: "t" },
    archetypes,
    surviveZone: { ...BASE.surviveZone!, archetype: zone },
  };
  try {
    validateEncounterConfig(config);
  } catch (error) {
    if (error instanceof TypeError) throw error;
    const message = (error as Error).message;
    if (ZONE_ERROR.test(message)) return message;
  }
  return null;
}

const plain = { p: archetype({}), t: archetype({}), z: archetype({}) };

test("the primary archetype itself is a valid zone archetype, though the timed spawn differs", () => {
  expect(zoneError(plain, "p")).toBeNull();
});

test("the timed-spawn archetype itself is a valid zone archetype, though the primary differs", () => {
  expect(zoneError(plain, "t")).toBeNull();
});

test("a zone archetype reachable only from the primary's phase spawn is accepted", () => {
  expect(zoneError({ ...plain, p: archetype({ spawns: [spawnOf("z")] }) })).toBeNull();
});

test("a zone archetype reachable only from the timed archetype's phase spawn is accepted", () => {
  expect(zoneError({ ...plain, t: archetype({ spawns: [spawnOf("z")] }) })).toBeNull();
});

test("a zone archetype reachable only through a sub-phase spawn is accepted", () => {
  expect(zoneError({ ...plain, p: archetype({ subPhases: [subPhase([spawnOf("z")])] }) })).toBeNull();
});

test("a sub-phase spawn is read beside the phase's own spawns", () => {
  const phase = { spawns: [spawnOf("t")], subPhases: [subPhase([spawnOf("z")])] };
  expect(zoneError({ ...plain, p: archetype(phase) })).toBeNull();
});

test("a zone archetype reachable through a spawn of a spawned enemy is accepted", () => {
  const archetypes = { ...plain, p: archetype({ spawns: [spawnOf("b")] }), b: archetype({ spawns: [spawnOf("z")] }) };
  expect(zoneError(archetypes)).toBeNull();
});

test("a spawn of a visited archetype is not walked twice, so a spawn cycle ends", () => {
  const archetypes = { ...plain, p: archetype({ spawns: [spawnOf("b")] }), b: archetype({ spawns: [spawnOf("p"), spawnOf("z")] }) };
  expect(zoneError(archetypes)).toBeNull();
});

test("an archetype without phases, a phase without spawns and a sub-phase without spawns add nothing and do not crash", () => {
  const bare: unknown = { ...TEMPLATE, phases: undefined };
  expect(zoneError({ ...plain, p: bare as EnemyArchetype })).toMatch(ZONE_ERROR);
  expect(zoneError({ ...plain, p: archetype({}) })).toMatch(ZONE_ERROR);
  expect(zoneError({ ...plain, p: archetype({ subPhases: [subPhase(null)] }) })).toMatch(ZONE_ERROR);
});

test("a spawn naming an unknown archetype does not crash the walk", () => {
  expect(zoneError({ ...plain, p: archetype({ spawns: [spawnOf("missing")] }) })).toMatch(ZONE_ERROR);
});

test("an unreachable zone archetype is rejected", () => {
  expect(zoneError(plain)).toMatch(ZONE_ERROR);
});

test("a hand-built outer ring with no positive radius is rejected as such, not as too narrow", () => {
  const zone = { archetype: SWARM_CONFIG.primaryArchetypeId, radiusTiles: 2, chargeSeconds: 1, maxChargeSeconds: 2, clockMultiplier: 1.5 };
  const check = (radiusTiles: number) =>
    validateEncounterConfig({ ...SWARM_CONFIG, surviveSeconds: 60, surviveZone: { ...zone, outer: { radiusTiles, clockMultiplier: 1.25 } } });
  expect(() => check(0)).toThrow("surviveZone.outer.radiusTiles must be positive");
  expect(() => check(Number.NaN)).toThrow("surviveZone.outer.radiusTiles");
});

test("a hand-built outer ring is wider than the zone, above 1 and below the zone's multiplier (gap E17)", () => {
  const zone = { archetype: SWARM_CONFIG.primaryArchetypeId, radiusTiles: 2, chargeSeconds: 1, maxChargeSeconds: 2, clockMultiplier: 1.5 };
  const check = (outer: { radiusTiles: number; clockMultiplier: number }) =>
    validateEncounterConfig({ ...SWARM_CONFIG, surviveSeconds: 60, surviveZone: { ...zone, outer } });
  expect(() => check({ radiusTiles: 3, clockMultiplier: 1.25 })).not.toThrow();
  expect(() => check({ radiusTiles: 0, clockMultiplier: 1.25 })).toThrow("surviveZone.outer.radiusTiles");
  expect(() => check({ radiusTiles: 2, clockMultiplier: 1.25 })).toThrow("must exceed the zone's radiusTiles");
  expect(() => check({ radiusTiles: 3, clockMultiplier: 1 })).toThrow("outer.clockMultiplier must be above 1");
  expect(() => check({ radiusTiles: 3, clockMultiplier: Number.NaN })).toThrow("outer.clockMultiplier must be above 1");
  expect(() => check({ radiusTiles: 3, clockMultiplier: 1.5 })).toThrow("must be below the zone's clockMultiplier");
});
