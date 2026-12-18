import { expect, test } from "vitest";
import {
  archetypeFromAuthored,
  ENCOUNTER_CONFIGS,
  scaleBody,
  type AttackSpec,
  type EncounterConfig,
} from "../config/encounter";
import { AUTHORED_MONSTER_FILES, loadOutline, validateArchetypes } from "../config/data";
import preV23Queen from "./__fixtures__/killer-bee-queen.pre-v23.json";
import { advanceSimulation, createSimulation, type SimulationState } from "./simulation";
import { IDLE_INPUT as idle } from "./test-support";

/**
 * Plan V15 N23: proves the bomb/shard split changes nothing. The expected
 * values were recorded on the code before the split and must never be edited
 * to make a later step pass. Each fixed step contributes accepted hits,
 * detonations and every live projectile (id order, 9-decimal positions); one
 * FNV-1a digest per simulated second keeps the snapshot small, and the first
 * differing second is the first mismatching entry of the snapshot diff.
 */
const SEED = 20261105;
const STEPS_PER_SECOND = 60;
/**
 * Plan V15 N02 gave `white-bomb-targeted` a `target`. The expected values
 * predate it, so this configuration removes `target` again; everything else
 * the split and the targeting code touch must still match them.
 */
function withoutTargets(shipped: EncounterConfig): EncounterConfig {
  const strip = (attacks: readonly AttackSpec[]): AttackSpec[] =>
    attacks.map(({ target: _target, ...attack }) => attack);
  const archetypes = Object.fromEntries(
    Object.entries(shipped.archetypes).map(([id, archetype]) => [
      id,
      {
        ...archetype,
        phases: archetype.phases.map((phase) => ({
          ...phase,
          attacks: strip(phase.attacks),
          subPhases:
            phase.subPhases?.map((subPhase) => ({
              ...subPhase,
              attacks: strip(subPhase.attacks),
            })) ?? null,
        })),
      },
    ]),
  );
  return { ...shipped, archetypes };
}
const withoutMiasma = (files: Readonly<Record<string, unknown>>) =>
  Object.fromEntries(
    Object.entries(files).filter(([id]) => !id.startsWith("miasma-") && !id.startsWith("patience-") && !id.startsWith("celestial-") && !id.startsWith("orrery-") && !id.startsWith("leucoryx-")),
  );
/** Plan V56 DC-V56-4 lengthened the blue bomb; the recorded values use its old 0.6 s. */
function preV56BlueBomb(blueBomb: EncounterConfig["projectiles"][string]) {
  if (blueBomb.type !== "bomb") throw new Error("blue-bomb must be a bomb");
  return { ...blueBomb, travelSeconds: 0.6 };
}
/**
 * Plan V23 step 100.1 replaced the shipped Queen with her study's export, so
 * the recorded values are checked against the Queen file as it stood before
 * that change, frozen beside this test; every other monster is shipped.
 */
function withPreV23Queen(shipped: EncounterConfig): EncounterConfig {
  // Plan V61's one-phase Beehemoth export cannot express the frozen fixture's
  // phase-8 `startPhaseIndex: 1`; adapt a copy only for validation (the 30 s
  // snapshot scenarios never reach phase 8), leaving the frozen file intact.
  const fixture = structuredClone(preV23Queen) as typeof preV23Queen & {
    phases: { spawns?: { archetype: string; startPhaseIndex: number }[] | null }[];
  };
  for (const phase of fixture.phases)
    for (const spawn of phase.spawns ?? []) {
      const spawned = AUTHORED_MONSTER_FILES[spawn.archetype] as
        | { phases?: readonly unknown[] }
        | undefined;
      if (spawned?.phases !== undefined && spawn.startPhaseIndex >= spawned.phases.length)
        spawn.startPhaseIndex = 0;
    }
  const authored = validateArchetypes(
    // The Miasma and Patience files are checked under their own, larger cap elsewhere.
    { archetypes: { ...withoutMiasma(AUTHORED_MONSTER_FILES), "killer-bee-queen": fixture } },
    new Set(Object.keys(shipped.projectiles)),
    shipped.maxConcurrentMinions,
  )["killer-bee-queen"];
  return {
    ...shipped,
    // The recorded values predate the 2026-11-19 player spawn and the 2026-12-16
    // player height cut (0.778 to 0.467 tiles) as well.
    player: {
      ...shipped.player,
      spawnTiles: { x: 0, y: 0 },
      verticesTiles: scaleBody(loadOutline("beveled-octagon"), 0.556, 0.778),
    },
    // ... and plan V56 DC-V56-4 (blue bomb travel 0.6 s -> 1.6 s).
    projectiles: {
      ...shipped.projectiles,
      "blue-bomb": preV56BlueBomb(shipped.projectiles["blue-bomb"]),
    },
    archetypes: { ...shipped.archetypes, "killer-bee-queen": archetypeFromAuthored(authored) },
  };
}
const config = withoutTargets(withPreV23Queen(ENCOUNTER_CONFIGS["killer-bee-queen"]));

/** Every live projectile in id order, across both lists. */
function liveProjectiles(state: SimulationState): readonly {
  id: number;
  projectileId: string;
  positionTiles: { x: number; y: number };
}[] {
  return [...state.shards, ...state.bombs].sort((a, b) => a.id - b.id);
}

const round = (value: number): string => value.toFixed(9);

function fnv1a(text: string, seed: number): number {
  let hash = seed;
  for (let index = 0; index < text.length; index++) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  return hash;
}

type SecondRecord = Readonly<{
  second: number;
  digest: string;
  hits: number;
  detonations: number;
  live: number;
}>;

/**
 * `immortal` turns god mode on, so the run lasts long enough to fire and
 * detonate every bomb; a mortal run records the accepted hits instead.
 */
function characterize(
  options: { startPhaseIndex?: number },
  seconds: number,
  immortal: boolean,
): SecondRecord[] {
  const state = createSimulation(config, SEED, options);
  state.debugSettings = { ...state.debugSettings, godMode: immortal };
  const records: SecondRecord[] = [];
  let digest = 2166136261;
  let hits = 0;
  let detonations = 0;
  for (let step = 1; step <= seconds * STEPS_PER_SECOND; step++) {
    const result = advanceSimulation(state, config.simulation.fixedStepSeconds, idle);
    const parts: string[] = [`t${state.ticksElapsed}`];
    for (const hit of result.acceptedHits) {
      hits++;
      parts.push(`h${hit.shardId}:${hit.damageHp}`);
    }
    for (const event of result.detonations) {
      detonations++;
      parts.push(
        `d${event.projectileId}:${round(event.positionTiles.x)},${round(event.positionTiles.y)}:${event.radiusTiles}`,
      );
    }
    for (const live of liveProjectiles(state))
      parts.push(
        `p${live.id}:${live.projectileId}:${round(live.positionTiles.x)},${round(live.positionTiles.y)}`,
      );
    digest = fnv1a(parts.join("|"), digest);
    if (step % STEPS_PER_SECOND === 0 || state.phase !== "playing") {
      records.push({
        second: Math.ceil(step / STEPS_PER_SECOND),
        digest: digest.toString(16),
        hits,
        detonations,
        live: liveProjectiles(state).length,
      });
    }
    if (state.phase !== "playing") break;
  }
  return records;
}

const scenarios = [
  { name: "the full fight", options: {}, seconds: 30, file: "phase-0" },
  ...[1, 2, 6].map((phaseIndex) => ({
    name: `a drill into phase ${phaseIndex}`,
    options: { startPhaseIndex: phaseIndex },
    seconds: 20,
    file: `phase-${phaseIndex}`,
  })),
];

for (const scenario of scenarios) {
  for (const immortal of [false, true]) {
    const mode = immortal ? "immortal" : "mortal";
    test(`${scenario.name} behaves as recorded (${mode})`, async () => {
      const records = characterize(scenario.options, scenario.seconds, immortal);
      const last = records[records.length - 1];
      if (immortal) expect(last.detonations).toBeGreaterThan(0);
      else expect(last.hits).toBeGreaterThan(0);
      await expect(JSON.stringify(records, null, 1)).toMatchFileSnapshot(
        `./bomb-split-characterization.${scenario.file}.${mode}.snap.json`,
      );
    });
  }
}
