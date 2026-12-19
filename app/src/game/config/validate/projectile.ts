import { validateBody } from "./body";
import type { AuthoredBody } from "./body";
import { CONDITION_KEYS } from "../../simulation/conditions";
import type { PathLeg } from "../encounter/types";
import type { ConditionApplication, ConditionKey } from "../../simulation/conditions";
import {
  boolean,
  finiteNumber,
  frozenList,
  nonnegativeNumber,
  optionalField,
  positiveNumber,
  record,
  reject,
  rejectAuthoredFields,
  text,
} from "./primitives";

export type AuthoredProjectileMotion =
  | Readonly<{
      kind: "boomerang";
      reversalAgeSeconds: number;
      lifetimeSeconds: number;
    }>
  | Readonly<{
      kind: "linear";
      rangeTiles: number;
      /** Clockwise spin of the body from world angle 0; without it the body keeps its heading. */
      spinDegreesPerSecond?: number;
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
      spinDegreesPerSecond?: number;
    }>
  | Readonly<{
      kind: "step";
      rangeTiles: number;
      stepAfterSeconds: number;
      speedAfterTilesPerSecond: number;
    }>
  | Readonly<{
      kind: "staged";
      firstStageSeconds: number;
      nextProjectileId: string;
    }>
  | Readonly<{
      kind: "path";
      /** Flown in order; the bullet expires when the last one ends. */
      legs: readonly PathLeg[];
    }>;

/**
 * The maximum a curved path (`turning` or `wavy`) may deviate from the
 * straight chord the collision test sweeps between a step's exact start and
 * end positions. Validated per projectile at load time rather than assumed,
 * because the collision test is a swept straight segment per fixed step and
 * a curved path is not actually straight within a step (G: step 19.4). Both
 * the source's most extreme authored turn rate (±70 deg/s at 8 tiles/s) and
 * its wavy amplitude/frequency (0.8 tiles, 1 Hz) deviate by under a fifth of
 * this bound, so no sub-stepping is needed at the fixed 60 Hz step.
 */
export const MAXIMUM_PATH_DEVIATION_TILES = 0.02;

/** Sagitta of the circular arc traced in one fixed step, in tiles. */
export function turningDeviationTiles(
  speedTilesPerSecond: number,
  turnRateDegreesPerSecond: number,
  stepSeconds: number,
): number {
  const chordLengthTiles = speedTilesPerSecond * stepSeconds;
  const headingChangeRadians =
    ((turnRateDegreesPerSecond * Math.PI) / 180) * stepSeconds;
  return Math.abs((chordLengthTiles * headingChangeRadians) / 8);
}

/** Maximum lateral deviation of the wave from its chord in one fixed step. */
export function wavyDeviationTiles(
  amplitudeTiles: number,
  frequencyHz: number,
  stepSeconds: number,
): number {
  const angularFrequency = 2 * Math.PI * frequencyHz;
  const lateralAccelerationTilesPerSecondSquared =
    amplitudeTiles * angularFrequency * angularFrequency;
  return 0.5 * lateralAccelerationTilesPerSecondSquared * stepSeconds * stepSeconds;
}

const WHOLE_STEP_TOLERANCE = 1e-6;

/**
 * The first rule a `path` bullet's legs break, as the field (relative to the
 * motion) and the reason, or undefined (DC-V61-2). Shared by the data validator
 * and the runtime check of a hand-built configuration.
 */
export function pathLegsProblem(
  legs: readonly PathLeg[],
  bulletSpeedTilesPerSecond: number,
  stepSeconds: number,
): { field: string; reason: string } | undefined {
  if (!Array.isArray(legs) || legs.length === 0)
    return { field: "legs", reason: "must be a non-empty array" };
  let speed = bulletSpeedTilesPerSecond;
  let moves = false;
  for (const [index, leg] of legs.entries()) {
    const at = (name: string) => `legs[${index}].${name}`;
    const steps = leg.seconds / stepSeconds;
    if (!Number.isFinite(leg.seconds) || leg.seconds <= 0)
      return { field: at("seconds"), reason: "must be positive" };
    if (Math.abs(steps - Math.round(steps)) > WHOLE_STEP_TOLERANCE)
      return { field: at("seconds"), reason: "must be a whole number of fixed steps" };
    for (const name of ["speedTilesPerSecond", "endSpeedTilesPerSecond"] as const) {
      const value = leg[name];
      if (value !== undefined && !(Number.isFinite(value) && value >= 0))
        return { field: at(name), reason: "must be nonnegative" };
    }
    for (const name of ["turnDegrees", "turnRateDegreesPerSecond"] as const) {
      const value = leg[name];
      if (value !== undefined && !Number.isFinite(value))
        return { field: at(name), reason: "must be finite" };
    }
    if (index === 0)
      for (const name of ["turnDegrees", "speedTilesPerSecond"] as const)
        if (leg[name] !== undefined)
          return { field: at(name), reason: "is not allowed on the first leg" };
    const startSpeed = leg.speedTilesPerSecond ?? speed;
    speed = leg.endSpeedTilesPerSecond ?? startSpeed;
    const fastest = Math.max(startSpeed, speed);
    moves = moves || fastest > 0;
    const deviationTiles = turningDeviationTiles(
      fastest,
      leg.turnRateDegreesPerSecond ?? 0,
      stepSeconds,
    );
    if (deviationTiles > MAXIMUM_PATH_DEVIATION_TILES)
      return {
        field: at("turnRateDegreesPerSecond"),
        reason: `would deviate ${deviationTiles} tiles from its chord per step, over the ${MAXIMUM_PATH_DEVIATION_TILES}-tile bound`,
      };
  }
  return moves ? undefined : { field: "legs", reason: "must include a leg that moves" };
}

function readPathLeg(value: unknown, path: string): PathLeg {
  const leg = record(value, path);
  return Object.freeze({
    seconds: positiveNumber(leg.seconds, `${path}.seconds`),
    ...optionalField(leg, "turnDegrees", path, finiteNumber),
    ...optionalField(leg, "turnRateDegreesPerSecond", path, finiteNumber),
    ...optionalField(leg, "speedTilesPerSecond", path, nonnegativeNumber),
    ...optionalField(leg, "endSpeedTilesPerSecond", path, nonnegativeNumber),
  });
}

export function validateConditions(
  value: unknown,
  path: string,
): readonly ConditionApplication[] {
  if (!Array.isArray(value)) reject(path, "must be an array");
  const seen = new Set<ConditionKey>();
  return Object.freeze(
    value.map((entry, index) => {
      const entryPath = `${path}[${index}]`;
      const condition = record(entry, entryPath);
      const keyText = text(condition.key, `${entryPath}.key`);
      if (!CONDITION_KEYS.includes(keyText as ConditionKey))
        reject(`${entryPath}.key`, "must be a defined condition");
      const key = keyText as ConditionKey;
      if (seen.has(key)) reject(`${entryPath}.key`, "must not be duplicated");
      seen.add(key);
      // Bleeding alone is authored with its tick damage; every other key rejects it.
      if (key !== "bleeding" && condition.tickDamageHp !== undefined)
        reject(`${entryPath}.tickDamageHp`, "is only allowed on bleeding");
      return Object.freeze({
        key,
        seconds: positiveNumber(condition.seconds, `${entryPath}.seconds`),
        ...(key === "bleeding"
          ? {
              tickDamageHp: positiveNumber(
                condition.tickDamageHp,
                `${entryPath}.tickDamageHp`,
              ),
            }
          : {}),
      });
    }),
  );
}

/**
 * An encounter's until-death conditions: defined, unduplicated keys. Bleeding
 * is excluded because it needs authored tick damage, which a bare key lacks.
 */
export function validatePermanentConditions(
  value: unknown,
  path: string,
): readonly ConditionKey[] {
  if (!Array.isArray(value)) reject(path, "must be an array");
  const seen = new Set<unknown>();
  for (const [index, key] of value.entries()) {
    if (!CONDITION_KEYS.includes(key as ConditionKey) || key === "bleeding")
      reject(`${path}[${index}]`, "must be a defined permanent condition");
    if (seen.has(key)) reject(`${path}[${index}]`, "must not be duplicated");
    seen.add(key);
  }
  return Object.freeze([...value] as ConditionKey[]);
}

type AuthoredProjectileCommon = Readonly<{
  id: string;
  source: string;
  damageHp: number;
  armorPiercing: boolean;
  conditions: readonly ConditionApplication[];
  body?: AuthoredBody;
  appearance?: string;
  expiration: string;
  hitPolicy: string;
}>;

/** An entry without `type` in `projectiles.json`; validation names it `bullet`. */
export type AuthoredBullet = AuthoredProjectileCommon &
  Readonly<{
    type: "bullet";
    speedTilesPerSecond: number;
    motion: AuthoredProjectileMotion;
    /** The shot is a point: it hits while its position is at most this far from the player's position on each arena axis. Replaces body and player outline. */
    hitSquareHalfTiles?: number;
    /** The same, for a round area: at most this far from the player's position in a straight line. */
    hitCircleRadiusTiles?: number;
  }>;

/**
 * N21: a bomb is defined by where and when it explodes. It has no speed (N25)
 * and no motion kind; its velocity is derived from range and travel time.
 */
export type AuthoredBomb = AuthoredProjectileCommon &
  Readonly<{
    type: "bomb";
    rangeTiles: number;
    travelSeconds: number;
    detonationRadiusTiles: number;
  }>;

export type AuthoredProjectile = AuthoredBullet | AuthoredBomb;

const rangeDerivedKinds = ["linear", "turning", "wavy", "accelerating", "step"] as const;

function validateProjectileMotion(
  value: unknown,
  path: string,
): AuthoredProjectileMotion {
  const motion = record(value, path);
  if (motion.kind === "path") {
    rejectAuthoredFields(
      motion,
      path,
      ["rangeTiles", "reversalAgeSeconds", "lifetimeSeconds"],
      "must not be authored on a path projectile",
    );
    return Object.freeze({
      kind: "path" as const,
      legs: frozenList(
        motion.legs,
        `${path}.legs`,
        "must be an array",
        "must not be empty",
        readPathLeg,
      ),
    });
  }
  if (motion.kind === "boomerang") {
    const reversalAgeSeconds = positiveNumber(
      motion.reversalAgeSeconds,
      `${path}.reversalAgeSeconds`,
    );
    const lifetimeSeconds = positiveNumber(
      motion.lifetimeSeconds,
      `${path}.lifetimeSeconds`,
    );
    if (reversalAgeSeconds >= lifetimeSeconds)
      reject(
        `${path}.reversalAgeSeconds`,
        "must be strictly inside the shard lifetime",
      );
    return Object.freeze({ kind: "boomerang", reversalAgeSeconds, lifetimeSeconds });
  }
  if (motion.kind === "staged") {
    rejectAuthoredFields(
      motion,
      path,
      ["rangeTiles", "reversalAgeSeconds", "lifetimeSeconds", "delaySeconds"],
      "must not be authored on a staged projectile",
    );
    return Object.freeze({
      kind: "staged" as const,
      firstStageSeconds: positiveNumber(
        motion.firstStageSeconds,
        `${path}.firstStageSeconds`,
      ),
      nextProjectileId: text(motion.nextProjectileId, `${path}.nextProjectileId`),
    });
  }
  if (rangeDerivedKinds.includes(motion.kind as never)) {
    const kindLabel = motion.kind as (typeof rangeDerivedKinds)[number];
    rejectAuthoredFields(
      motion,
      path,
      ["reversalAgeSeconds", "lifetimeSeconds"],
      `must not be authored on a ${kindLabel} projectile`,
    );
    const rangeTiles = positiveNumber(motion.rangeTiles, `${path}.rangeTiles`);
    if (kindLabel === "linear")
      return Object.freeze({
        kind: "linear",
        rangeTiles,
        ...optionalField(motion, "spinDegreesPerSecond", path, finiteNumber),
      });
    if (kindLabel === "turning") {
      const turnRateDegreesPerSecond = finiteNumber(
        motion.turnRateDegreesPerSecond,
        `${path}.turnRateDegreesPerSecond`,
      );
      if (turnRateDegreesPerSecond === 0)
        reject(`${path}.turnRateDegreesPerSecond`, "must be nonzero");
      return Object.freeze({ kind: "turning", rangeTiles, turnRateDegreesPerSecond });
    }
    if (kindLabel === "wavy") {
      const amplitudeTiles = positiveNumber(
        motion.amplitudeTiles,
        `${path}.amplitudeTiles`,
      );
      const frequencyHz = positiveNumber(motion.frequencyHz, `${path}.frequencyHz`);
      return Object.freeze({ kind: "wavy", rangeTiles, amplitudeTiles, frequencyHz });
    }
    if (motion.kind === "step") {
      return Object.freeze({
        kind: "step" as const,
        rangeTiles,
        stepAfterSeconds: positiveNumber(
          motion.stepAfterSeconds,
          `${path}.stepAfterSeconds`,
        ),
        speedAfterTilesPerSecond: positiveNumber(
          motion.speedAfterTilesPerSecond,
          `${path}.speedAfterTilesPerSecond`,
        ),
      });
    }
    const delaySeconds = finiteNumber(motion.delaySeconds, `${path}.delaySeconds`);
    if (delaySeconds < 0) reject(`${path}.delaySeconds`, "must be zero or more");
    return Object.freeze({
      kind: "accelerating",
      rangeTiles,
      delaySeconds,
      accelerationTilesPerSecondSquared: positiveNumber(
        motion.accelerationTilesPerSecondSquared,
        `${path}.accelerationTilesPerSecondSquared`,
      ),
      finalSpeedTilesPerSecond: positiveNumber(
        motion.finalSpeedTilesPerSecond,
        `${path}.finalSpeedTilesPerSecond`,
      ),
      ...optionalField(motion, "spinDegreesPerSecond", path, finiteNumber),
    });
  }
  reject(
    `${path}.kind`,
    'must be "boomerang", "linear", "turning", "wavy", "accelerating", "step", "staged" or "path"',
  );
}

/** A bullet whose position is tested against an area around the player's position has one of these and no `body`. */
export const POINT_HIT_FIELDS = ["hitSquareHalfTiles", "hitCircleRadiusTiles"] as const;
/** The source looks for targets at most 2 tiles from a shot, so a larger area has no meaning there. */
export const MAXIMUM_POINT_HIT_TILES = 2;

function validatePointHit(projectile: Record<string, unknown>, path: string, motion: AuthoredProjectileMotion) {
  const fields = POINT_HIT_FIELDS.filter((field) => field in projectile);
  if (fields.length === 0) return {};
  const [field] = fields;
  if (fields.length > 1) reject(`${path}.${fields[1]}`, `must not be authored with ${field}`);
  if (motion.kind === "staged") reject(`${path}.${field}`, "must not be authored on a staged projectile");
  if ("body" in projectile) reject(`${path}.body`, `must not be authored with ${field}`);
  const tiles = positiveNumber(projectile[field], `${path}.${field}`);
  if (tiles > MAXIMUM_POINT_HIT_TILES) reject(`${path}.${field}`, `must be at most ${MAXIMUM_POINT_HIT_TILES}`);
  return { [field]: tiles };
}

/** A single catalog entry, validated in isolation so a test can pass a literal. */
export function validateProjectile(
  value: unknown,
  id: string,
  stepSeconds: number,
  appearanceIds: ReadonlySet<string> = new Set(),
): AuthoredProjectile {
  const path = `projectiles.projectiles.${id}`;
  const projectile = record(value, path);
  const hasBody = "body" in projectile;
  const hasAppearance = "appearance" in projectile;
  // A body plus an appearance: the body collides, the appearance only draws (plan V40 DC-V40-4).
  if (!hasBody && !hasAppearance && !POINT_HIT_FIELDS.some((field) => field in projectile))
    reject(path, "must define a body, an appearance or both");
  const appearance = hasAppearance
    ? text(projectile.appearance, `${path}.appearance`)
    : undefined;
  if (appearance !== undefined && !appearanceIds.has(appearance))
    reject(`${path}.appearance`, "must name a defined appearance");
  const common = {
    id,
    source: text(projectile.source, `${path}.source`),
    damageHp: nonnegativeNumber(projectile.damageHp, `${path}.damageHp`),
    armorPiercing: boolean(
      projectile.armorPiercing,
      `${path}.armorPiercing`,
    ),
    conditions: validateConditions(projectile.conditions, `${path}.conditions`),
    ...(hasBody ? { body: validateBody(projectile.body, `${path}.body`) } : {}),
    ...(appearance !== undefined ? { appearance } : {}),
    expiration: text(projectile.expiration, `${path}.expiration`),
    hitPolicy: text(projectile.hitPolicy, `${path}.hitPolicy`),
  };
  if (projectile.type === "bomb") {
    rejectAuthoredFields(
      projectile,
      path,
      ["speedTilesPerSecond", "motion", ...POINT_HIT_FIELDS],
      "must not be authored on a bomb",
    );
    return Object.freeze({
      ...common,
      type: "bomb",
      // 0 detonates on the shooter (Miasma red portal blast).
      rangeTiles: nonnegativeNumber(projectile.rangeTiles, `${path}.rangeTiles`),
      travelSeconds: positiveNumber(
        projectile.travelSeconds,
        `${path}.travelSeconds`,
      ),
      detonationRadiusTiles: positiveNumber(
        projectile.detonationRadiusTiles,
        `${path}.detonationRadiusTiles`,
      ),
    });
  }
  if (projectile.type !== undefined)
    reject(`${path}.type`, 'must be "bomb" or absent');
  rejectAuthoredFields(
    projectile,
    path,
    ["rangeTiles", "travelSeconds", "detonationRadiusTiles"],
    "must only be authored on a bomb",
  );
  const motion = validateProjectileMotion(projectile.motion, `${path}.motion`);
  const speedTilesPerSecond =
    motion.kind === "staged" || motion.kind === "accelerating" || motion.kind === "path"
      ? nonnegativeNumber(projectile.speedTilesPerSecond, `${path}.speedTilesPerSecond`)
      : positiveNumber(projectile.speedTilesPerSecond, `${path}.speedTilesPerSecond`);
  if (
    motion.kind === "accelerating" &&
    motion.finalSpeedTilesPerSecond === speedTilesPerSecond
  )
    reject(
      `${path}.motion.finalSpeedTilesPerSecond`,
      "must differ from speedTilesPerSecond",
    );
  if (motion.kind === "path") {
    const problem = pathLegsProblem(motion.legs, speedTilesPerSecond, stepSeconds);
    if (problem) reject(`${path}.motion.${problem.field}`, problem.reason);
  }
  if (motion.kind === "turning") {
    const deviationTiles = turningDeviationTiles(
      speedTilesPerSecond,
      motion.turnRateDegreesPerSecond,
      stepSeconds,
    );
    if (deviationTiles > MAXIMUM_PATH_DEVIATION_TILES)
      reject(
        `${path}.motion.turnRateDegreesPerSecond`,
        `would deviate ${deviationTiles} tiles from its chord per step, over the ${MAXIMUM_PATH_DEVIATION_TILES}-tile bound`,
      );
  }
  if (motion.kind === "wavy") {
    const deviationTiles = wavyDeviationTiles(
      motion.amplitudeTiles,
      motion.frequencyHz,
      stepSeconds,
    );
    if (deviationTiles > MAXIMUM_PATH_DEVIATION_TILES)
      reject(
        `${path}.motion.amplitudeTiles`,
        `would deviate ${deviationTiles} tiles from its chord per step, over the ${MAXIMUM_PATH_DEVIATION_TILES}-tile bound`,
      );
  }
  const pointHit = validatePointHit(projectile, path, motion);
  return Object.freeze({ ...common, type: "bullet", speedTilesPerSecond, motion, ...pointHit });
}

export function validateProjectiles(
  value: unknown,
  stepSeconds: number,
  appearanceIds: ReadonlySet<string> = new Set(),
): Readonly<Record<string, AuthoredProjectile>> {
  const data = record(value, "projectiles");
  const projectiles = record(data.projectiles, "projectiles.projectiles");
  const ids = Object.keys(projectiles);
  if (ids.length === 0)
    reject("projectiles.projectiles", "must define at least one projectile");
  const built = Object.freeze(
    Object.fromEntries(
      ids.map((id) => [
        id,
        validateProjectile(projectiles[id], id, stepSeconds, appearanceIds),
      ]),
    ),
  );
  for (const [id, projectile] of Object.entries(built)) {
    if (projectile.type !== "bullet" || projectile.motion.kind !== "staged") continue;
    const next = built[projectile.motion.nextProjectileId];
    const nextPath = `projectiles.projectiles.${id}.motion.nextProjectileId`;
    if (!next) reject(nextPath, "must name a projectile defined in projectiles.json");
    if (next.type !== "bullet")
      reject(nextPath, "must name a bullet projectile");
    if (next.motion.kind === "staged")
      reject(nextPath, "must not name another staged projectile");
  }
  return built;
}
