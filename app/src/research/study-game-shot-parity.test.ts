/**
 * Study-to-game shot parity over a whole Killer Bee Queen fight: every shot
 * the tagger's preview draws for the committed study is fired by the game,
 * from the same point, on the same bearing, with the same flight.
 * `study-game-parity.test.ts` compares only when volleys fire.
 *
 * The fight is one continuous, undrilled run with the Nests and their minions
 * alive. The preview is asked what it draws for the Queen where the game has
 * her, facing as she faces, with the player where the game has the player, so
 * her walking and her aim are respected and only the shots are compared.
 */
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { AUTHORED_MONSTER_FILES } from "../game/config/data";
import { DEFAULT_DEBUG_SETTINGS } from "../game/config/debug";
import {
  attackSpecFromAuthored,
  encounterConfigOf,
  primaryArchetype,
  type AttackSpec,
  type EncounterConfig,
  type PhaseSpec,
} from "../game/config/encounter";
import type { Vector2 } from "../game/models";
import { resolveBearings, scatterDrawCount, shotSpawnTiles } from "../game/simulation/patterns";
import { activeAttacks } from "../game/simulation/phases";
import { resolveShardLifetime } from "../game/simulation/projectiles";
import { advanceSimulation, createSimulation, setDebugSettings } from "../game/simulation/simulation";
import { previewVolleysOf, projectilesOfVolley, withMeasuredBomb } from "./draftPreview";
import { segmentIdOf, type AttackTrack, type StudyV6 } from "./study";
import { exportedTracksOf, studyWindowsOfFile } from "./studyExport";
import { validateObservationExport } from "./tagging";
import { firstWindowOf } from "./trackMarks";
import { IDLE_INPUT as IDLE } from "../game/simulation/test-support";

const STUDY_FILE = "killer-bee-queen-study-TFclwuPtC94.json";
const DOCS = new URL("../../../docs/", import.meta.url);
const SEED = 1;
/** The fastest ring in the fight turns well under 1 degree in one simulation step. */
const BEARING_TOLERANCE_DEGREES = 1;
const POSITION_TOLERANCE_TILES = 1e-6;
/** A bomb thrown 12 tiles on a bearing 1 degree off lands 0.21 tiles away. */
const LANDING_TOLERANCE_TILES = 0.25;
const FLIGHT_TOLERANCE = 1e-9;
/** A fight the pacing below fails to finish stops here instead of hanging. */
const MAX_FIGHT_SECONDS = 1200;

const study = validateObservationExport(JSON.parse(readFileSync(new URL(STUDY_FILE, DOCS), "utf8"))) as StudyV6;
const config = encounterConfigOf("killer-bee-queen");
const archetype = primaryArchetype(config);
const windows = studyWindowsOfFile(study, AUTHORED_MONSTER_FILES["killer-bee-queen"]);
const { fixedStepSeconds } = config.simulation;
// Cadence tracks (step 160.2) have no marks to compare; phase-4-findings.test.ts covers them.
const exported = exportedTracksOf(study, windows).flatMap(({ track, marks }) => (marks === null ? [] : [track]));

type Shot = Readonly<{
  spawnTiles: Vector2;
  bearingDegrees: number;
  /** A bullet's speed; null for a bomb. */
  speedTilesPerSecond: number | null;
  /** Seconds until a bullet expires or a bomb lands. */
  lifetimeSeconds: number;
  /** Where a bomb lands; null for a bullet. */
  landsAtTiles: Vector2 | null;
}>;

/** One simulation step of the fight: where everyone is once it ends, and what was fired in it. */
type FightStep = Readonly<{
  queenTiles: Vector2;
  headingRadians: number;
  playerTiles: Vector2;
  shots: readonly Shot[];
}>;

type Fight = Readonly<{
  steps: readonly FightStep[];
  /** When each attack's clock first counted its marks from, by `clockKey`. */
  entrySeconds: ReadonlyMap<string, number>;
}>;

const degreesOf = (radians: number) => (radians * 180) / Math.PI;
const distanceTiles = (a: Vector2, b: Vector2) => Math.hypot(a.x - b.x, a.y - b.y);
/** The smaller angle between two bearings. */
const angleBetweenDegrees = (a: number, b: number) => Math.abs(((((a - b) % 360) + 540) % 360) - 180);
const clockKey = (segmentId: string, attackId: string) => `${segmentId} ${attackId}`;
const keyOf = (track: AttackTrack) => clockKey(segmentIdOf(track.location), track.attack.id);
const spanOf = (track: AttackTrack) => {
  const window = firstWindowOf(track, windows)!;
  return window.endSeconds - window.startSeconds;
};

/**
 * Plays the fight in god mode with the player standing still. The Queen takes
 * no damage, so the test paces her: once every exported track of her phase has
 * run for its study window, her health drops to the next phase's threshold.
 */
function playFight(): Fight {
  const state = createSimulation(config, SEED);
  setDebugSettings(state, { ...DEFAULT_DEBUG_SETTINGS, godMode: true });
  const queen = state.enemies.find((enemy) => enemy.archetypeId === archetype.id)!;
  const steps: FightStep[] = [];
  const entrySeconds = new Map<string, number>();
  const phaseHasRun = (phaseId: string) =>
    exported
      .filter((track) => track.location.phaseId === phaseId)
      .every((track) => {
        const entered = entrySeconds.get(keyOf(track));
        return entered !== undefined && state.elapsedSeconds > entered + spanOf(track) + fixedStepSeconds;
      });
  while (state.phase === "playing" && state.elapsedSeconds < MAX_FIGHT_SECONDS) {
    const firstNewId = state.nextShardId;
    advanceSimulation(state, fixedStepSeconds, IDLE);
    steps[state.ticksElapsed] = {
      queenTiles: { ...queen.positionTiles },
      headingRadians: queen.headingRadians,
      playerTiles: { ...state.player.positionTiles },
      shots: [
        ...state.shards
          .filter((shard) => shard.id >= firstNewId)
          .map((shard) => ({
            spawnTiles: shard.spawnPositionTiles,
            bearingDegrees: degreesOf(shard.spawnOrientationRadians),
            speedTilesPerSecond: Math.hypot(shard.velocityTilesPerSecond.x, shard.velocityTilesPerSecond.y),
            lifetimeSeconds: shard.lifetimeSeconds,
            landsAtTiles: null,
          })),
        ...state.bombs
          .filter((bomb) => bomb.id >= firstNewId)
          .map((bomb) => ({
            spawnTiles: { ...bomb.positionTiles },
            bearingDegrees: degreesOf(bomb.orientationRadians),
            speedTilesPerSecond: null,
            lifetimeSeconds: bomb.lifetimeSeconds,
            landsAtTiles: bomb.detonationTargetTiles,
          })),
      ],
    };
    const phase = archetype.phases[queen.phaseIndex];
    const subPhase = phase.subPhases?.[queen.subPhaseIndex];
    activeAttacks(archetype, queen).forEach((attack, index) => {
      const marks = queen.attackClocks[index].marks;
      if (!marks) return;
      const segmentId = index < phase.attacks.length || !subPhase ? phase.id : `${phase.id}/${subPhase.id}`;
      const key = clockKey(segmentId, attack.id);
      if (!entrySeconds.has(key)) entrySeconds.set(key, marks.entrySeconds);
    });
    if (!phaseHasRun(phase.id)) continue;
    const next = archetype.phases[queen.phaseIndex + 1];
    if (!next) break;
    queen.healthHp = next.enterAtHpFraction * queen.maxHealthHp!;
  }
  return { steps, entrySeconds };
}

/** The shots the preview draws for one volley of `track`, with the Queen and the player as `step` has them. */
function previewShots(
  track: AttackTrack,
  volley: ReturnType<typeof previewVolleysOf>[number],
  step: FightStep,
): Shot[] {
  const attack = attackSpecFromAuthored(track.attack);
  const projectile = withMeasuredBomb(config.projectiles[attack.projectileId], track);
  const drawnAt = (ageSeconds: number) =>
    projectilesOfVolley({
      attack,
      projectile,
      ...volley,
      ageSeconds,
      emitterTiles: step.queenTiles,
      playerTiles: step.playerTiles,
      headingRadians: step.headingRadians,
      tagIndex: 0,
    });
  const fired = drawnAt(0).projectiles;
  if (projectile.type !== "bomb")
    return fired.map((shot) => ({
      spawnTiles: shot.positionTiles,
      bearingDegrees: degreesOf(shot.orientationRadians),
      speedTilesPerSecond: projectile.speedTilesPerSecond,
      lifetimeSeconds: resolveShardLifetime(projectile).lifetimeSeconds,
      landsAtTiles: null,
    }));
  // A bomb's explosion is drawn where it lands, from the moment it lands.
  const landings = drawnAt(projectile.travelSeconds).detonations;
  return fired.map((shot, index) => ({
    spawnTiles: shot.positionTiles,
    bearingDegrees: degreesOf(shot.orientationRadians),
    speedTilesPerSecond: null,
    lifetimeSeconds: projectile.travelSeconds,
    landsAtTiles: landings[index].positionTiles,
  }));
}

const sameShot = (drawn: Shot, fired: Shot) =>
  distanceTiles(drawn.spawnTiles, fired.spawnTiles) <= POSITION_TOLERANCE_TILES &&
  angleBetweenDegrees(drawn.bearingDegrees, fired.bearingDegrees) <= BEARING_TOLERANCE_DEGREES &&
  (drawn.speedTilesPerSecond === null) === (fired.speedTilesPerSecond === null) &&
  Math.abs((drawn.speedTilesPerSecond ?? 0) - (fired.speedTilesPerSecond ?? 0)) <= FLIGHT_TOLERANCE &&
  Math.abs(drawn.lifetimeSeconds - fired.lifetimeSeconds) <= FLIGHT_TOLERANCE &&
  (drawn.landsAtTiles === null) === (fired.landsAtTiles === null) &&
  (drawn.landsAtTiles === null ||
    distanceTiles(drawn.landsAtTiles, fired.landsAtTiles!) <= LANDING_TOLERANCE_TILES);

/** A drawn shot the game did not fire; `drawn` is null when the volley was due after the fight stopped. */
type Miss = Readonly<{ offsetSeconds: number; tick: number; drawn: Shot | null; fired: readonly Shot[] }>;

type Comparison = Readonly<{
  byTrack: ReadonlyMap<string, Readonly<{ drawn: number; misses: readonly Miss[] }>>;
  /** Queen shots fired on a compared step that no drawn shot answered. */
  extra: readonly Readonly<{ tick: number; shot: Shot }>[];
}>;

const queenRadiiTiles = new Set(
  archetype.phases
    .flatMap((phase) => [...phase.attacks, ...(phase.subPhases ?? []).flatMap((sub) => sub.attacks)])
    .flatMap((attack) => (attack.pattern.kind === "one-of" ? [] : [attack.pattern.emitterRadiusTiles])),
);

/** Whether `shot` left the Queen as `step` has her: on some radius of hers, along its own bearing. */
const firedByQueen = (shot: Shot, step: FightStep) =>
  [...queenRadiiTiles].some(
    (emitterRadiusTiles) =>
      distanceTiles(
        shotSpawnTiles(step.queenTiles, { bearingRadians: (shot.bearingDegrees * Math.PI) / 180, emitterRadiusTiles }),
        shot.spawnTiles,
      ) <= POSITION_TOLERANCE_TILES,
  );

/**
 * Pairs every shot the preview draws for each exported track's first window
 * with a shot the game fired on the step the volley was due. One pool per step
 * is shared by all tracks, so each game shot answers at most one drawn shot in
 * the whole fight, and a Queen shot left unanswered on a compared step is extra.
 */
function compareFight(fight: Fight): Comparison {
  const unusedOf = new Map<number, Shot[]>();
  const byTrack = new Map<string, Readonly<{ drawn: number; misses: readonly Miss[] }>>();
  for (const track of exported) {
    const window = firstWindowOf(track, windows)!;
    const entered = fight.entrySeconds.get(keyOf(track));
    if (entered === undefined) throw new Error(`The fight never entered ${keyOf(track)}.`);
    const misses: Miss[] = [];
    let drawn = 0;
    for (const volley of previewVolleysOf(track, windows, window.endSeconds, spanOf(track) + 1)) {
      const offsetSeconds = volley.volley.timeSeconds - window.startSeconds;
      // A marked volley fires on the first step at or after its time.
      const tick = Math.ceil((entered + offsetSeconds) / fixedStepSeconds - 1e-6);
      const step = fight.steps[tick];
      if (step === undefined) {
        misses.push({ offsetSeconds, tick, drawn: null, fired: [] });
        continue;
      }
      if (!unusedOf.has(tick)) unusedOf.set(tick, [...step.shots]);
      const unused = unusedOf.get(tick)!;
      for (const shot of previewShots(track, volley, step)) {
        drawn++;
        const index = unused.findIndex((fired) => sameShot(shot, fired));
        if (index < 0) misses.push({ offsetSeconds, tick, drawn: shot, fired: step.shots });
        else unused.splice(index, 1);
      }
    }
    byTrack.set(keyOf(track), { drawn, misses });
  }
  const extra = [...unusedOf].flatMap(([tick, unused]) =>
    unused.filter((shot) => firedByQueen(shot, fight.steps[tick])).map((shot) => ({ tick, shot })),
  );
  return { byTrack, extra };
}

// A study committed without a fight here would ship shots nothing compares with
// its preview (P08). Its monster needs a fight of its own first: this one paces
// only the encounter's primary enemy, which a minion's study cannot use.
test("every committed study has its shots compared here", () => {
  expect(readdirSync(DOCS).filter((name) => /-study-.*\.json$/.test(name))).toEqual([STUDY_FILE]);
});

describe("study-game shot parity: the whole fight", () => {
  const comparison = compareFight(playFight());

  test("the study exports at least one marked track", () => expect(exported.length).toBeGreaterThan(0));

  // Finding P08 in docs/study-parity-plan.md: the game and the preview each
  // draw a scatter shot at random, so no test can pair their shots. The seven
  // marked scatter arms were re-authored as the even `spread` the user tuned.
  test("no exported track uses scatter, whose shots cannot be compared one for one", () => {
    expect(
      exported
        .filter((track) => scatterDrawCount(attackSpecFromAuthored(track.attack).pattern) > 0)
        .map(keyOf),
    ).toEqual([]);
  });

  test.each(exported.map((track) => [keyOf(track), track] as const))(
    "%s fires every shot the preview draws",
    (_key, track) => {
      const { drawn, misses } = comparison.byTrack.get(keyOf(track))!;
      expect(misses.length, JSON.stringify({ drawn, missed: misses.length, first: misses[0] })).toBe(0);
      expect(drawn).toBeGreaterThan(0);
    },
  );

  test("the Queen fires no shot the preview does not draw, on any step a drawn volley is due", () => {
    expect(comparison.extra.length, JSON.stringify(comparison.extra[0])).toBe(0);
  });
});

// Cadence tracks (step 160.2) have no marked volley for the preview to draw, so
// their first wave is compared as the study's own attack resolves it: the same
// fan of bearings, from the same emitter radius, with the same flight.
describe("study-game shot parity: cadence tracks", () => {
  const cadenceTracks = exportedTracksOf(study, windows).flatMap(({ track, marks }) =>
    marks === null ? [track] : [],
  );
  const degreesMod = (value: number) => Math.round((((value % 360) + 360) % 360) * 1e6) / 1e6;

  test("the study keeps at least one cadence track", () => expect(cadenceTracks.length).toBeGreaterThan(0));

  /**
   * A config whose one phase holds only `attack`, standing still, so the first
   * wave is that attack's own: other attacks sharing its projectile in the
   * shipped phase cannot fire first and answer for it.
   */
  function isolatedConfig(attack: AttackSpec, phaseIndex: number): EncounterConfig {
    const source = archetype.phases[phaseIndex];
    const phase: PhaseSpec = {
      id: source.id,
      enterAtHpFraction: 1,
      exitAfterSeconds: null,
      telegraphSeconds: source.telegraphSeconds,
      invulnerableOnEnterSeconds: 0,
      telegraphColor: source.telegraphColor,
      movement: { kind: "stationary" },
      progression: null,
      attacks: [attack],
      subPhases: null,
      spawns: null,
    };
    return {
      ...config,
      archetypes: {
        ...config.archetypes,
        [archetype.id]: { ...archetype, phases: [phase] },
      },
    };
  }

  test.each(cadenceTracks.map((track) => [keyOf(track), track] as const))(
    "%s fires the first wave the study's attack resolves",
    (_key, track) => {
      const attack = attackSpecFromAuthored(track.attack);
      const projectile = config.projectiles[attack.projectileId];
      if (attack.pattern.kind === "one-of") throw new Error("a cadence track has a single pattern");
      const phaseIndex = archetype.phases.findIndex((phase) => phase.id === track.location.phaseId);
      const state = createSimulation(isolatedConfig(attack, phaseIndex), SEED, {
        drill: { phaseIndices: [0], loop: false },
      });
      setDebugSettings(state, { ...DEFAULT_DEBUG_SETTINGS, godMode: true });
      const enemy = state.enemies.find((candidate) => candidate.archetypeId === archetype.id)!;
      let shards: typeof state.shards = [];
      let bombs: typeof state.bombs = [];
      for (let tick = 0; tick < 60 / fixedStepSeconds && shards.length === 0 && bombs.length === 0; tick++) {
        advanceSimulation(state, fixedStepSeconds, IDLE);
        shards = state.shards.filter((shard) => shard.projectileId === attack.projectileId);
        bombs = state.bombs.filter((bomb) => bomb.projectileId === attack.projectileId);
      }
      const clock = enemy.attackClocks[0];
      const expected = resolveBearings(attack.pattern, {
        enemyPositionTiles: enemy.positionTiles,
        playerPositionTiles: state.player.positionTiles,
        enemyHeadingRadians: enemy.headingRadians,
        arenaCenterTiles: state.config.arena.shape.centerTiles,
        ringPhaseRadians: attack.pattern.kind === "ring" ? clock.ringPhaseRadians : 0,
        volleyIndexInBurst: 0,
        burstsFired: 0,
        secondsSinceEpoch: Math.max(0, state.elapsedSeconds - clock.epochSeconds),
      }).map((bearing) => degreesMod(degreesOf(bearing.bearingRadians))).sort((a, b) => a - b);
      const fired = [
        ...shards.map((shard) => degreesMod(degreesOf(shard.spawnOrientationRadians))),
        ...bombs.map((bomb) => degreesMod(degreesOf(bomb.orientationRadians))),
      ].sort((a, b) => a - b);
      expect(fired).toHaveLength(expected.length);
      fired.forEach((bearing, index) =>
        expect(angleBetweenDegrees(bearing, expected[index])).toBeLessThanOrEqual(BEARING_TOLERANCE_DEGREES),
      );
      if (projectile.type === "bomb")
        bombs.forEach((bomb) => expect(bomb.lifetimeSeconds).toBeCloseTo(projectile.travelSeconds, 9));
      else {
        const speed = "speedTilesPerSecond" in projectile ? projectile.speedTilesPerSecond : NaN;
        shards.forEach((shard) =>
          expect(Math.hypot(shard.velocityTilesPerSecond.x, shard.velocityTilesPerSecond.y)).toBeCloseTo(
            speed,
            9,
          ),
        );
      }
    },
  );
});
