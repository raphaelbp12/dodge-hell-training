import type { AttackMarks } from "./config/encounter";

export type ConditionKey =
  | "paralyzed"
  | "slowed"
  | "confused"
  | "armorBroken"
  | "exposed"
  | "cursed"
  | "sick"
  | "dazed"
  | "silenced"
  | "quiet"
  | "weak"
  | "unstable"
  | "petStasis"
  | "drought"
  | "bleeding";

export type Vector2 = Readonly<{ x: number; y: number }>;

/** Plan V38 D-38-3: HP an enemy lost (clamped to its remaining health, D-38-4). */
type EnemyDamagedEvent = Readonly<{
  kind: "enemy-damaged";
  enemyId: number;
  archetypeId: string;
  amountHp: number;
  source: "weapon" | "other";
  positionTiles: Vector2;
  killed: boolean;
  elapsedSeconds: number;
}>;

/** Plan V38 D-38-6: HP an enemy gained from a phase-entry reset; `amountHp` is positive. */
type EnemyHealedEvent = Readonly<{
  kind: "enemy-healed";
  enemyId: number;
  archetypeId: string;
  amountHp: number;
  positionTiles: Vector2;
  elapsedSeconds: number;
}>;

/** Plan V38 D-38-1: a per-update output, never part of `SimulationState`. */
export type SimulationEvent = EnemyDamagedEvent | EnemyHealedEvent;

export type DrillSelection = Readonly<{
  /** Sorted, unique, authored top-level phase indices. Nonempty when present. */
  phaseIndices: readonly number[];
  loop: boolean;
}>;

/**
 * An authored arena's outer boundary (W03/W05). The octagon's eight
 * half-planes are derived once from `flatHalfWidthTiles`/`cornerSumTiles` by
 * `octagonHalfPlanes` (simulation/geometry.ts), not stored here.
 */
export type ArenaShape =
  | Readonly<{ kind: "circle"; centerTiles: Vector2; radiusTiles: number }>
  | Readonly<{
      kind: "octagon";
      centerTiles: Vector2;
      /** Distance from centre to each of the four axis-aligned flat sides. */
      flatHalfWidthTiles: number;
      /** The 45-degree corner faces, as |x| + |y| measured from centre (W03). */
      cornerSumTiles: number;
    }>
  | Readonly<{ kind: "square"; centerTiles: Vector2; halfWidthTiles: number }>
  | Readonly<{
      kind: "rectangle";
      centerTiles: Vector2;
      halfWidthTiles: number;
      halfHeightTiles: number;
    }>;

const squareOctagons = new WeakMap<
  Extract<ArenaShape, { kind: "square" }>,
  Extract<ArenaShape, { kind: "octagon" }>
>();

/** A square is the octagon with uncut corners. shortcut: the corner sum sits 8 epsilon under the exclusive limit of twice the flat half-width (a cut far below geometry tolerance); cached per shape so geometry's per-shape caches hold. */
export function squareAsOctagon(
  square: Extract<ArenaShape, { kind: "square" }>,
): Extract<ArenaShape, { kind: "octagon" }> {
  let octagon = squareOctagons.get(square);
  if (!octagon) {
    octagon = Object.freeze({
      kind: "octagon" as const,
      centerTiles: square.centerTiles,
      flatHalfWidthTiles: square.halfWidthTiles,
      cornerSumTiles: 2 * square.halfWidthTiles * (1 - 8 * Number.EPSILON),
    });
    squareOctagons.set(square, octagon);
  }
  return octagon;
}

/** The four corners of a square arena in drawing order (top-left, top-right, bottom-right, bottom-left), in tiles. The drawn outline of a plain square, with no stepped rows. */
export function squareCornersTiles(
  square: Extract<ArenaShape, { kind: "square" }>,
): readonly Vector2[] {
  const { x, y } = square.centerTiles;
  const half = square.halfWidthTiles;
  return [
    { x: x - half, y: y - half },
    { x: x + half, y: y - half },
    { x: x + half, y: y + half },
    { x: x - half, y: y + half },
  ];
}

/** Everything an arena does not list is safe floor (W06). */
export type TerrainRegion =
  | Readonly<{ shape: "diamond"; halfDiagonalTiles: number }>
  | Readonly<{ shape: "annulus"; innerRadiusTiles: number; outerRadiusTiles: number }>;

export type HazardBand = Readonly<{ kind: "honey"; region: TerrainRegion }>;

export type Arena = Readonly<{ shape: ArenaShape; hazards: readonly HazardBand[] }>;

/** The shape union's circle member, so the Crystal Worm path is unchanged. */
export type CircularArena = Extract<ArenaShape, { kind: "circle" }>;

export type PrimaryStats = Readonly<{
  healthHp: number;
  defense: number;
  speed: number;
  vitality: number;
}>;

export type DerivedPlayerStats = Readonly<{
  speedTilesPerSecond: number;
  regenerationHpPerSecond: number;
  inCombatRegenerationHpPerSecond: number;
  combatDurationSeconds: number;
  combatTriggerHp: number;
}>;

export type SimulationInput = Readonly<{
  north: boolean;
  south: boolean;
  east: boolean;
  west: boolean;
  /**
   * Optional movement direction (y down). When present it drives player
   * movement instead of the four booleans. Only the direction counts: any
   * non-zero vector is normalised to unit length and its magnitude is
   * ignored, so speed never exceeds the boolean speed. Components must be
   * finite; a non-finite component is treated as the zero vector. Absent,
   * behaviour is exactly the boolean path.
   */
  moveVector?: Vector2;
  /**
   * Weapon aim in world space, radians (plan V31 D-31-11). A finite number
   * turns the weapon hit zone on for this step; `null` or absent leaves it
   * off, so every existing caller deals no damage.
   */
  aimRadians?: number | null;
}>;

/** Per-application Bleeding state; the duration is `conditionSeconds.bleeding` alone. */
type BleedingState = {
  /** Fixed effect updates processed since this application began. */
  updatesProcessed: number;
  /** Normalized raw damage of one tick, before defence and rounding. */
  tickDamageHp: number;
};

export type PlayerState = {
  positionTiles: Vector2;
  healthHp: number;
  combatRemainingSeconds: number;
  /** Remaining seconds per condition; 0 means not applied. */
  conditionSeconds: Record<ConditionKey, number>;
  /**
   * Conditions that last until death, taken from the encounter. Explicit state
   * beside the timed seconds, never a huge duration: ticking cannot touch it.
   */
  permanentConditions: readonly ConditionKey[];
  /** Bleeding's tick phase and damage; its remaining time stays in `conditionSeconds.bleeding`. */
  bleeding: BleedingState | null;
  /** Seconds of unbroken honey contact; drives the W09 ramp, reset to 0 on leaving. */
  honeyContactSeconds: number;
  /** Simulation time the next honey tick is due; 0 means "due immediately" (W11). */
  nextHoneyDamageAtSeconds: number;
};

/**
 * Clock state for one attack of one enemy. These were global `SimulationState`
 * fields while there was only ever one enemy with one attack; they have
 * always been per-enemy, and are now per-attack within that enemy, state.
 */
export type AttackClockState = {
  attackId: string;
  epochSeconds: number;
  volleysAtEpoch: number;
  /** Only on a cadence with a cooldown list or ramp: when its next shot is due. */
  nextShotSeconds?: number;
  initialDelaySeconds: number;
  /** Only on a probabilistic attack: its single pending emission, due exactly then. */
  pendingEmissionSeconds?: number;
  /** Probabilistic decisions taken so far; decision n is due at epoch + initial delay + n * interval. */
  decisionsMade?: number;
  /** Resolved once at spawn from the attack's owner-distance gate; a disabled clock never fires. */
  disabled?: true;
  rotationEpochSeconds: number;
  rotationPhaseAtEpoch: number;
  ringPhaseRadians: number;
  volleysFired: number;
  /** Cached random volley-origin indices for the burst group that most recently drew them. */
  volleyOriginGroupIndex?: number;
  volleyOriginIndices?: readonly number[];
  /**
   * Plan V23 Q03: only on a marked attack. Its volleys count from the
   * segment's entry, and every volley up to `throughOffsetSeconds` has fired.
   */
  marks?: {
    entrySeconds: number;
    throughOffsetSeconds: number;
    /** The attack's marks with the segment's effective period resolved at entry (plan V30 D-30-6). */
    resolved: AttackMarks;
  };
};

export type EnemyState = {
  /** Instance identity, distinct from the archetype it was built from. */
  id: number;
  archetypeId: string;
  positionTiles: Vector2;
  /**
   * The direction of the enemy's last movement, in radians clockwise on screen
   * from +x (N17). Held while it does not move; only movement updates it.
   */
  headingRadians: number;
  spawnedAtSeconds: number;
  /** The exact resolved spawn position (offset minions included): where `chase-return-cycle` returns to. */
  spawnHomeTiles: Vector2;
  /** One per authored attack of the archetype, in authored order. */
  attackClocks: AttackClockState[];
  /** Per-enemy contact cooldown clock (K17): contact repeats, unlike a shard's once-only hit. */
  nextContactEligibleSeconds: number;
  /** Closed-form orbit angle; unused and left at 0 by every other movement kind. */
  movementPhaseRadians: number;
  /** Only meaningful for the wander kind. */
  wanderTargetTiles: Vector2 | null;
  /** Only meaningful for the wander kind. */
  wanderRetargetAtSeconds: number;
  /** Drawn once in a `drift-rest-orbit-cycle` enemy's life, since its path counts from its spawn: the bearing of its opening drift. */
  movementDriftBearingRadians?: number;
  /** `null` for an archetype with no `health` block, e.g. the Crystal Worm. */
  healthHp: number | null;
  maxHealthHp: number | null;
  /** K08: while `elapsedSeconds` is below this, progression drain is suppressed. */
  invulnerableUntilSeconds: number;
  /** Index into the archetype's `phases`, monotonic outside drill mode (K09). */
  phaseIndex: number;
  phaseEnteredAtSeconds: number;
  /** DC-V59-26: the survive clock's tick count when the phase was entered. */
  phaseEnteredAtClockTicks: number;
  /** Index into the active phase's `subPhases`; 0 and unused for a phase with none. */
  subPhaseIndex: number;
  subPhaseEnteredAtSeconds: number;
  /** Non-null for a minion created by a phase/sub-phase's `spawns` entry. */
  spawnedByEnemyId: number | null;
  /** Removed when `spawnedByEnemyId`'s owner leaves the phase or sub-phase that spawned it. */
  despawnOnExit: boolean;
  /** Resolved once at spawn for a `square-loop` enemy: initial owner distance times the authored factor. */
  squareLoopSpeedTilesPerSecond?: number;
  /** The spawn-time distance to the owner, kept so a later phase entry can re-resolve owner-derived values. */
  ownerDistanceAtSpawnTiles?: number;
  /** The instance's own initial cadence delay, kept so a later phase entry keeps it. */
  instanceInitialAttackDelaySeconds?: number;
  /** The instance's own orbit initial phase in degrees, kept so a later phase entry keeps it. */
  instanceOrbitPhaseDegrees?: number;
  /** Waves already fired per `spawnWaves` entry of the archetype; absent until its first wave. */
  spawnWavesFired?: number[];
  /** Chosen index into the active phase's `variants`; absent on phases without variants and sub-phases. */
  variantIndex?: number;
  /** Live created minions per archetype spawned by this owner in the current phase; reset on phase entry. */
  phaseSpawnSpawned?: Record<string, number>;
  /** Fired count per phase-level spawn spec of the active phase; reset on phase entry. */
  phaseSpawnFired?: number[];
  /** Armed once the object form of `exitWhenSpawnsDestroyed` reaches its lost count. */
  spawnsDestroyedExitAtSeconds?: number;
  /** Next due time of the active phase's `healPerLivingMinion`; reset on phase entry. */
  phaseHealNextSeconds?: number;
  /** Next threshold index into the archetype's `selfHeal.atHpFractions`. */
  selfHealIndex?: number;
  /** Marked by a `retireOnEnter` phase and removed at the end of phase transitions. */
  retired?: true;
};

export type AcceptedHit = Readonly<{
  shardId: number;
  damageHp: number;
  positionTiles: Vector2;
}>;

export type ShardState = {
  id: number;
  /** Catalog projectile that fired it; resolves its body for drawing and broadphase. */
  projectileId: string;
  orientationRadians: number;
  positionTiles: Vector2;
  /** Only meaningful for the boomerang and linear kinds; turning and wavy derive position from the spawn pose instead. */
  velocityTilesPerSecond: Vector2;
  ageSeconds: number;
  /** Captured at fire time, with reversal age and lifetime (G09). */
  damageHp: number;
  reversalAgeSeconds: number;
  lifetimeSeconds: number;
  hasReversed: boolean;
  hasHitPlayer: boolean;
  /** Only meaningful for the turning and wavy kinds. */
  spawnPositionTiles: Vector2;
  spawnOrientationRadians: number;
};

/**
 * A bomb in flight (N22). Separate from `ShardState` so a bomb's lifecycle -
 * a destination, a detonation and no in-flight collision - never branches the
 * bullet path. It shares the shard id sequence (N23).
 */
export type BombState = {
  id: number;
  projectileId: string;
  orientationRadians: number;
  positionTiles: Vector2;
  velocityTilesPerSecond: Vector2;
  ageSeconds: number;
  /** The projectile's `travelSeconds`, captured at fire time. */
  lifetimeSeconds: number;
  /** Captured at fire time (G09). */
  damageHp: number;
  hasHitPlayer: boolean;
  detonationTargetTiles: Vector2;
};

export type SessionPhase =
  "home" | "countdown" | "playing" | "paused" | "ended";
