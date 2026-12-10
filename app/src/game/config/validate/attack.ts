import { validateAttackPattern } from "./pattern";
import type { AuthoredAttackPattern } from "./pattern";
import {
  nonnegativeNumber,
  positiveNumber,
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
  shotsPerBurst: number;
  shotIntervalSeconds: number;
  cooldownAfterLastShotSeconds?: number;
  cooldownChoicesSeconds?: readonly number[];
  cooldownRamp?: AuthoredCooldownRamp;
  /** Mutually exclusive with `cooldownRamp`. */
  cooldownStepRamp?: AuthoredCooldownStepRamp;
  initialDelaySeconds: number;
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

type AuthoredAttackBase = Readonly<{
  id: string;
  projectile: string;
  tuningSource: (typeof validTuningSources)[number];
  pattern: AuthoredAttackPattern;
  /** N28/N29: a bomb thrown at the player's fire-time position. */
  target?: "player";
  /** Spawn-time gate: enabled only when the initial owner distance is strictly greater. */
  minimumOwnerDistanceTiles?: number;
}>;

/** Plan V23 Q10: exactly one of `cadence` and `marks`. */
export type AuthoredAttack = AuthoredAttackBase &
  (
    | Readonly<{ cadence: AuthoredAttackCadence; marks?: undefined }>
    | Readonly<{ marks: AuthoredAttackMarks; cadence?: undefined }>
  );

/** An attack timed by a cadence, the shape every study track keeps (Q15). */
export type CadencedAuthoredAttack = AuthoredAttackBase &
  Readonly<{ cadence: AuthoredAttackCadence; marks?: undefined }>;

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

function validateAttackCadence(
  value: unknown,
  path: string,
): AuthoredAttackCadence {
  const cadence = record(value, path);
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
  const projectile = text(attack.projectile, `${path}.projectile`);
  if (!projectileIds.has(projectile))
    reject(
      `${path}.projectile`,
      "must name a projectile defined in projectiles.json",
    );
  if (!validTuningSources.includes(attack.tuningSource as never))
    reject(
      `${path}.tuningSource`,
      'must be "approved-v3", "wiki-prose", "trainer-authored", "video-observation" or "encounter-sheet"',
    );
  return Object.freeze({
    id,
    projectile,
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
    ...(attack.target === undefined
      ? {}
      : { target: validateAttackTarget(attack.target, `${path}.target`) }),
  });
}

function validateAttackTiming(
  attack: Record<string, unknown>,
  path: string,
):
  | Readonly<{ cadence: AuthoredAttackCadence }>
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
