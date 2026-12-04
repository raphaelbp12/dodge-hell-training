import { expect, test } from "vitest";
import { encounterConfigOf } from "../config/encounter";
import type { EncounterConfig } from "../config/encounter";
import { advanceSimulation, createSimulation } from "./simulation";

// Plan V35 DC-V35-4, DC-V35-5: the respawn rule on a synthetic archetype, not the shipped worm.
const base = encounterConfigOf("crystal-worm");
const id = base.primaryArchetypeId;
const STEP = base.simulation.fixedStepSeconds;

function withHealth(respawnOnDeath: boolean | undefined): EncounterConfig {
  const health = {
    maxHealthHp: 100,
    progression: { kind: "none" } as const,
    ...(respawnOnDeath === undefined ? {} : { respawnOnDeath }),
  };
  return { ...base, archetypes: { ...base.archetypes, [id]: { ...base.archetypes[id], health } } };
}

function killStep(config: EncounterConfig) {
  const state = createSimulation(config, 1);
  state.debugSettings = { ...state.debugSettings, godMode: true };
  const worm = state.enemies[0];
  worm.healthHp = 0.001;
  state.player.positionTiles = {
    x: worm.positionTiles.x - config.player.weapon.lengthTiles / 2,
    y: worm.positionTiles.y,
  };
  advanceSimulation(state, STEP, { north: false, south: false, east: false, west: false, aimRadians: 0 });
  return { state, oldId: worm.id };
}

test("a primary with respawnOnDeath is replaced at full HP and the run continues", () => {
  const { state, oldId } = killStep(withHealth(true));
  expect(state.phase).toBe("playing");
  expect(state.enemies).toHaveLength(1);
  expect(state.enemies[0].id).not.toBe(oldId);
  expect(state.enemies[0].healthHp).toBe(100);
});

test.each([undefined, false])("a primary with respawnOnDeath %s clears the run", (flag) => {
  expect(killStep(withHealth(flag)).state.phase).toBe("cleared");
});
