/**
 * Pure timeline preview for the tagger (plan V18 phase 75, plan V20 step 86.4,
 * plan V23 Q17): one preview frame of what the game will fire for a study's
 * tracks. It runs no simulation and owns no clock; the video's `mediaTime` is
 * the only time it reads (M01, L32).
 */
import { cooldownShortenSeconds } from "../game/simulation/step-ramp";
import {
  attackSpecFromAuthored,
  type AttackSpec,
  type EncounterConfig,
  type ProjectileSpec,
} from "../game/config/encounter";
import type { Vector2 } from "../game/models";
import { BOMB_EXPLOSION_FRAME_SECONDS } from "../game/phaser/appearance-pixels";
import { resolveBombDestination } from "../game/simulation/bombs";
import { markedVolleysBetween } from "../game/simulation/marks";
import { resolveBearings, ringPhaseRadiansAt, shotSpawnTiles } from "../game/simulation/patterns";
import { measuredRangeTilesOf, measuredTravelSeconds } from "./studyExport";
import { windowAt, windowsForTrack, type AttackTrack, type SegmentWindow, type StudyV6 } from "./study";
import { trackMarksOf, trackWindowsOf } from "./trackMarks";
import {
  drawnLifetimeSeconds,
  emitterTilesOf,
  poseAtAge,
  scatterDrawsFor,
  type PreviewDetonation,
  type PreviewFrame,
  type PreviewProjectile,
} from "./previewModel";

export type DraftVolley = Readonly<{
  timeSeconds: number;
  /** The game's `burstsFired`. */
  burstIndex: number;
  /** The shot inside the burst, the game's `volleyIndexInBurst`. */
  volleyIndex: number;
}>;

/** Primes that keep a volley's scatter seed distinct across tracks (above any video's length in ms) and shots. */
const SCATTER_SEED_TRACK_STRIDE = 10_000_019;
const SCATTER_SEED_SHOT_STRIDE = 1009;

/**
 * A volley's scatter seed, from its track, its time in the video and its shot,
 * so every frame redraws the same shots and each window of a track (a repeat
 * cycle, plan V30) draws its own, as the game's generator does.
 */
export function scatterSeedOf(tagIndex: number, volley: DraftVolley): number {
  return (
    (tagIndex * SCATTER_SEED_TRACK_STRIDE + Math.round(volley.timeSeconds * 1000)) * SCATTER_SEED_SHOT_STRIDE +
    volley.volleyIndex
  );
}

/** How long a projectile's shot stays drawn: flight, plus a bomb's explosion. */
function explosionSecondsOf(projectile: ProjectileSpec): number {
  const bomb = projectile.appearance?.bomb;
  return bomb ? bomb.frameOuterPixels.length * BOMB_EXPLOSION_FRAME_SECONDS : 0;
}

function lifetimeOf(projectile: ProjectileSpec): number {
  return drawnLifetimeSeconds(projectile, explosionSecondsOf(projectile));
}

/**
 * Plan V20 step 86.4: one volley of one attack at one age, as the projectiles
 * in flight and the detonations showing. `epochSeconds` is the volley's
 * window epoch, which the ring phase and `secondsSinceEpoch` count from.
 */
export function projectilesOfVolley(input: {
  attack: AttackSpec;
  projectile: ProjectileSpec;
  volley: DraftVolley;
  ageSeconds: number;
  epochSeconds: number;
  emitterTiles: Vector2;
  /** Read by `aim: "arena-center"`; absent is the origin, as in the game. */
  arenaCenterTiles?: Vector2;
  playerTiles: Vector2;
  headingRadians: number;
  tagIndex: number;
}): Readonly<{ projectiles: PreviewProjectile[]; detonations: PreviewDetonation[] }> {
  const {
    attack,
    projectile,
    volley,
    ageSeconds,
    emitterTiles,
    arenaCenterTiles,
    playerTiles,
    headingRadians,
    tagIndex,
    epochSeconds,
  } = input;
  const appearance = projectile.appearance;
  const projectiles: PreviewProjectile[] = [];
  const detonations: PreviewDetonation[] = [];
  if (!appearance) return { projectiles, detonations };
  const explosionSeconds = explosionSecondsOf(projectile);
  const targetTiles = attack.target === "player" ? playerTiles : undefined;
  // The preview has no seed: a `one-of` shows its entries in turn, one per burst.
  const pattern =
    attack.pattern.kind === "one-of"
      ? attack.pattern.patterns[volley.burstIndex % attack.pattern.patterns.length]
      : attack.pattern;
  const sinceEpochSeconds = Math.max(0, volley.timeSeconds - epochSeconds);
  // L14: the game's own inputs, so per-burst advance and arm spread show.
  const bearings = resolveBearings(pattern, {
    enemyPositionTiles: emitterTiles,
    playerPositionTiles: playerTiles,
    enemyHeadingRadians: headingRadians,
    arenaCenterTiles,
    ringPhaseRadians:
      pattern.kind === "ring"
        ? ringPhaseRadiansAt(pattern, pattern.initialPhaseRadians, volley.timeSeconds - epochSeconds)
        : 0,
    volleyIndexInBurst: volley.volleyIndex,
    burstsFired: volley.burstIndex,
    secondsSinceEpoch: sinceEpochSeconds,
    drawnUnitRandoms: scatterDrawsFor(pattern, scatterSeedOf(tagIndex, volley)),
  });
  for (const bearing of bearings) {
    const spawnTiles = shotSpawnTiles(emitterTiles, bearing);
    const pose = poseAtAge(
      projectile,
      spawnTiles,
      bearing.bearingRadians,
      ageSeconds,
      targetTiles,
    );
    if (pose) {
      projectiles.push({ tagIndex, appearance, ageSeconds, ...pose });
      continue;
    }
    if (projectile.type !== "bomb" || !appearance.bomb) continue;
    const sinceLandingSeconds = ageSeconds - projectile.travelSeconds;
    if (sinceLandingSeconds >= 0 && sinceLandingSeconds < explosionSeconds)
      detonations.push({
        tagIndex,
        positionTiles: resolveBombDestination(
          projectile,
          spawnTiles,
          bearing.bearingRadians,
          targetTiles,
        ),
        radiusTiles: projectile.detonationRadiusTiles,
      });
  }
  return { projectiles, detonations };
}

export type DraftFrame = Readonly<{
  frame: PreviewFrame;
  /** L36: attacks whose projectile has no sprite, so nothing of them is drawn. */
  undrawnAttackIds: readonly string[];
}>;

export type TimelinePreviewInput = Readonly<{
  study: StudyV6;
  windows: readonly SegmentWindow[];
  config: EncounterConfig;
  timeSeconds: number;
  playerTiles: Vector2;
  headingRadians: number;
}>;

/**
 * Plan V23 Q14: a bomb track fires its measured variant, so its measured
 * flight time and range replace the catalog's, as export writes them.
 */
export function withMeasuredBomb(projectile: ProjectileSpec, track: AttackTrack): ProjectileSpec {
  if (projectile.type !== "bomb") return projectile;
  const travelSeconds = measuredTravelSeconds(track);
  const rangeTiles = track.attack.target === "player" ? null : measuredRangeTilesOf(track);
  return {
    ...projectile,
    ...(travelSeconds === null ? {} : { travelSeconds }),
    ...(rangeTiles === null ? {} : { rangeTiles }),
  };
}

/**
 * A cadence track (step 160.2) fires like the game: from each window's
 * telegraph end plus the initial delay, `shotsPerBurst` volleys
 * `shotIntervalSeconds` apart, then the cooldown; a window's last volley is
 * before its end. Only a fixed cadence is previewed.
 */
function cadenceVolleysOf(
  track: AttackTrack,
  windows: readonly SegmentWindow[],
  timeSeconds: number,
  lifetimeSeconds: number,
): readonly Readonly<{ volley: DraftVolley; epochSeconds: number }>[] {
  const cadence = track.attack.cadence;
  // Stryker disable next-line ConditionalExpression: equivalent: without shotsPerBurst the destructuring below yields an undefined count, a NaN period and the same empty result; the guard only narrows the type.
  if (!("shotsPerBurst" in cadence)) return [];
  // A missing cooldown (cooldown choices) makes the period NaN, which is not previewed below.
  const { shotsPerBurst, shotIntervalSeconds, cooldownAfterLastShotSeconds = NaN, initialDelaySeconds } = cadence;
  const period = (shotsPerBurst - 1) * shotIntervalSeconds + cooldownAfterLastShotSeconds;
  if (!(period > 0)) return [];
  const segmentWindowsOfTrack = windowsForTrack(windows, track.location);
  const volleys: { volley: DraftVolley; epochSeconds: number }[] = [];
  const ramped = cadence.cooldownRamp !== undefined || cadence.cooldownStepRamp !== undefined;
  for (const window of trackWindowsOf(track, windows)) {
    if (ramped) {
      // The game's variable cadence: each cooldown is shortened by the ramp, measured from the window's epoch.
      let due = window.epochSeconds + initialDelaySeconds;
      for (let shotCount = 0; due <= timeSeconds && due < window.endSeconds; shotCount++) {
        const shot = shotCount % shotsPerBurst;
        if (due >= timeSeconds - lifetimeSeconds)
          volleys.push({
            volley: { timeSeconds: due, burstIndex: Math.floor(shotCount / shotsPerBurst), volleyIndex: shot },
            epochSeconds: (windowAt(segmentWindowsOfTrack, due) ?? window).epochSeconds,
          });
        const step =
          shot < shotsPerBurst - 1
            ? shotIntervalSeconds
            : cooldownAfterLastShotSeconds - cooldownShortenSeconds(cadence, due - window.epochSeconds);
        if (!(step > 0)) break;
        due += step;
      }
      continue;
    }
    const first = window.epochSeconds + initialDelaySeconds;
    // Stryker disable next-line ArithmeticOperator: equivalent: a wider upper bound only visits bursts whose volleys the per-volley window and lifetime checks below discard.
    const lastBurst = Math.floor((Math.min(timeSeconds, window.endSeconds) - first) / period);
    for (let burst = Math.max(0, Math.ceil((timeSeconds - lifetimeSeconds - first) / period) - 1); burst <= lastBurst; burst++)
      for (let shot = 0; shot < shotsPerBurst; shot++) {
        const volleySeconds = first + burst * period + shot * shotIntervalSeconds;
        if (volleySeconds > timeSeconds || volleySeconds < timeSeconds - lifetimeSeconds || volleySeconds >= window.endSeconds)
          continue;
        volleys.push({
          volley: { timeSeconds: volleySeconds, burstIndex: burst, volleyIndex: shot },
          epochSeconds: (windowAt(segmentWindowsOfTrack, volleySeconds) ?? window).epochSeconds,
        });
      }
  }
  return volleys;
}

/**
 * Plan V23 Q04, Q17: each window of the track replays the volleys
 * `markedVolleysBetween` gives for the track's exported marks, from the
 * window's start, while still drawn and before the window's end. Each volley's
 * epoch is the epoch of the segment window it falls in.
 */
export function previewVolleysOf(
  track: AttackTrack,
  windows: readonly SegmentWindow[],
  timeSeconds: number,
  lifetimeSeconds: number,
): readonly Readonly<{ volley: DraftVolley; epochSeconds: number }>[] {
  const marks = trackMarksOf(track, windows, track.exportsCadence === true);
  if (marks === null) return track.exportsCadence ? cadenceVolleysOf(track, windows, timeSeconds, lifetimeSeconds) : [];
  const segmentWindowsOfTrack = windowsForTrack(windows, track.location);
  return trackWindowsOf(track, windows)
    .filter((window) => window.startSeconds <= timeSeconds)
    .flatMap((window) =>
      markedVolleysBetween(
        marks,
        timeSeconds - window.startSeconds - lifetimeSeconds,
        timeSeconds - window.startSeconds,
      ).flatMap((volley) => {
        const volleySeconds = window.startSeconds + volley.offsetSeconds;
        if (volleySeconds >= window.endSeconds) return [];
        return [
          {
            volley: {
              timeSeconds: volleySeconds,
              burstIndex: volley.burstIndex,
              volleyIndex: volley.shotIndex,
            },
            epochSeconds: (windowAt(segmentWindowsOfTrack, volleySeconds) ?? window).epochSeconds,
          },
        ];
      }),
    );
}

/**
 * Plan V23 Q17: one frame of what the game will fire. A projectile's
 * `tagIndex` is its track's index in the study, so the selected track can be
 * highlighted. A track export drops draws nothing.
 */
export function previewAt(input: TimelinePreviewInput): DraftFrame {
  const { study, config, timeSeconds, playerTiles, headingRadians } = input;
  const emitterTiles = emitterTilesOf(config);
  const projectiles: PreviewProjectile[] = [];
  const detonations: PreviewDetonation[] = [];
  const undrawn = new Set<string>();
  study.tracks.forEach((track, tagIndex) => {
    const attack = attackSpecFromAuthored(track.attack);
    const catalog = config.projectiles[attack.projectileId];
    if (!catalog?.appearance) {
      undrawn.add(track.id);
      return;
    }
    const projectile = withMeasuredBomb(catalog, track);
    for (const { volley, epochSeconds } of previewVolleysOf(
      track,
      input.windows,
      timeSeconds,
      lifetimeOf(projectile),
    )) {
      const drawn = projectilesOfVolley({
        attack,
        projectile,
        volley,
        ageSeconds: timeSeconds - volley.timeSeconds,
        epochSeconds,
        emitterTiles,
        arenaCenterTiles: config.arena.shape.centerTiles,
        playerTiles,
        headingRadians,
        tagIndex,
      });
      projectiles.push(...drawn.projectiles);
      detonations.push(...drawn.detonations);
    }
  });
  return {
    frame: {
      timeSeconds,
      arena: config.arena.shape,
      emitterTiles,
      playerTiles,
      headingRadians,
      projectiles,
      detonations,
    },
    undrawnAttackIds: [...undrawn],
  };
}
