import type { ArmPattern } from "../data";
import type {
  AttackCadence,
  AttackPattern,
  AttackSpec,
  BulletSpec,
  EncounterConfig,
  ProbabilisticCadence,
  ProjectileSpec,
  RingPattern,
} from "./types";
import type { Vector2 } from "../../models";
import { assertNonnegative } from "../stats";
import { firstArmCollisionDegrees, sectorWidthDegrees, totalCoverageDegrees } from "../sectors";
import { projectileOf } from "./lookup";
import { shortestCooldownSeconds, shotsPerVolley } from "./bounds";
import { MAXIMUM_POINT_HIT_TILES, POINT_HIT_FIELDS, pathLegsProblem } from "../validate/projectile";
import { playerGateProblem } from "../validate/attack";
import { transformBodyVertices, validateConvexParts } from "../../simulation/geometry";

export function assertPositive(value: number, name: string): void {
  assertNonnegative(value, name);
  if (value === 0) throw new RangeError(`${name} must be positive`);
}

export function assertPositiveSafeInteger(value: number, name: string): void {
  assertPositive(value, name);
  if (!Number.isSafeInteger(value))
    throw new RangeError(`${name} must be a safe integer`);
}

export function validatePoint(point: Vector2): void {
  if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) {
    throw new RangeError("Tile coordinates must be finite");
  }
}

function validateProjectileSpec(projectile: ProjectileSpec, stepSeconds: number): void {
  assertNonnegative(projectile.damageHp, "shardDamageHp");
  transformBodyVertices(projectile.verticesTiles, { x: 0, y: 0 });
  validateConvexParts(projectile.collisionPartsTiles);
  if (projectile.type === "bomb") {
    assertNonnegative(projectile.rangeTiles, "rangeTiles");
    assertPositive(projectile.travelSeconds, "travelSeconds");
    assertPositive(projectile.detonationRadiusTiles, "detonationRadiusTiles");
  } else {
    validateBulletMotion(projectile, stepSeconds);
  }
  if (projectile.expiration !== "lifetime-only")
    throw new RangeError("Shards must expire by lifetime only");
  if (projectile.hitPolicy !== "once-per-shard")
    throw new RangeError("Shards must hit the player at most once");
}

function validateBulletMotion(projectile: BulletSpec, stepSeconds: number): void {
  const { motion } = projectile;
  assertNonnegative(projectile.speedTilesPerSecond, "shardSpeedTilesPerSecond");
  for (const field of POINT_HIT_FIELDS) {
    const tiles = projectile[field];
    if (tiles === undefined) continue;
    assertPositive(tiles, field);
    if (tiles > MAXIMUM_POINT_HIT_TILES) throw new RangeError(`${field} must be at most ${MAXIMUM_POINT_HIT_TILES}`);
    if (motion.kind === "staged") throw new RangeError(`A staged shard must not set ${field}`);
  }
  if (projectile.hitSquareHalfTiles !== undefined && projectile.hitCircleRadiusTiles !== undefined)
    throw new RangeError("A shard must not set both hitSquareHalfTiles and hitCircleRadiusTiles");
  if (motion.kind === "staged") {
    assertPositive(motion.firstStageSeconds, "firstStageSeconds");
    return;
  }
  if (motion.kind === "path") {
    const problem = pathLegsProblem(motion.legs, projectile.speedTilesPerSecond, stepSeconds);
    if (problem) throw new RangeError(`A path shard's ${problem.field} ${problem.reason}`);
    return;
  }
  if (motion.kind === "boomerang") {
    assertPositive(motion.reversalAgeSeconds, "reversalAgeSeconds");
    assertPositive(motion.lifetimeSeconds, "lifetimeSeconds");
    if (motion.reversalAgeSeconds >= motion.lifetimeSeconds)
      throw new RangeError(
        "Shard reversal must be strictly within its lifetime",
      );
  } else {
    assertPositive(motion.rangeTiles, "rangeTiles");
    if (motion.kind === "accelerating") {
      assertNonnegative(motion.delaySeconds, "delaySeconds");
      assertPositive(
        motion.accelerationTilesPerSecondSquared,
        "accelerationTilesPerSecondSquared",
      );
      assertPositive(motion.finalSpeedTilesPerSecond, "finalSpeedTilesPerSecond");
      if (motion.finalSpeedTilesPerSecond === projectile.speedTilesPerSecond)
        throw new RangeError("An accelerating shard's final speed must differ from its initial speed");
    } else if (motion.kind === "step") {
      assertPositive(motion.stepAfterSeconds, "stepAfterSeconds");
      assertPositive(motion.speedAfterTilesPerSecond, "speedAfterTilesPerSecond");
    }
  }
}

/** Runtime check of a (possibly hand-built) arm pattern, recursively. */
function validateArmPatternSpec(armPattern: ArmPattern): void {
  switch (armPattern.kind) {
    case "single":
      return;
    case "spread":
      assertPositive(armPattern.shots, "armPattern shots");
      assertNonnegative(armPattern.arcDegrees, "armPattern arcDegrees");
      if (armPattern.arcDegrees >= 360)
        throw new RangeError("An arm spread's arcDegrees must be below 360 degrees");
      return;
    case "scatter":
      assertPositive(armPattern.shots, "armPattern shots");
      assertPositive(armPattern.coneDegrees, "armPattern coneDegrees");
      if (armPattern.coneDegrees > 360)
        throw new RangeError("An arm scatter's coneDegrees must be at most 360 degrees");
      return;
    case "ring":
      assertPositive(armPattern.arms, "armPattern arms");
      if (
        armPattern.phaseOffsetDegrees !== undefined &&
        !Number.isFinite(armPattern.phaseOffsetDegrees)
      )
        throw new RangeError("phaseOffsetDegrees must be finite");
      if (armPattern.armPattern) validateArmPatternSpec(armPattern.armPattern);
      return;
    default:
      throw new RangeError(
        `Unknown arm pattern kind: ${(armPattern as { kind: string }).kind}`,
      );
  }
}

/** Validates the optional ring extensions on a runtime config. */
function validateRingPatternOptions(pattern: RingPattern): void {
  if (pattern.armPattern) validateArmPatternSpec(pattern.armPattern);
  if (
    pattern.perBurstAdvanceDegrees !== undefined &&
    !Number.isFinite(pattern.perBurstAdvanceDegrees)
  )
    throw new RangeError("perBurstAdvanceDegrees must be finite");
  if (
    pattern.perVolleyAdvanceDegrees !== undefined &&
    !Number.isFinite(pattern.perVolleyAdvanceDegrees)
  )
    throw new RangeError("perVolleyAdvanceDegrees must be finite");
  if (
    pattern.shotHeadingOffsetDegrees !== undefined &&
    !Number.isFinite(pattern.shotHeadingOffsetDegrees)
  )
    throw new RangeError("shotHeadingOffsetDegrees must be finite");

  if (pattern.gapSectorsDegrees !== undefined) {
    if (!Array.isArray(pattern.gapSectorsDegrees))
      throw new RangeError("gapSectorsDegrees must be an array of pairs");
    for (const sector of pattern.gapSectorsDegrees as readonly unknown[]) {
      if (!Array.isArray(sector) || sector.length !== 2)
        throw new RangeError(
          "Each gap sector must be a two-element [fromDegrees, toDegrees] pair",
        );
      const [fromDegrees, toDegrees] = sector as readonly unknown[];
      if (
        typeof fromDegrees !== "number" ||
        !Number.isFinite(fromDegrees) ||
        typeof toDegrees !== "number" ||
        !Number.isFinite(toDegrees)
      )
        throw new RangeError("Gap sector bounds must be finite numbers");
      if (sectorWidthDegrees(fromDegrees, toDegrees) >= 360)
        throw new RangeError("A gap sector must be narrower than 360 degrees");
    }
    if (totalCoverageDegrees(pattern.gapSectorsDegrees) >= 360)
      throw new RangeError(
        "Total gap coverage must leave at least some of the circle un-gapped",
      );
  }

  const rate = pattern.armSpreadDegreesPerSecond;
  const maximum = pattern.maxArmSpreadDegrees;
  if (rate !== undefined && !Number.isFinite(rate))
    throw new RangeError("armSpreadDegreesPerSecond must be finite");
  if (maximum !== undefined) {
    if (!Number.isFinite(maximum))
      throw new RangeError("maxArmSpreadDegrees must be finite");
    if (maximum < 0)
      throw new RangeError("maxArmSpreadDegrees must be nonnegative");
    if (pattern.arms > 1 && maximum >= firstArmCollisionDegrees(pattern.arms))
      throw new RangeError(
        "maxArmSpreadDegrees must stay below the first spread that makes two arms share a bearing",
      );
  }
  if (rate !== undefined && rate !== 0 && maximum === undefined)
    throw new RangeError(
      "maxArmSpreadDegrees must be present when armSpreadDegreesPerSecond is nonzero",
    );
}

export function validateAttackSpec(
  config: EncounterConfig,
  attack: AttackSpec,
): void {
  const attackProjectile = projectileOf(config, attack.projectileId);
  validateProjectileSpec(attackProjectile, config.simulation.fixedStepSeconds);
  if (attackProjectile.type === "bullet" && attackProjectile.motion.kind === "staged") {
    const next = projectileOf(config, attackProjectile.motion.nextProjectileId);
    if (next.type !== "bullet")
      throw new RangeError("A staged shard's next projectile must be a bullet");
    if (next.motion.kind === "staged")
      throw new RangeError("A staged shard must not chain into another staged shard");
    validateProjectileSpec(next, config.simulation.fixedStepSeconds);
  }
  validateProjectileVariants(config, attack);
  const { pattern, cadence } = attack;
  if (attack.target !== undefined) {
    if (attack.target !== "player")
      throw new RangeError('An attack target must be "player"');
    if (attackProjectile.type !== "bomb")
      throw new RangeError("Only a bomb can have a target");
    if (
      pattern.kind !== "spread" ||
      pattern.shots !== 1 ||
      pattern.aim !== "player"
    )
      throw new RangeError(
        'A targeted bomb must be a single-shot spread with aim "player"',
      );
  }
  // Strictly positive: a zero here would make the attack degenerate (an
  // infinite fire rate or no shots).
  assertPositive(shotsPerVolley(pattern), "shotsPerVolley");
  if (!Number.isSafeInteger(shotsPerVolley(pattern)))
    throw new RangeError("Counts must be safe integers");
  if (cadence?.kind === "probabilistic") {
    validateProbabilisticCadence(cadence);
  } else if (cadence !== undefined) {
    const positiveValues = {
      shotsPerEmitter: cadence.shotsPerBurst,
      shotIntervalSeconds: cadence.shotIntervalSeconds,
    };
    for (const [name, value] of Object.entries(positiveValues))
      assertPositive(value, name);
    validateCooldowns(cadence);
    assertNonnegative(cadence.initialDelaySeconds, "initialCooldownSeconds");
    if (!Number.isSafeInteger(cadence.shotsPerBurst))
      throw new RangeError("Counts must be safe integers");
  } else if (attack.marks === undefined) {
    throw new RangeError("An attack must have exactly one of marks and cadence");
  }
  validatePatternShape(pattern);
  if (attack.playerWithinDegrees !== undefined) {
    assertPositive(attack.playerWithinDegrees, "playerWithinDegrees");
    const problem =
      playerGateProblem(attack) ??
      (shotsPerVolley(pattern) === 1 ? undefined : "needs a pattern of one shot: author one attack for each shooter");
    if (problem) throw new RangeError(`playerWithinDegrees ${problem}`);
  }
  if (attack.volleyOrigins !== undefined) {
    const { positionsTiles, jitterTiles, jitterSteps, selection, companion, randomSets, drawGroup } =
      attack.volleyOrigins;
    if (positionsTiles.length === 0)
      throw new RangeError("volleyOrigins must list at least one position");
    const { neverRepeats } = attack.volleyOrigins;
    if (neverRepeats !== undefined && neverRepeats !== true)
      throw new RangeError("volleyOrigins neverRepeats must be true when present");
    if (neverRepeats === true && drawGroup === undefined)
      throw new RangeError("volleyOrigins neverRepeats needs a drawGroup");
    for (const point of positionsTiles) validatePoint(point);
    assertNonnegative(jitterTiles, "jitterTiles");
    assertPositiveSafeInteger(jitterSteps, "jitterSteps");
    const { warningSeconds } = attack.volleyOrigins;
    if (warningSeconds !== undefined) {
      // DC-V59-29: the marked place and time must be the volley's own.
      assertPositive(warningSeconds, "warningSeconds");
      if (jitterTiles !== 0) throw new RangeError("warningSeconds needs jitterTiles 0");
      if (
        cadence === undefined ||
        cadence.kind === "probabilistic" ||
        cadence.cooldownChoicesSeconds !== undefined ||
        cadence.cooldownRamp !== undefined ||
        cadence.cooldownStepRamp !== undefined
      )
        throw new RangeError("warningSeconds needs a cadence with one fixed cooldown");
      if (selection === "random")
        throw new RangeError("warningSeconds needs origins taken in order");
    }
    if (selection !== undefined && selection !== "cycle" && selection !== "random")
      throw new RangeError('volleyOrigins selection must be "cycle" or "random"');
    if (companion !== undefined) {
      if (selection !== "random")
        throw new RangeError('volleyOrigins companion requires selection "random"');
      assertPositive(companion.chance, "volleyOrigins companion chance");
      if (companion.chance > 1)
        throw new RangeError("volleyOrigins companion chance must be at most 1");
      if (companion.stepChoices.length === 0)
        throw new RangeError("volleyOrigins companion stepChoices must not be empty");
      for (const step of companion.stepChoices) {
        if (!Number.isSafeInteger(step))
          throw new RangeError("volleyOrigins companion steps must be safe integers");
      }
    }
    if (randomSets !== undefined) {
      if (selection !== undefined || companion !== undefined || warningSeconds !== undefined)
        throw new RangeError("volleyOrigins randomSets replaces selection, companion and warningSeconds");
      if (randomSets.length === 0)
        throw new RangeError("volleyOrigins randomSets must not be empty");
      for (const { weight, indices } of randomSets) {
        assertPositive(weight, "volleyOrigins randomSets weight");
        if ((indices.length === 0 && drawGroup === undefined) || indices.some((index) => positionsTiles[index] === undefined))
          throw new RangeError("volleyOrigins randomSets indices must index positionsTiles");
      }
    }
  }
}

/** DC-V47-11: a chance strictly inside (0,1) and at most one pending emission. */
function validateProbabilisticCadence(cadence: ProbabilisticCadence): void {
  assertNonnegative(cadence.initialDelaySeconds, "initialDelaySeconds");
  assertPositive(cadence.attemptEverySeconds, "attemptEverySeconds");
  assertPositive(cadence.shotDelaySeconds, "shotDelaySeconds");
  if (!(cadence.successChance > 0 && cadence.successChance < 1))
    throw new RangeError("successChance must be strictly between 0 and 1");
  if (cadence.shotDelaySeconds >= cadence.attemptEverySeconds)
    throw new RangeError("shotDelaySeconds must be strictly less than attemptEverySeconds");
  for (const [name, value] of Object.entries(cadence))
    if (typeof value === "number" && !Number.isFinite(value))
      throw new RangeError(`${name} must be finite`);
}

/**
 * DC-V47-16: projectile choices and speed choices. A choice list starts with
 * `projectileId`; selected speeds override catalog speed, so they only make
 * sense for linear bullets, never bombs or boomerangs.
 */
function validateProjectileVariants(config: EncounterConfig, attack: AttackSpec): void {
  const choices = attack.projectileChoiceIds;
  const speeds = attack.speedChoicesTilesPerSecond;
  if (choices !== undefined) {
    if (choices.length === 0) throw new RangeError("projectileChoiceIds must not be empty");
    if (new Set(choices).size !== choices.length)
      throw new RangeError("projectileChoiceIds must not repeat a projectile id");
    if (choices[0] !== attack.projectileId)
      throw new RangeError("projectileId must be the first projectile choice");
    for (const id of choices) validateProjectileSpec(projectileOf(config, id), config.simulation.fixedStepSeconds);
  }
  if (speeds === undefined) return;
  if (speeds.length === 0) throw new RangeError("speedChoicesTilesPerSecond must not be empty");
  if (new Set(speeds).size !== speeds.length)
    throw new RangeError("speedChoicesTilesPerSecond must not repeat a speed");
  for (const speed of speeds) assertPositive(speed, "speedChoicesTilesPerSecond");
  for (const id of choices ?? [attack.projectileId]) {
    const projectile = projectileOf(config, id);
    if (projectile.type !== "bullet" || projectile.motion.kind !== "linear")
      throw new RangeError(`speedChoicesTilesPerSecond needs a linear bullet, not ${id}`);
  }
}

/** Exactly one cooldown form; a list of at least two; a ramp that cannot reach zero. */
function validateCooldowns(cadence: AttackCadence): void {
  const { cooldownAfterLastShotSeconds: fixed, cooldownChoicesSeconds: list, cooldownRamp: ramp } = cadence;
  if ((fixed === undefined) === (list === undefined))
    throw new RangeError("A cadence must have exactly one of cooldownAfterLastShotSeconds and cooldownChoicesSeconds");
  if (fixed !== undefined) assertPositive(fixed, "cooldownAfterLastShotSeconds");
  if (list !== undefined) {
    if (list.length < 2) throw new RangeError("cooldownChoicesSeconds needs at least two entries");
    for (const entry of list) assertPositive(entry, "cooldownChoicesSeconds");
  }
  const stepRamp = cadence.cooldownStepRamp;
  if (ramp !== undefined && stepRamp !== undefined)
    throw new RangeError("cooldownRamp and cooldownStepRamp are mutually exclusive");
  if (ramp !== undefined) {
    assertNonnegative(ramp.startSeconds, "cooldownRamp.startSeconds");
    assertPositive(ramp.shortenSecondsPerSecond, "cooldownRamp.shortenSecondsPerSecond");
    assertPositive(ramp.maxShortenSeconds, "cooldownRamp.maxShortenSeconds");
    assertCooldownStaysPositive(cadence, "cooldownRamp");
  }
  if (stepRamp !== undefined) {
    assertNonnegative(stepRamp.startSeconds, "cooldownStepRamp.startSeconds");
    assertPositive(stepRamp.everySeconds, "cooldownStepRamp.everySeconds");
    assertPositive(stepRamp.shortenSeconds, "cooldownStepRamp.shortenSeconds");
    assertPositive(stepRamp.maxShortenSeconds, "cooldownStepRamp.maxShortenSeconds");
    assertCooldownStaysPositive(cadence, "cooldownStepRamp");
  }
}

function assertCooldownStaysPositive(cadence: AttackCadence, rampName: string): void {
  if (shortestCooldownSeconds(cadence) <= 0)
    throw new RangeError(`${rampName} could bring a cooldown to zero or below`);
}

/** Validates a ring, spread or scatter, or a one-of and each of its entries. */
function validatePatternShape(pattern: AttackPattern): void {
  if (pattern.kind === "one-of") {
    if (pattern.patterns.length < 2)
      throw new RangeError("A one-of needs at least two patterns");
    for (const entry of pattern.patterns) {
      if ((entry as { kind: string }).kind === "one-of")
        throw new RangeError("A one-of must not nest another one-of");
      validatePatternShape(entry);
    }
    return;
  }
  if (pattern.kind === "ring") {
    // Nonnegative: zero is a meaningful, supported value - an idle emitter.
    assertNonnegative(pattern.emitterRadiusTiles, "emitterRadiusTiles");
    // Signed: negative rotation is counter-clockwise, zero is no rotation.
    if (!Number.isFinite(pattern.clockwiseDegreesPerSecond))
      throw new RangeError("clockwiseDegreesPerSecond must be finite");
    if (!Number.isFinite(pattern.initialPhaseRadians))
      throw new RangeError("initialPhaseRadians must be finite");
    validateRingPatternOptions(pattern);
    if (pattern.aim === "player" && pattern.offsetDegrees !== undefined)
      throw new RangeError("A player-aimed ring must not author offsetDegrees");
    if ((pattern.aim === "front") !== (pattern.offsetDegrees !== undefined))
      throw new RangeError("A ring's aim front and offsetDegrees must be authored together");
    if (pattern.offsetDegrees !== undefined && !Number.isFinite(pattern.offsetDegrees))
      throw new RangeError("offsetDegrees must be finite");
  } else if (pattern.kind === "spread") {
    assertNonnegative(pattern.emitterRadiusTiles, "emitterRadiusTiles");
    assertNonnegative(pattern.arcDegrees, "arcDegrees");
    if (pattern.arcDegrees >= 360)
      throw new RangeError("A spread's arcDegrees must be below 360 degrees");
    assertAimFinite(pattern);
  } else {
    assertNonnegative(pattern.emitterRadiusTiles, "emitterRadiusTiles");
    const choices = pattern.offsetChoicesDegrees;
    if (choices !== undefined) {
      if (pattern.coneDegrees !== undefined)
        throw new RangeError("A scatter must not author both coneDegrees and offsetChoicesDegrees");
      if (choices.length === 0 || !choices.every(Number.isFinite))
        throw new RangeError("offsetChoicesDegrees must be a non-empty list of finite angles");
    } else {
      assertPositive(pattern.coneDegrees, "coneDegrees");
      if (pattern.coneDegrees > 360)
        throw new RangeError("A scatter's coneDegrees must be at most 360 degrees");
    }
    assertAimFinite(pattern);
  }
}

function assertAimFinite(pattern: {
  aim: string;
  fixedBearingDegrees?: number;
  offsetDegrees?: number;
}): void {
  if (pattern.aim === "fixed" && !Number.isFinite(pattern.fixedBearingDegrees))
    throw new RangeError("fixedBearingDegrees must be finite");
  if (pattern.aim === "front" && !Number.isFinite(pattern.offsetDegrees))
    throw new RangeError("offsetDegrees must be finite");
}
