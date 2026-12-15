import { expect, test } from "vitest";
import { encounterConfigOf } from "./authored";
import type { EncounterConfig, EnemyArchetype, PhaseSpawnSpec, PhaseSpec, SubPhaseSpec } from "./types";
import { validateEncounterConfig } from "./validate";

// Plan V59: the zone archetype must be reachable from the primary or the timed spawn, also through phase spawns.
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

/** The zone check's own message, or null when it passes (the rest of the synthetic config is not validated). */
function zoneError(archetypes: Record<string, EnemyArchetype>): string | null {
  const config: EncounterConfig = {
    ...BASE,
    primaryArchetypeId: "a",
    spawns: { ...BASE.spawns, archetypeId: "a" },
    archetypes,
    surviveZone: { ...BASE.surviveZone!, archetype: "z" },
  };
  try {
    validateEncounterConfig(config);
  } catch (error) {
    const message = (error as Error).message;
    if (ZONE_ERROR.test(message)) return message;
  }
  return null;
}

test("a zone archetype reachable only through a phase spawn is accepted", () => {
  expect(zoneError({ a: archetype({ spawns: [spawnOf("z")] }), z: archetype({}) })).toBeNull();
});

test("a zone archetype reachable only through a sub-phase spawn is accepted", () => {
  const sub: unknown = { ...PHASE.subPhases?.[0], spawns: [spawnOf("z")] };
  expect(zoneError({ a: archetype({ subPhases: [sub as SubPhaseSpec] }), z: archetype({}) })).toBeNull();
});

test("a zone archetype reachable through a spawn of a spawned enemy is accepted", () => {
  const archetypes = { a: archetype({ spawns: [spawnOf("b")] }), b: archetype({ spawns: [spawnOf("z")] }), z: archetype({}) };
  expect(zoneError(archetypes)).toBeNull();
});

test("a spawn of a visited archetype is not walked twice, so a spawn cycle ends", () => {
  const archetypes = { a: archetype({ spawns: [spawnOf("b")] }), b: archetype({ spawns: [spawnOf("a"), spawnOf("z")] }), z: archetype({}) };
  expect(zoneError(archetypes)).toBeNull();
});

test("an archetype without phases, or a spawn naming an unknown archetype, does not crash the walk", () => {
  const bare: unknown = { ...TEMPLATE, phases: undefined };
  expect(zoneError({ a: bare as EnemyArchetype, z: archetype({}) })).toMatch(ZONE_ERROR);
  expect(zoneError({ a: archetype({ spawns: [spawnOf("missing")] }), z: archetype({}) })).toMatch(ZONE_ERROR);
});

test("an unreachable zone archetype is rejected", () => {
  expect(zoneError({ a: archetype({}), z: archetype({}) })).toMatch(ZONE_ERROR);
});
