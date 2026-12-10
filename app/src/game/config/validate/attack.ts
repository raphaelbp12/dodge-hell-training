import { validateAttackPattern } from "./pattern";
import type { AuthoredAttackPattern } from "./pattern";
import type { Vector2 } from "../../models";
import {
  nonnegativeNumber,
  positiveNumber,
  readPoint,
  record,
  reject,
  safeCount,
  text,
} from "./primitives";

/** DC-V40-15: a linear shortening of every cooldown on the attack's own clock. */
export type AuthoredCooldownRamp = Readonly<{
  startSeconds: number;
  shortenSecondsPerSecond: number;
  maxShortenSeconds: number;
}>;

/**
 * DC-V45-15: every `everySeconds` from `startSeconds` after the attack's timing
 * origin, shortens future rearms by one `shortenSeconds` quantum, up to the cap.
 */
export type AuthoredCooldownStepRamp = Readonly<{
  startSeconds: number;
  everySeconds: number;
  shortenSeconds: number;
  maxShortenSeconds: number;
}>;

/** Exactly one of `cooldownAfterLastShotSeconds` and `cooldownChoicesSeconds` (DC-V40-14). */
export type AuthoredAttackCadence = Readonly<{
  /** Absent on the fixed/list cadence; distinguishes it from the probabilistic one. */
  kind?: undefined;
  shotsPerBurst: number;
  shotIntervalSeconds: number;
  cooldownAfterLastShotSeconds?: number;
  cooldownChoicesSeconds?: readonly number[];
  cooldownRamp?: AuthoredCooldownRamp;
  /** Mutually exclusive with `cooldownRamp`. */
  cooldownStepRamp?: AuthoredCooldownStepRamp;
  initialDelaySeconds: number;
}>;

/**
 * DC-V47-11: a probabilistic cadence. A decision at `initialDelaySeconds` and
 * every `attemptEverySeconds` after it succeeds with `successChance`; a success
 * emits `shotDelaySeconds` later, which must stay below the attempt interval so
 * at most one emission is ever pending.
 */
export type AuthoredProbabilisticCadence = Readonly<{
  kind: "probabilistic";
  initialDelaySeconds: number;
  attemptEverySeconds: number;
  successChance: number;
  shotDelaySeconds: number;
}>;

const validTuningSources = [
  "approved-v3",
  "wiki-prose",
  "trainer-authored",
  "video-observation",
  "encounter-sheet",
] as const;

/**
 * Plan V23 Q06-Q10: an attack timed by marked volleys. Offsets are seconds
 * from the segment's entry; each inner list is one burst, all in time order.
 */
export type AuthoredAttackMarks = Readonly<{
  bursts: readonly (readonly number[])[];
  periodSeconds?: number;
  stopAfterSeconds?: number;
}>;

/**
 * DC-V51-3: every volley fires from the next entry of a cycling list of
 * arena-relative positions plus discrete seeded jitter: two integer draws in
 * [-jitterSteps, jitterSteps], each scaled by `jitterTiles / jitterSteps`.
 */
export type AuthoredVolleyOrigins = Readonly<{
  positionsTiles: readonly Vector2[];
  jitterTiles: number;
  jitterSteps: number;
}>;

type AuthoredAttackBase = Readonly<{
  id: string;
  tuningSource: (typeof validTuningSources)[number];
  pattern: AuthoredAttackPattern;
  /** N28/N29: a bomb thrown at the player's fire-time position. */
  target?: "player";
  /** Spawn-time gate: enabled only when the initial owner distance is strictly greater. */
  minimumOwnerDistanceTiles?: number;
  /** Fires every volley from a cycling arena-relative origin instead of the enemy's position. */
  volleyOrigins?: AuthoredVolleyOrigins;
}>;

/** DC-V47-16: exactly one of a singular projectile and a list of independent choices. */
type AuthoredProjectileSelection =
  | Readonly<{ projectile: string; projectileChoices?: undefined }>
  | Readonly<{ projectileChoices: readonly string[]; projectile?: undefined }>;

type AuthoredSpeedChoices = Readonly<{
  /** Overrides each chosen projectile's catalog speed for this attack only. */
  speedChoicesTilesPerSecond?: readonly number[];
}>;

/** Plan V23 Q10: exactly one of `cadence` and `marks`; V47 adds the probabilistic cadence. */
export type AuthoredAttack = AuthoredAttackBase &
  AuthoredProjectileSelection &
  AuthoredSpeedChoices &
  (
    | Readonly<{ cadence: AuthoredAttackCadence; marks?: undefined }>
    | Readonly<{ cadence: AuthoredProbabilisticCadence; marks?: undefined }>
    | Readonly<{ marks: AuthoredAttackMarks; cadence?: undefined }>
  );

/** An attack timed by a cadence, the shape every study track keeps (Q15). */
export type CadencedAuthoredAttack = AuthoredAttackBase &
  Readonly<{
    projectile: string;
    projectileChoices?: undefined;
    speedChoicesTilesPerSecond?: undefined;
    cadence: AuthoredAttackCadence;
    marks?: undefined;
  }>;

/** Validates the cooldown form (one fixed value or a list) and the optional ramp. */
function cooldownFields(
  cadence: Record<string, unknown>,
  path: string,
): Pick<AuthoredAttackCadence, "cooldownAfterLastShotSeconds" | "cooldownChoicesSeconds" | "cooldownRamp" | "cooldownStepRamp"> {
  const hasFixed = "cooldownAfterLastShotSeconds" in cadence;
  const hasList = "cooldownChoicesSeconds" in cadence;
  if (hasFixed === hasList)
    reject(path, "must author exactly one of cooldownAfterLastShotSeconds and cooldownChoicesSeconds");
  let choices: readonly number[] | undefined;
  if (hasList) {
    const list = cadence.cooldownChoicesSeconds;
    if (!Array.isArray(list) || list.length < 2)
      reject(`${path}.cooldownChoicesSeconds`, "must list at least two cooldowns");
    choices = Object.freeze(
      list.map((entry, index) =>
        positiveNumber(entry, `${path}.cooldownChoicesSeconds[${index}]`),
      ),
    );
  }
  const fixed = hasFixed
    ? positiveNumber(cadence.cooldownAfterLastShotSeconds, `${path}.cooldownAfterLastShotSeconds`)
    : undefined;
  let cooldownRamp: AuthoredCooldownRamp | undefined;
  if ("cooldownRamp" in cadence) {
    const ramp = record(cadence.cooldownRamp, `${path}.cooldownRamp`);
    cooldownRamp = Object.freeze({
      startSeconds: nonnegativeNumber(ramp.startSeconds, `${path}.cooldownRamp.startSeconds`),
      shortenSecondsPerSecond: positiveNumber(
        ramp.shortenSecondsPerSecond,
        `${path}.cooldownRamp.shortenSecondsPerSecond`,
      ),
      maxShortenSeconds: positiveNumber(
        ramp.maxShortenSeconds,
        `${path}.cooldownRamp.maxShortenSeconds`,
      ),
    });
    if (cooldownRamp.maxShortenSeconds >= Math.min(...(choices ?? [fixed!])))
      reject(`${path}.cooldownRamp.maxShortenSeconds`, "must stay below the shortest cooldown");
  }
  let cooldownStepRamp: AuthoredCooldownStepRamp | undefined;
  if ("cooldownStepRamp" in cadence) {
    if (cooldownRamp !== undefined)
      reject(`${path}.cooldownStepRamp`, "must not be authored together with cooldownRamp");
    const ramp = record(cadence.cooldownStepRamp, `${path}.cooldownStepRamp`);
    cooldownStepRamp = Object.freeze({
      startSeconds: nonnegativeNumber(ramp.startSeconds, `${path}.cooldownStepRamp.startSeconds`),
      everySeconds: positiveNumber(ramp.everySeconds, `${path}.cooldownStepRamp.everySeconds`),
      shortenSeconds: positiveNumber(ramp.shortenSeconds, `${path}.cooldownStepRamp.shortenSeconds`),
      maxShortenSeconds: positiveNumber(
        ramp.maxShortenSeconds,
        `${path}.cooldownStepRamp.maxShortenSeconds`,
      ),
    });
    if (cooldownStepRamp.maxShortenSeconds >= Math.min(...(choices ?? [fixed!])))
      reject(`${path}.cooldownStepRamp.maxShortenSeconds`, "must stay below the shortest cooldown");
  }
  return Object.freeze({
    ...(fixed === undefined ? {} : { cooldownAfterLastShotSeconds: fixed }),
    ...(choices === undefined ? {} : { cooldownChoicesSeconds: choices }),
    ...(cooldownRamp === undefined ? {} : { cooldownRamp }),
    ...(cooldownStepRamp === undefined ? {} : { cooldownStepRamp }),
  });
}

function validateProbabilisticCadence(
  cadence: Record<string, unknown>,
  path: string,
): AuthoredProbabilisticCadence {
  const attemptEverySeconds = positiveNumber(
    cadence.attemptEverySeconds,
    `${path}.attemptEverySeconds`,
  );
  const successChance = positiveNumber(cadence.successChance, `${path}.successChance`);
  if (successChance >= 1) reject(`${path}.successChance`, "must be below 1");
  const shotDelaySeconds = positiveNumber(cadence.shotDelaySeconds, `${path}.shotDelaySeconds`);
  if (shotDelaySeconds >= attemptEverySeconds)
    reject(`${path}.shotDelaySeconds`, "must be strictly less than attemptEverySeconds");
  return Object.freeze({
    kind: "probabilistic",
    initialDelaySeconds: nonnegativeNumber(
      cadence.initialDelaySeconds,
      `${path}.initialDelaySeconds`,
    ),
    attemptEverySeconds,
    successChance,
    shotDelaySeconds,
  });
}

function validateAttackCadence(
  value: unknown,
  path: string,
): AuthoredAttackCadence | AuthoredProbabilisticCadence {
  const cadence = record(value, path);
  if (cadence.kind === "probabilistic") return validateProbabilisticCadence(cadence, path);
  if (cadence.kind !== undefined) reject(`${path}.kind`, 'must be "probabilistic" when present');
  return Object.freeze({
    shotsPerBurst: safeCount(cadence.shotsPerBurst, `${path}.shotsPerBurst`),
    shotIntervalSeconds: positiveNumber(
      cadence.shotIntervalSeconds,
      `${path}.shotIntervalSeconds`,
    ),
    ...cooldownFields(cadence, path),
    initialDelaySeconds: nonnegativeNumber(
      cadence.initialDelaySeconds,
      `${path}.initialDelaySeconds`,
    ),
  });
}

export function validateAttack(
  value: unknown,
  path: string,
  projectileIds: ReadonlySet<string>,
  seenIds: Set<string>,
): AuthoredAttack {
  const attack = record(value, path);
  const id = text(attack.id, `${path}.id`);
  if (seenIds.has(id)) reject(`${path}.id`, "must be unique within the phase");
  seenIds.add(id);
  const selection = validateProjectileSelection(attack, path, projectileIds);
  if (!validTuningSources.includes(attack.tuningSource as never))
    reject(
      `${path}.tuningSource`,
      'must be "approved-v3", "wiki-prose", "trainer-authored", "video-observation" or "encounter-sheet"',
    );
  return Object.freeze({
    id,
    ...selection,
    ...(attack.speedChoicesTilesPerSecond === undefined
      ? {}
      : {
          speedChoicesTilesPerSecond: validateSpeedChoices(
            attack.speedChoicesTilesPerSecond,
            `${path}.speedChoicesTilesPerSecond`,
          ),
        }),
    tuningSource: attack.tuningSource as (typeof validTuningSources)[number],
    pattern: validateAttackPattern(attack.pattern, `${path}.pattern`),
    ...validateAttackTiming(attack, path),
    ...(attack.minimumOwnerDistanceTiles === undefined
      ? {}
      : {
          minimumOwnerDistanceTiles: nonnegativeNumber(
            attack.minimumOwnerDistanceTiles,
            `${path}.minimumOwnerDistanceTiles`,
          ),
        }),
    ...(attack.volleyOrigins === undefined
      ? {}
      : { volleyOrigins: validateVolleyOrigins(attack.volleyOrigins, `${path}.volleyOrigins`) }),
    ...(attack.target === undefined
      ? {}
      : { target: validateAttackTarget(attack.target, `${path}.target`) }),
  });
}

function validateVolleyOrigins(value: unknown, path: string): AuthoredVolleyOrigins {
  const origins = record(value, path);
  const list = origins.positionsTiles;
  if (!Array.isArray(list) || list.length === 0)
    reject(`${path}.positionsTiles`, "must be a nonempty array of points");
  return Object.freeze({
    positionsTiles: Object.freeze(
      list.map((point, index) => readPoint(point, `${path}.positionsTiles[${index}]`)),
    ),
    jitterTiles: nonnegativeNumber(origins.jitterTiles, `${path}.jitterTiles`),
    jitterSteps: safeCount(origins.jitterSteps, `${path}.jitterSteps`),
  });
}

function validateProjectileSelection(
  attack: Record<string, unknown>,
  path: string,
  projectileIds: ReadonlySet<string>,
): Readonly<{ projectile: string }> | Readonly<{ projectileChoices: readonly string[] }> {
  if ((attack.projectile === undefined) === (attack.projectileChoices === undefined))
    reject(path, "must have exactly one of projectile and projectileChoices");
  const known = (id: string, idPath: string) => {
    if (!projectileIds.has(id))
      reject(idPath, "must name a projectile defined in projectiles.json");
  };
  if (attack.projectileChoices === undefined) {
    const projectile = text(attack.projectile, `${path}.projectile`);
    known(projectile, `${path}.projectile`);
    return { projectile };
  }
  const list = attack.projectileChoices;
  if (!Array.isArray(list) || list.length === 0)
    reject(`${path}.projectileChoices`, "must be a nonempty array of projectile ids");
  const choices = list.map((entry, index) => {
    const id = text(entry, `${path}.projectileChoices[${index}]`);
    known(id, `${path}.projectileChoices[${index}]`);
    return id;
  });
  if (new Set(choices).size !== choices.length)
    reject(`${path}.projectileChoices`, "must not repeat a projectile id");
  return { projectileChoices: Object.freeze(choices) };
}

function validateSpeedChoices(value: unknown, path: string): readonly number[] {
  if (!Array.isArray(value) || value.length === 0)
    reject(path, "must be a nonempty array of speeds");
  const speeds = value.map((entry, index) => positiveNumber(entry, `${path}[${index}]`));
  if (new Set(speeds).size !== speeds.length) reject(path, "must not repeat a speed");
  return Object.freeze(speeds);
}

function validateAttackTiming(
  attack: Record<string, unknown>,
  path: string,
):
  | Readonly<{ cadence: AuthoredAttackCadence | AuthoredProbabilisticCadence }>
  | Readonly<{ marks: AuthoredAttackMarks }> {
  if ((attack.marks === undefined) === (attack.cadence === undefined))
    reject(path, "must have exactly one of marks and cadence (plan V23 Q10)");
  if (attack.cadence !== undefined)
    return { cadence: validateAttackCadence(attack.cadence, `${path}.cadence`) };
  return { marks: validateAttackMarks(attack.marks, `${path}.marks`) };
}

function validateAttackMarks(value: unknown, path: string): AuthoredAttackMarks {
  const marks = record(value, path);
  if (!Array.isArray(marks.bursts) || marks.bursts.length === 0)
    reject(`${path}.bursts`, "must be a non-empty array of bursts");
  let previous = 0;
  const bursts = marks.bursts.map((burst: unknown, b: number) => {
    const burstPath = `${path}.bursts[${b}]`;
    if (!Array.isArray(burst) || burst.length === 0)
      reject(burstPath, "must be a non-empty array of offsets");
    return Object.freeze(
      burst.map((offset: unknown, s: number) => {
        const offsetPath = `${burstPath}[${s}]`;
        const seconds = nonnegativeNumber(offset, offsetPath);
        if (seconds < previous) reject(offsetPath, "must not be before the previous offset");
        previous = seconds;
        return seconds;
      }),
    );
  });
  const periodic = marks.periodSeconds !== undefined;
  if (!periodic && marks.stopAfterSeconds !== undefined)
    reject(`${path}.stopAfterSeconds`, "is only allowed with periodSeconds");
  return Object.freeze({
    bursts: Object.freeze(bursts),
    ...(periodic
      ? { periodSeconds: positiveNumber(marks.periodSeconds, `${path}.periodSeconds`) }
      : {}),
    ...(marks.stopAfterSeconds === undefined
      ? {}
      : {
          stopAfterSeconds: nonnegativeNumber(
            marks.stopAfterSeconds,
            `${path}.stopAfterSeconds`,
          ),
        }),
  });
}

function validateAttackTarget(value: unknown, path: string): "player" {
  if (value !== "player") reject(path, 'must be "player"');
  return "player";
}
