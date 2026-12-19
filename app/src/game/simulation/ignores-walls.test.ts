import { expect, test } from "vitest";
import { ENCOUNTER_CONFIG, encounterConfigOf, type EncounterConfig } from "../config/encounter";
import { archetypeFromAuthored } from "../config/encounter/authored";
import { validateEncounterConfig } from "../config/encounter/validate";
import { AUTHORED_ARCHETYPES } from "../config/data";
import { advanceSimulation, createSimulation, repositionPrimaryEnemy } from "./simulation";
import { IDLE_INPUT as idle } from "./test-support";

// Gap E15: an enemy with `ignoresWalls` is not pulled back into the arena; the player always is.

const QUEEN = encounterConfigOf("killer-bee-queen");
const ID = QUEEN.primaryArchetypeId;
const STEP = QUEEN.simulation.fixedStepSeconds;
const FAR = { x: 500, y: 0 };

function configWith(ignoresWalls: boolean, extra: Partial<EncounterConfig> = {}): EncounterConfig {
  const boss = { ...QUEEN.archetypes[ID], ...(ignoresWalls ? { ignoresWalls: true as const } : {}) };
  return { ...QUEEN, ...extra, archetypes: { ...QUEEN.archetypes, [ID]: boss } };
}

test("a step leaves a wall-ignoring enemy outside the arena and pulls any other back in", () => {
  for (const [ignores, stays] of [[true, true], [false, false]] as const) {
    const state = createSimulation(configWith(ignores), 1);
    state.enemies[0].positionTiles = { ...FAR };
    advanceSimulation(state, STEP, idle);
    // The enemy may move a little on its own; "outside" is far beyond any wall.
    expect(state.enemies[0].positionTiles.x > FAR.x - 100).toBe(stays);
  }
});

test("the player is held by the walls whatever the enemies do", () => {
  const state = createSimulation(configWith(true), 1);
  state.player.positionTiles = { ...FAR };
  advanceSimulation(state, STEP, idle);
  expect(state.player.positionTiles.x).toBeLessThan(FAR.x);
});

test("repositioning the primary enemy keeps a spawn outside the arena only for a wall-ignoring one", () => {
  const spawns = { ...QUEEN.spawns, placement: { rule: "arena-offset" as const, offsetTiles: FAR } };
  for (const ignores of [true, false]) {
    const state = createSimulation(configWith(ignores, { spawns }), 1);
    repositionPrimaryEnemy(state);
    expect(state.enemies[0].positionTiles.x === FAR.x).toBe(ignores);
  }
});

test("an archetype carries the flag from its authored body, and validation lets its spawn lie outside the arena", () => {
  const authored = { ...AUTHORED_ARCHETYPES[ID], body: { ...AUTHORED_ARCHETYPES[ID].body, ignoresWalls: true as const } };
  expect(archetypeFromAuthored(authored).ignoresWalls).toBe(true);
  expect(archetypeFromAuthored(AUTHORED_ARCHETYPES[ID])).not.toHaveProperty("ignoresWalls");
  const head = ENCOUNTER_CONFIG.archetypes[ENCOUNTER_CONFIG.primaryArchetypeId];
  const withHead = (archetype: object) => ({ ...ENCOUNTER_CONFIG, archetypes: { ...ENCOUNTER_CONFIG.archetypes, [head.id]: { ...head, spawnTiles: FAR, ...archetype } } });
  expect(() => validateEncounterConfig(withHead({ ignoresWalls: true }))).not.toThrow();
  expect(() => validateEncounterConfig(withHead({}))).toThrow("must spawn inside");
});
