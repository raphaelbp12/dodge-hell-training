import { advanceSimulation, createSimulation } from "./simulation";
import { IDLE_INPUT } from "./test-support";
import { CONFIG, SEED, STEP, type Run, type Shot, type State } from "./kaguya-test-support";
import type { SimulationInput, Vector2 } from "../models";

/** Support for the tests of Sonic Projection, Unfaltering Drums and Light within the Storm: a phase is found by its id, never by its number. */
export const phaseIndex = (id: string): number => {
  const index = CONFIG.archetypes["kaguya-drummer"]!.phases.findIndex((phase) => phase.id === id);
  if (index < 0) throw new Error(`Kaguya has no phase ${id}`);
  return index;
};

/**
 * A drill that starts after phase 1 keeps what the fight's own start spawned for phase 1 (its pattern helper, walls and lantern);
 * a real fight removes them at the phase's end. They are taken out here, so that only the drilled phase is on the field.
 */
export function startDrill(phases: string[], seed = SEED): State {
  const indices = phases.map(phaseIndex);
  const state = createSimulation(CONFIG, seed, { drill: { phaseIndices: indices, loop: false } });
  if (Math.min(...indices) > 0) {
    // A lantern phase's entry already replaced the first lantern; only a damage phase leaves it.
    const lanterns = state.enemies.filter((enemy) => enemy.archetypeId === "kaguya-lantern");
    const bossPhases = CONFIG.archetypes["kaguya-drummer"]!.phases;
    const drilledLantern = indices.some((index) => bossPhases[index]!.spawns?.some((spawn) => spawn.archetypeId === "kaguya-lantern"));
    const firstLantern = drilledLantern ? undefined : lanterns[0];
    state.enemies = state.enemies.filter((enemy) => enemy !== firstLantern && !/^kaguya-(centre-1|wall-)/.test(enemy.archetypeId));
  }
  return state;
}

export type RunB = Run & { hitPlaces: Vector2[]; conditions: { time: number; keys: string[] }[] };
type Options = { phases: string[]; seconds: number; player?: Vector2; input?: (state: State) => SimulationInput; seed?: number; sample?: number[] };

/** Like `fight`, for phases named by id (one or several in a row), and with the place of every hit and the player's phase conditions sampled at `sample` seconds. */
export function fightIds({ phases, seconds, player = { x: -6.5, y: 8 }, input, seed = SEED, sample = [] }: Options): RunB {
  const state = startDrill(phases, seed);
  state.player.positionTiles = { ...player };
  const run: RunB = { shots: [], boss: [], lantern: [], end: "", seconds: 0, hits: [], hitPlaces: [], conditions: [] };
  // A staged shot turns into its next shot in place, with the same id: a change of projectile is seen as a new shot.
  const seen = new Map<number, string>();
  const pending = [...sample];
  while (state.phase === "playing" && state.elapsedSeconds < seconds) {
    state.player.healthHp = 1e9;
    const result = advanceSimulation(state, STEP, input ? input(state) : IDLE_INPUT);
    for (const hit of result.acceptedHits) {
      run.hits.push({ time: state.elapsedSeconds, damage: hit.damageHp });
      run.hitPlaces.push({ ...hit.positionTiles });
    }
    if (pending.length > 0 && state.elapsedSeconds >= pending[0]! - 1e-9) {
      run.conditions.push({ time: pending.shift()!, keys: [...state.player.phaseConditions] });
    }
    run.boss.push({ ...state.enemies.find((enemy) => enemy.archetypeId === "kaguya-drummer")!.positionTiles });
    const lantern = state.enemies.find((enemy) => enemy.archetypeId === "kaguya-lantern");
    run.lantern.push(lantern ? { ...lantern.positionTiles } : null);
    for (const shard of state.shards) {
      if (seen.get(shard.id) === shard.projectileId) continue;
      seen.set(shard.id, shard.projectileId);
      const shot: Shot = {
        projectile: shard.projectileId,
        time: state.elapsedSeconds,
        position: { ...shard.spawnPositionTiles },
        bearing: (((shard.spawnOrientationRadians * 180) / Math.PI) % 360 + 360) % 360,
      };
      run.shots.push(shot);
    }
  }
  run.end = state.phase;
  run.seconds = state.elapsedSeconds;
  return run;
}
