import { encounterConfigOf } from "../config/encounter/authored";
import type { Vector2 } from "../models";
import { advanceSimulation, createSimulation } from "./simulation";
import { IDLE_INPUT } from "./test-support";

// One whole fight of Sage Genji or Drummer Kaguya, simulated once, and the few things its checks read recorded at every step.
// A fight is a whole-suite cost (about 40 s on CI), so every check of the same encounter, seed and player reads the same record
// (`moonlight-*.soak.test.ts`, the soak project: in `npm test` they took the CI job to its time limit); two different fights go in
// two different files, which Vitest runs in parallel.
export const FIGHT_SECONDS = 520;
/** The player stands in a corner, or stands where the lantern last stood (the normal way to play). */
export type PlayerMode = "idle" | "lantern";
const CORNER: Vector2 = { x: -6.5, y: 8 };
/** The shots whose ids the strike checks follow, by projectile. */
const WATCHED = ["kaguya-strike-r-hit", "kaguya-strike-s-hit", "kaguya-strike-r", "kaguya-strike-s"];

export type FightStep = {
  elapsed: number;
  surviveClockTicks: number;
  boss: { phaseIndex: number; resting: boolean; position: Vector2; phaseEnteredAtSeconds: number };
  lantern: Vector2 | null;
  /** Every enemy but the boss: id and archetype. */
  others: readonly (readonly [number, string])[];
  /** Shots first seen on this step; a staged shot that turns into its next stage keeps its id and counts again, as a shot of that stage. */
  fresh: readonly (readonly [string, number])[];
  /** The ids of the live shots of each watched projectile (only the ones present). */
  watched: Readonly<Record<string, readonly number[]>>;
};
export type Fight = { steps: readonly FightStep[]; finalPhase: string; finalElapsed: number };

const memo = new Map<string, Fight>();

/** The fight of `encounter` with `seed` and the player in `mode`, run once per file and shared by every check that asks for it. */
export function fightOf(encounter: "sage-genji" | "drummer-kaguya", seed: number, mode: PlayerMode): Fight {
  const key = `${encounter}/${seed}/${mode}`;
  const known = memo.get(key);
  if (known) return known;
  const config = encounterConfigOf(encounter);
  const bossId = encounter === "sage-genji" ? "genji-sage" : "kaguya-drummer";
  const lanternId = encounter === "sage-genji" ? "genji-lantern" : "kaguya-lantern";
  const step = config.simulation.fixedStepSeconds;
  const state = createSimulation(config, seed);
  const seen = new Set<string>();
  const steps: FightStep[] = [];
  let stand: Vector2 = { ...CORNER };
  while (state.phase === "playing" && state.elapsedSeconds < FIGHT_SECONDS) {
    state.player.healthHp = 1e9;
    state.player.positionTiles = { ...stand };
    advanceSimulation(state, step, IDLE_INPUT);
    const boss = state.enemies.find((enemy) => enemy.archetypeId === bossId);
    if (!boss) break;
    const lantern = state.enemies.find((enemy) => enemy.archetypeId === lanternId);
    if (mode === "lantern" && lantern) stand = { ...lantern.positionTiles };
    const fresh: (readonly [string, number])[] = [];
    const watched: Record<string, number[]> = {};
    for (const shard of state.shards) {
      const shardKey = `${shard.id}:${shard.projectileId}`;
      if (!seen.has(shardKey)) {
        seen.add(shardKey);
        fresh.push([shard.projectileId, shard.damageHp]);
      }
      if (WATCHED.includes(shard.projectileId)) (watched[shard.projectileId] ??= []).push(shard.id);
    }
    steps.push({
      elapsed: state.elapsedSeconds,
      surviveClockTicks: state.surviveClockTicks,
      boss: {
        phaseIndex: boss.phaseIndex,
        resting: boss.restUntilTick !== undefined,
        position: { ...boss.positionTiles },
        phaseEnteredAtSeconds: boss.phaseEnteredAtSeconds,
      },
      lantern: lantern ? { ...lantern.positionTiles } : null,
      others: state.enemies.filter((enemy) => enemy !== boss).map((enemy) => [enemy.id, enemy.archetypeId] as const),
      fresh,
      watched,
    });
  }
  const fight = { steps, finalPhase: state.phase, finalElapsed: state.elapsedSeconds };
  memo.set(key, fight);
  return fight;
}
