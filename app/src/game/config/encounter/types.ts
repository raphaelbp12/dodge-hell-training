import type { Arena, Vector2 } from "../../models";
import type {
  ArmPattern,
  AuthoredAttackCadence,
  AuthoredAttackMarks,
  AuthoredProbabilisticCadence,
  AuthoredVolleyOrigins,
  AuthoredScatterPattern,
  AuthoredSpawnPlacement,
  AuthoredWeapon,
  TelegraphColorName,
} from "../data";
import type { ConditionApplication, ConditionKey } from "../../simulation/conditions";

export type ProjectileMotion =
  | Readonly<{
      kind: "boomerang";
      reversalAgeSeconds: number;
      lifetimeSeconds: number;
    }>
  | Readonly<{
      kind: "linear";
      rangeTiles: number;
    }>
  | Readonly<{
      kind: "turning";
      rangeTiles: number;
      turnRateDegreesPerSecond: number;
    }>
  | Readonly<{
      kind: "wavy";
      rangeTiles: number;
      amplitudeTiles: number;
      frequencyHz: number;
    }>
  | Readonly<{
      kind: "accelerating";
      rangeTiles: number;
      /** Age at which the speed starts to change. */
      delaySeconds: number;
      accelerationTilesPerSecondSquared: number;
      /** Positive and different from the bullet's initial `speedTilesPerSecond`. */
      finalSpeedTilesPerSecond: number;
    }>
  | Readonly<{
      kind: "step";
      rangeTiles: number;
      /** Age at which the speed switches from `speedTilesPerSecond` to `speedAfterTilesPerSecond`. */
      stepAfterSeconds: number;
      speedAfterTilesPerSecond: number;
    }>
  | Readonly<{
      kind: "staged";
      /** Harmless first-stage travel time before the shard becomes `nextProjectileId`. */
      firstStageSeconds: number;
      nextProjectileId: string;
    }>
  | Readonly<{
      kind: "path";
      /** Flown in order; the bullet expires when the last one ends. */
      legs: readonly PathLeg[];
    }>;

/** One leg of a `path` bullet (plan V61 DC-V61-1 to DC-V61-3). */
export type PathLeg = Readonly<{
  /** A whole number of fixed steps. */
  seconds: number;
  /** Instant turn at the leg's start, clockwise. Not allowed on the first leg. */
  turnDegrees?: number;
  /** Constant turn during the leg, clockwise. Absent means 0. */
  turnRateDegreesPerSecond?: number;
  /** Speed at the leg's start. Absent means the speed the previous leg ended with. Not allowed on the first leg. */
  speedTilesPerSecond?: number;
  /** Speed at the leg's end, reached at a constant rate. Absent means no change. */
  endSpeedTilesPerSecond?: number;
}>;

export type ProjectileBombSpec = Readonly<{
  frameOuterPixels: readonly number[];
  borderPixels: number;
  bodyColor: string;
}>;

export type ProjectileAppearanceSpec = Readonly<{
  id: string;
  nativeWidthPixels: number;
  nativeHeightPixels: number;
  /** Resolved hex colours, or null for a transparent cell. */
  pixels: readonly (readonly (string | null)[])[];
  palette: Readonly<Record<string, string>>;
  pixelsPerTile: number;
  visualWidthTiles: number;
  visualHeightTiles: number;
  /** Compound collision rectangles derived from the opaque pixel runs. */
  partsTiles: readonly (readonly Vector2[])[];
  source: string;
  /** Clockwise turn from the shard heading to the sprite and to the hitbox taken from it, degrees. */
  rotationOffsetDegrees?: number;
  /** False keeps the sprite upright on screen; only a harmless `staged` shot may use it. Default true. */
  rotatesWithHeading?: boolean;
  /** Colours the drawn sprite is multiplied by in turn, from the shard's birth. Drawing only. */
  tintCycle?: Readonly<{ secondsPerColor: number; colors: readonly string[] }>;
  /** Colours the drawn sprite may be multiplied by; each shard keeps the one its id picks. Drawing only. */
  tintChoices?: readonly string[];
  /** Clockwise turn of the drawing from its heading, degrees a second of the shard's age: the extract object's `Rotation` (ms a radian). Drawing only. */
  spinDegreesPerSecond?: number;
  bomb?: ProjectileBombSpec;
}>;

type ProjectileCommonSpec = Readonly<{
  id: string;
  damageHp: number;
  armorPiercing: boolean;
  conditions: readonly ConditionApplication[];
  verticesTiles: readonly Vector2[];
  collisionPartsTiles: readonly (readonly Vector2[])[];
  appearance: ProjectileAppearanceSpec | null;
  expiration: string;
  hitPolicy: string;
}>;

export type BulletSpec = ProjectileCommonSpec &
  Readonly<{
    type: "bullet";
    speedTilesPerSecond: number;
    motion: ProjectileMotion;
    /** The shot is a point: it hits while its position is at most this far from the player's position on each arena axis. Replaces body and player outline. */
    hitSquareHalfTiles?: number;
    /** The same, for a round area: at most this far from the player's position in a straight line. */
    hitCircleRadiusTiles?: number;
  }>;

/**
 * A bomb (N21): defined by where and when it explodes. Range is measured from
 * the spawn point (N24); its speed is derived, never stored (N25).
 */
export type BombSpec = ProjectileCommonSpec &
  Readonly<{
    type: "bomb";
    rangeTiles: number;
    travelSeconds: number;
    detonationRadiusTiles: number;
  }>;

export type ProjectileSpec = BulletSpec | BombSpec;

/**
 * One rotating ring of arms. The optional fields deliberately subsume the
 * pattern names later phases might otherwise invent: a spiral is a ring with
 * a nonzero `clockwiseDegreesPerSecond`; a static radial burst is a ring with
 * a zero rotation rate; and the Queen's phase 6 machinegun is a ring with
 * `arms: 2`, a high rotation rate, gap sectors and an arm spread.
 *
 * A gap sector is measured in the pattern's own frame, anchored at
 * `initialPhaseRadians`, and an arm is suppressed while its current bearing
 * falls inside one. The live rotation therefore sweeps arms through a fixed
 * opening rather than carrying the opening with them.
 *
 * `armSpreadDegreesPerSecond` adds `armIndex * elapsed` degrees of lag to each
 * successive arm, growing from zero at the clock epoch and clamping at
 * `maxArmSpreadDegrees`. A maximum at or above `360 / (arms * (arms - 1))`
 * would carry two arms onto the same bearing and is rejected.
 */
export type RingPattern = Readonly<{
  kind: "ring";
  arms: number;
  emitterRadiusTiles: number;
  initialPhaseRadians: number;
  clockwiseDegreesPerSecond: number;
  perBurstAdvanceDegrees?: number;
  /** Advances the ring once for every volley fired by its clock, not per burst group. */
  perVolleyAdvanceDegrees?: number;
  /** Rotates each fired shard's heading away from its outward spawn bearing (e.g. +90 for a clockwise tangent). */
  shotHeadingOffsetDegrees?: number;
  gapSectorsDegrees?: readonly (readonly [number, number])[];
  armSpreadDegreesPerSecond?: number;
  maxArmSpreadDegrees?: number;
  /**
   * DC-V45-14: `front` starts arm 0 at the enemy's current heading plus
   * `offsetDegrees` instead of the ring's absolute phase. Both or neither.
   */
  aim?: "front" | "player";
  offsetDegrees?: number;
  /** What each arm fires; absent means a single shot (N03, N05). Inner angles stay in degrees. */
  armPattern?: ArmPattern;
}>;

export type SpreadPattern =
  | Readonly<{
      kind: "spread";
      shots: number;
      arcDegrees: number;
      aim: "player";
      emitterRadiusTiles: number;
    }>
  | Readonly<{
      kind: "spread";
      shots: number;
      arcDegrees: number;
      aim: "arena-center";
      emitterRadiusTiles: number;
    }>
  | Readonly<{
      kind: "spread";
      shots: number;
      arcDegrees: number;
      aim: "owner";
      emitterRadiusTiles: number;
    }>
  | Readonly<{
      kind: "spread";
      shots: number;
      arcDegrees: number;
      aim: "fixed";
      fixedBearingDegrees: number;
      emitterRadiusTiles: number;
    }>
  | Readonly<{
      kind: "spread";
      shots: number;
      arcDegrees: number;
      aim: "front";
      /** N16: 0 is ahead of the enemy's movement heading, 180 behind. */
      offsetDegrees: number;
      emitterRadiusTiles: number;
    }>;

/** Identical to the authored shape: a continuous cone or discrete offset choices (DC-V45-15). */
export type ScatterPattern = AuthoredScatterPattern;

export type { ArmPattern };

export type OneOfPattern = Readonly<{
  kind: "one-of";
  patterns: readonly (RingPattern | SpreadPattern | ScatterPattern)[];
}>;

export type AttackPattern =
  | RingPattern
  | SpreadPattern
  | ScatterPattern
  | OneOfPattern;

/**
 * An enemy's movement behaviour, authored per archetype (step 22.1). `chase`
 * is the sole kind the shipped Crystal Worm uses and the only one
 * `validateShippedEncounter` holds below the Paladin's speed; the debug panel
 * only ever edits a `chase` speed. `orbit`'s tangential speed is not
 * limited: data decides it (DC-V51-11).
 */
export type MovementSpec =
  | Readonly<{ kind: "chase"; speedTilesPerSecond: number }>
  | Readonly<{ kind: "stationary" }>
  | Readonly<{
      kind: "move-to-point";
      /** The arena centre, or a point in tiles from it (DC-V61-5). */
      target: "arena-center" | Vector2;
      speedTilesPerSecond: number;
    }>
  | Readonly<{
      kind: "orbit";
      radiusTiles: number;
      degreesPerSecond: number;
      direction: "cw" | "ccw";
      approachSpeedTilesPerSecond: number;
      /** The orbit holds its spawn position until this age; absent means it moves at once. */
      startAfterSeconds?: number;
      /** The bearing the orbit starts from; a per-instance placement phase replaces it. */
      initialPhaseDegrees?: number;
      /**
       * While the enemy is off the ring it walks at the approach speed toward the ring point at the bearing the orbit
       * would have reached by now, which turns at the authored rate from `initialPhaseDegrees`: it chases a point that
       * already circles, as the Moonlight Village script's dancers do, from wherever it starts.
       */
      chasesCirclingPoint?: boolean;
    }>
  | Readonly<{
      kind: "wander";
      speedTilesPerSecond: number;
      retargetSeconds: number;
      radiusTiles: number;
    }>
  | Readonly<{ kind: "square-orbit"; speedTilesPerSecond: number }>
  | Readonly<{
      kind: "square-loop";
      speedFromInitialOwnerDistancePerSecond: number;
      startAfterSeconds: number;
      firstTurnAfterSeconds: number;
      turnIntervalSeconds: number;
    }>
  | Readonly<{
      kind: "chase-return-cycle";
      leadInSeconds: number;
      chaseSeconds: number;
      returnSeconds: number;
      stopSeconds: number;
      chaseSpeedTilesPerSecond: number;
      chaseWithinTiles: number;
    }>
  | Readonly<{
      kind: "drift-rest-orbit-cycle";
      driftSpeedTilesPerSecond: number;
      driftSeconds: number;
      restSeconds: number;
      orbitSeconds: number;
      orbitDegreesPerSecond: number;
      direction: "cw" | "ccw";
      orbitRadiusTiles: number;
      /** Waits this long at its spawn position before the drift; absent means it drifts at once. */
      holdSeconds?: number;
    }>
  | Readonly<{
      kind: "waypoint-loop";
      speedTilesPerSecond: number;
      /** Corners of a closed path, relative to the spawn position, which is its first and last corner. */
      offsetsTiles: readonly Vector2[];
    }>;

export type Progression = Readonly<{ kind: "none" }>;

export type HealthSpec = Readonly<{
  maxHealthHp: number;
  progression: Progression;
  respawnOnDeath?: boolean;
}>;

export type AttackCadence = AuthoredAttackCadence;

/** DC-V47-11: a decision clock with one delayed, seeded emission. */
export type ProbabilisticCadence = AuthoredProbabilisticCadence;

/** Plan V23 Q06-Q10: offsets in seconds from the segment's entry. */
export type AttackMarks = AuthoredAttackMarks;

type AttackSpecBase = Readonly<{
  id: string;
  /**
   * The attack's projectile. When `projectileChoiceIds` is authored this is
   * its first entry, so consumers that predate choices keep working.
   */
  projectileId: string;
  /** DC-V47-16: independent choices, drawn at emission; replaces the singular form. */
  projectileChoiceIds?: readonly string[];
  /** Overrides each chosen projectile's catalog speed for this attack. */
  speedChoicesTilesPerSecond?: readonly number[];
  tuningSource: string;
  pattern: AttackPattern;
  /**
   * N28-N30: a bomb thrown at the player's position at fire time. Only a
   * single-shot, player-aimed spread firing a bomb may carry it.
   */
  target?: "player";
  /** Evaluated once at spawn: enabled only when the initial owner distance is strictly greater. */
  minimumOwnerDistanceTiles?: number;
  /** DC-V51-3: each volley fires from the next arena-relative origin, with seeded discrete jitter. */
  volleyOrigins?: AuthoredVolleyOrigins;
  /** Gap E2: a shot leaves only while the player is this near its heading; a shot held back ends its burst. */
  playerWithinDegrees?: number;
}>;

/** An attack timed by its cadence (Q11). */
export type CadencedAttackSpec = AttackSpecBase &
  Readonly<{ cadence: AttackCadence; marks?: undefined }>;

/** An attack timed by its marked volleys (Q10). */
export type MarkedAttackSpec = AttackSpecBase &
  Readonly<{ marks: AttackMarks; cadence?: undefined }>;

/** An attack timed by a probabilistic cadence (DC-V47-11). */
export type ProbabilisticAttackSpec = AttackSpecBase &
  Readonly<{ cadence: ProbabilisticCadence; marks?: undefined }>;

export type AttackSpec = CadencedAttackSpec | MarkedAttackSpec | ProbabilisticAttackSpec;

export type { TelegraphColorName };

/**
 * One phase of an enemy's lifecycle (step 22.3): its own movement, attacks and
 * optional progression override, entered on an HP threshold or on the
 * previous phase's authored duration (K09). The telegraph is implemented by
 * anchoring the rebuilt attack clocks' epoch past `telegraphSeconds`, not by a
 * separate firing gate - see `simulation/phases.ts`.
 */
/**
 * One sub-phase of a cycling attack rotation inside a phase (step 22.4),
 * entered and advanced through the same mechanism as a phase: duration-based
 * entry, its own invulnerability window and telegraph, and a rebuilt attack
 * clock set. `movement` is `null` when the sub-phase leaves the phase's own
 * movement in effect for its duration.
 */
export type SubPhaseSpec = Readonly<{
  id: string;
  durationSeconds: number;
  telegraphSeconds: number;
  invulnerableOnEnterSeconds: number;
  movement: MovementSpec | null;
  attacks: readonly AttackSpec[];
  spawns: readonly PhaseSpawnSpec[] | null;
}>;

export type SpawnPlacement = AuthoredSpawnPlacement;

/** Resolved once on entering the phase or sub-phase that authors it (step 22.4). */
export type PhaseSpawnSpec = Readonly<{
  archetypeId: string;
  count: number;
  despawnOnExit: boolean;
  /** Phase-level spawns only: the minion also stays when the owner changes sub-phase and leaves with the phase. */
  staysThroughSubPhases?: boolean;
  startPhaseIndex: number;
  placement: SpawnPlacement;
}>;

export type PhaseSpec = Readonly<{
  id: string;
  enterAtHpFraction: number;
  exitAfterSeconds: number | null;
  /**
   * DC-V59-26: the phase ends when the survive clock has advanced this many seconds since the
   * phase was entered. A lit zone speeds that clock, so this is not elapsed time. Never set
   * together with `exitAfterSeconds`.
   */
  exitAfterClockSeconds?: number;
  /** DC-V61-6 to DC-V61-8: while the sword touches the primary enemy in this phase, the survive clock runs this many times faster (an integer of at least 2). */
  strikeClockMultiplier?: number;
  /** DC-V61-11: conditions the player has while the primary enemy is in this phase. */
  playerConditions?: readonly ConditionKey[];
  /**
   * DC-V60-2: the phase also ends on the step the last enemy of its own `spawns` is destroyed, ignoring
   * the minimum dwell time. Needs `exitAfterSeconds` as its fallback, health on every spawned archetype,
   * and a following phase.
   */
  exitWhenSpawnsDestroyed?: true;
  /** Gap E19: the enemy rests this long between the end of this phase and the start of the next. Not a phase of its own. */
  restSeconds?: number;
  telegraphSeconds: number;
  invulnerableOnEnterSeconds: number;
  telegraphColor: TelegraphColorName;
  movement: MovementSpec;
  progression: Progression | null;
  attacks: readonly AttackSpec[];
  subPhases: readonly SubPhaseSpec[] | null;
  spawns: readonly PhaseSpawnSpec[] | null;
  /** Replaces the archetype's contact damage while this phase is active. */
  contactDamageHp?: number;
  /** Replaces the archetype's contact cooldown while this phase is active. */
  contactCooldownSeconds?: number;
}>;

/** Plan V51 DC-V51-5: a repeating wave of hazards laid out at arena-relative positions. */
export type SpawnWaveSpec = Readonly<{
  archetypeId: string;
  /** Measured from the spawner's `spawnedAtSeconds`. */
  firstSpawnSeconds: number;
  everySeconds: number;
  /** One pattern is drawn per wave; each lists arena-relative positions in tiles. */
  patterns: readonly (readonly Vector2[])[];
  /** Live wave minions of `archetypeId` this spawner may own. */
  maxConcurrent: number;
  /** How a wave picks its pattern: `random` (default) draws seeded; `cycle` takes pattern k % patterns.length without consuming the seed. */
  patternSelection?: "random" | "cycle";
}>;

export type EnemyArchetype = Readonly<{
  id: string;
  spawnTiles: Vector2;
  verticesTiles: readonly Vector2[];
  /** Gap E3: tiles from the position down (negative: up) to the middle of the hit area; see `bodyCenterOf`. */
  bodyOffsetYTiles?: number;
  /** Gap E15: the enemy is not held by the arena walls (the player always is); only `true` is authored. */
  ignoresWalls?: true;
  /** Ordered, strictly descending by `enterAtHpFraction`; the first is always 1 (K09). */
  phases: readonly PhaseSpec[];
  /** Absent entirely for an enemy with no sourced hit-point total, e.g. the Crystal Worm. */
  health?: HealthSpec;
  contactDamageHp: number;
  contactConditions: readonly ConditionApplication[];
  contactArmorPiercing: boolean;
  contactCooldownSeconds: number;
  blocksPlayer: boolean;
  /** N17: the starting movement heading in degrees; absent means 0. */
  initialHeadingDegrees?: number;
  spawnWaves?: readonly SpawnWaveSpec[];
  /** Removes the enemy once its spawn age reaches this many seconds. */
  despawnAfterSeconds?: number;
  /** Presentation only; absent draws the body as an enemy. */
  drawAs?: "ground-hazard" | "hidden";
}>;

export type SpawnRule = Readonly<{
  archetypeId: string;
  firstSpawnSeconds: number;
  /** `null` means the opening spawn is never repeated (K10: a single boss). */
  everySeconds: number | null;
  maxConcurrent: number;
  /** Seeds minion fan-out across spawn waves; see `GOLDEN_ANGLE_DEGREES`. */
  goldenAngleRadians: number;
  /** Where the encounter's own opening enemy first appears (step 40.1). */
  placement:
    | Readonly<{ rule: "farthest-from-player"; ringRadiusTiles: number }>
    | Readonly<{ rule: "arena-center" }>
    | Readonly<{ rule: "arena-offset"; offsetTiles: Vector2 }>;
}>;

export type SurviveZone = Readonly<{
  archetype: string;
  radiusTiles: number;
  chargeSeconds: number;
  maxChargeSeconds: number;
  /** A finite number above 1 (the lantern's 5/3 is authored as 1.6666666666666667). */
  clockMultiplier: number;
  /** Gap E17: a wider ring, `radiusTiles` above the zone's, where the clock runs `clockMultiplier` (above 1, below the zone's) without charging, and healing and the cure of Bleeding work. */
  outer?: Readonly<{ radiusTiles: number; clockMultiplier: number }>;
  /** Plan V61 DC-V61-9/10: HP per second a lit zone heals, even while Sick. Positive. */
  healHpPerSecond?: number;
  /** The lantern's Healing is not given to a Sick player (the recreation's CanBeHealed). Only `true`, and only with `healHpPerSecond`. */
  sickBlocksHealing?: true;
  /** Plan V61 DC-V61-9: a lit zone ends Bleeding on every step. Only `true` is authored. */
  curesBleeding?: true;
}>;

export type EncounterConfig = Readonly<{
  rulesVersion: string;
  /** Plan V54: clears the attempt once elapsed time reaches it. Absent in Training. */
  surviveSeconds?: number;
  /** Plan V59 DC-V59-15: while the player stays near a live enemy of `archetype`, the survive clock runs `clockMultiplier` times faster. */
  surviveZone?: SurviveZone;
  /** Conditions every player attempt starts with and keeps until death. */
  permanentConditions?: readonly ConditionKey[];
  spawns: SpawnRule;
  maxConcurrentMinions: number;
  simulation: Readonly<{
    fixedStepSeconds: number;
    maxStepsPerUpdate: number;
  }>;
  arena: Arena;
  player: Readonly<{
    spawnTiles: Vector2;
    verticesTiles: readonly Vector2[];
    weapon: AuthoredWeapon;
  }>;
  primaryArchetypeId: string;
  archetypes: Readonly<Record<string, EnemyArchetype>>;
  projectiles: Readonly<Record<string, ProjectileSpec>>;
  camera: Readonly<{
    cssPixelsPerTile: number;
    defaultZoom: number;
    minZoom: number;
    maxZoom: number;
    zoomStep: number;
  }>;
  session: Readonly<{
    startCountdownSeconds: number;
    retryCountdownSeconds: number;
    historyLimit: number;
  }>;
  presentation: Readonly<{ lobTelegraphSeconds: number }>;
}>;
