import { validateAttackPattern } from "./pattern";
import type { AuthoredAttackPattern } from "./pattern";
import type { Vector2 } from "../../models";
import {
  finiteNumber,
  frozenList,
  nonnegativeNumber,
  oneOf,
  optionalField,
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
  "footage-measured",
  "encounter-sheet",
  "fan-game-extracted",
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
  /**
   * DC-V59-29: the next origin is marked on the floor this long before its volley. Needs `jitterTiles` 0
   * and a cadence with one fixed cooldown, so the marked place and time are the volley's own.
   */
  warningSeconds?: number;
  /** "cycle" (default) advances through positions in authored order; "random" draws one per burst group. */
  selection?: "cycle" | "random";
  /** With random selection, may add a second origin a fixed number of positions further round. */
  companion?: Readonly<{ chance: number; stepChoices: readonly number[] }>;
  /**
   * One set is drawn per burst group, in proportion to `weight`, and its volleys fire from every
   * position the set lists (indices into `positionsTiles`). Replaces `selection`, `companion` and
   * `warningSeconds`.
   */
  randomSets?: readonly Readonly<{ weight: number; indices: readonly number[] }>[];
  /**
   * Attacks of one enemy with the same name share one draw per beat: burst n of each of them fires from
   * set k of its own `randomSets`, the same k for all. An empty set keeps its attack silent on that draw.
   * Needs marks and `jitterTiles` 0; `drawGroupProblem` holds the rules between the attacks.
   */
  drawGroup?: string;
  /** Gap E16: with a `drawGroup`, beat n draws among all sets but the one beat n-1 drew. Only `true`; every attack of the group authors it alike and has at least two sets. */
  neverRepeats?: true;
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
  /**
   * Fires a shot only while the player is within this many degrees, to either side, of the shot's heading,
   * seen from the place it leaves. A shot held back ends its burst; the next burst starts when it would have.
   */
  playerWithinDegrees?: number;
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

function rejectRampAtOrAbove(
  ramp: Readonly<{ maxShortenSeconds: number }>,
  shortestCooldown: number,
  rampPath: string,
): void {
  if (ramp.maxShortenSeconds >= shortestCooldown)
    reject(`${rampPath}.maxShortenSeconds`, "must stay below the shortest cooldown");
}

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
  const shortestCooldown = Math.min(...(choices ?? [fixed!]));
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
    rejectRampAtOrAbove(cooldownRamp, shortestCooldown, `${path}.cooldownRamp`);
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
    rejectRampAtOrAbove(cooldownStepRamp, shortestCooldown, `${path}.cooldownStepRamp`);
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
  const tuningSource = oneOf(
    attack.tuningSource,
    `${path}.tuningSource`,
    validTuningSources,
    'must be "approved-v3", "wiki-prose", "trainer-authored", "video-observation", "footage-measured", "encounter-sheet" or "fan-game-extracted"',
  );
  const timing = validateAttackTiming(attack, path);
  const origins = optionalField(attack, "volleyOrigins", path, validateVolleyOrigins);
  if (origins.volleyOrigins?.warningSeconds !== undefined && !hasOneFixedCooldown(timing))
    reject(`${path}.volleyOrigins.warningSeconds`, "warningSeconds needs a cadence with one fixed cooldown");
  const gate = optionalField(attack, "playerWithinDegrees", path, positiveNumber);
  const gateProblem = playerGateProblem({ ...gate, ...timing, ...origins });
  if (gateProblem) reject(`${path}.playerWithinDegrees`, gateProblem);
  return Object.freeze({
    id,
    ...selection,
    ...optionalField(attack, "speedChoicesTilesPerSecond", path, validateSpeedChoices),
    tuningSource,
    pattern: validateAttackPattern(attack.pattern, `${path}.pattern`),
    ...timing,
    ...optionalField(attack, "minimumOwnerDistanceTiles", path, nonnegativeNumber),
    ...origins,
    ...gate,
    ...optionalField(attack, "target", path, validateAttackTarget),
  });
}

/** What is wrong with an attack's player gate, if it has one; shared by the authored and the runtime validator. */
export function playerGateProblem({
  playerWithinDegrees: degrees,
  cadence,
  volleyOrigins,
}: Pick<AuthoredAttack, "playerWithinDegrees" | "cadence" | "volleyOrigins">): string | undefined {
  if (degrees === undefined) return undefined;
  if (degrees >= 180) return "must be below 180, which is every direction";
  if (cadence === undefined || cadence.kind === "probabilistic") return "needs a cadence with bursts";
  if (volleyOrigins !== undefined) return "cannot be used with volleyOrigins";
  return undefined;
}

/**
 * What is wrong with the draw groups of one phase's or sub-phase's `attacks`, and on which attack;
 * shared by the authored and the runtime validator. Beats are counted in bursts, so every attack of a
 * group must repeat alike. `phaseAttacks` are the phase's own attacks when `attacks` is a sub-phase's:
 * those keep counting across sub-phases, so a name cannot span both lists.
 */
export function drawGroupProblem(
  attacks: readonly Readonly<{ volleyOrigins?: AuthoredVolleyOrigins; marks?: AuthoredAttackMarks }>[],
  phaseAttacks: typeof attacks = [],
): Readonly<{ index: number; reason: string }> | undefined {
  for (const [index, { volleyOrigins: origins, marks }] of attacks.entries()) {
    const name = origins?.drawGroup;
    if (origins === undefined || name === undefined) continue;
    const problem = (reason: string) => ({ index, reason: `"${name}" ${reason}` });
    const sameName = (attack: (typeof attacks)[number]) => attack.volleyOrigins?.drawGroup === name;
    if (origins.randomSets === undefined) return problem("needs randomSets");
    if (origins.jitterTiles !== 0) return problem("needs jitterTiles 0, or its volleys would leave from different places");
    if (marks === undefined) return problem("needs an attack timed by marks");
    if (phaseAttacks.some(sameName)) return problem("is already used by the phase's own attacks");
    const group = attacks.filter(sameName);
    if (group.length === 1) return problem("is used by one attack only, so it shares nothing");
    const weights = (attack: (typeof attacks)[number]) => attack.volleyOrigins?.randomSets?.map((set) => set.weight).join();
    if (weights(attacks[index]) !== weights(group[0]))
      return problem("needs the same number of randomSets with the same weights on every attack");
    if ((origins.neverRepeats === true) !== (group[0].volleyOrigins?.neverRepeats === true))
      return problem("needs neverRepeats on every attack or on none");
    if (origins.neverRepeats === true && origins.randomSets.length < 2) return problem("needs at least two randomSets with neverRepeats");
    const first = group[0].marks!;
    if (marks.periodSeconds !== first.periodSeconds || marks.bursts.length !== first.bursts.length)
      return problem("needs the same marks.periodSeconds and the same number of bursts on every attack");
  }
  return undefined;
}

type AttackList = Readonly<{ attacks: Parameters<typeof drawGroupProblem>[0] }>;

/** Rejects a phase whose own draw groups, or those of one of its sub-phases, have a problem. */
export function rejectDrawGroupProblems(
  path: string,
  phase: AttackList & Readonly<{ subPhases: readonly AttackList[] | null }>,
): void {
  const check = (listPath: string, ...lists: Parameters<typeof drawGroupProblem>) => {
    const problem = drawGroupProblem(...lists);
    if (problem) reject(`${listPath}.attacks[${problem.index}].volleyOrigins.drawGroup`, problem.reason);
  };
  check(path, phase.attacks);
  phase.subPhases?.forEach((subPhase, index) => check(`${path}.subPhases[${index}]`, subPhase.attacks, phase.attacks));
}

/** DC-V59-29: only such a cadence has a next shot time that is known before any draw. */
function hasOneFixedCooldown(timing: ReturnType<typeof validateAttackTiming>): boolean {
  if (!("cadence" in timing) || timing.cadence.kind === "probabilistic") return false;
  const { cooldownChoicesSeconds, cooldownRamp, cooldownStepRamp } = timing.cadence;
  return cooldownChoicesSeconds === undefined && cooldownRamp === undefined && cooldownStepRamp === undefined;
}

function validateVolleyOrigins(value: unknown, path: string): AuthoredVolleyOrigins {
  const origins = record(value, path);
  const jitterTiles = nonnegativeNumber(origins.jitterTiles, `${path}.jitterTiles`);
  const warning = optionalField(origins, "warningSeconds", path, positiveNumber);
  if (warning.warningSeconds !== undefined && jitterTiles !== 0)
    reject(`${path}.warningSeconds`, "warningSeconds needs jitterTiles 0");
  const selection = origins.selection;
  if (selection !== undefined && selection !== "cycle" && selection !== "random")
    reject(`${path}.selection`, 'must be "cycle" or "random"');
  if (selection === "random" && warning.warningSeconds !== undefined)
    reject(`${path}.warningSeconds`, "warningSeconds needs origins taken in order");
  let companion: AuthoredVolleyOrigins["companion"];
  if ("companion" in origins) {
    const companionRecord = record(origins.companion, `${path}.companion`);
    if (selection !== "random")
      reject(`${path}.companion`, 'requires selection "random"');
    const chance = positiveNumber(companionRecord.chance, `${path}.companion.chance`);
    if (chance > 1) reject(`${path}.companion.chance`, "must be at most 1");
    const steps = frozenList(
      companionRecord.stepChoices,
      `${path}.companion.stepChoices`,
      "must be a nonempty array of whole steps",
      "must be a nonempty array of whole steps",
      (entry, stepPath) => {
        const step = finiteNumber(entry, stepPath);
        if (!Number.isSafeInteger(step)) reject(stepPath, "must be a safe integer");
        return step;
      },
    );
    companion = Object.freeze({ chance, stepChoices: steps });
  }
  const positionsTiles = frozenList(
    origins.positionsTiles,
    `${path}.positionsTiles`,
    "must be a nonempty array of points",
    "must be a nonempty array of points",
    readPoint,
  );
  const group = optionalField(origins, "drawGroup", path, text);
  const repeats = optionalField(origins, "neverRepeats", path, (flag, flagPath) => {
    if (flag !== true) reject(flagPath, "must be true when present");
    if (group.drawGroup === undefined) reject(flagPath, "needs a drawGroup");
    return true as const;
  });
  let randomSets: AuthoredVolleyOrigins["randomSets"];
  if ("randomSets" in origins) {
    for (const key of ["selection", "companion", "warningSeconds"])
      if (key in origins) reject(`${path}.${key}`, "must be absent with randomSets");
    const setsReason = "must be a nonempty array of weighted index lists";
    randomSets = frozenList(
      origins.randomSets,
      `${path}.randomSets`,
      setsReason,
      setsReason,
      (entry, setPath) => {
        const set = record(entry, setPath);
        const indicesReason = "must be a nonempty array of position indices";
        return Object.freeze({
          weight: positiveNumber(set.weight, `${setPath}.weight`),
          indices:
            group.drawGroup !== undefined && Array.isArray(set.indices) && set.indices.length === 0
              ? Object.freeze([])
              : frozenList(
                  set.indices,
                  `${setPath}.indices`,
                  indicesReason,
                  indicesReason,
                  (value, indexPath) => {
                    const index = finiteNumber(value, indexPath);
                    if (positionsTiles[index] === undefined) reject(indexPath, "must index positionsTiles");
                    return index;
                  },
                ),
        });
      },
    );
  }
  return Object.freeze({
    positionsTiles,
    jitterTiles,
    jitterSteps: safeCount(origins.jitterSteps, `${path}.jitterSteps`),
    ...warning,
    ...(selection === undefined ? {} : { selection }),
    ...(companion === undefined ? {} : { companion }),
    ...(randomSets === undefined ? {} : { randomSets }),
    ...group,
    ...repeats,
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
  const idsReason = "must be a nonempty array of projectile ids";
  const choices = frozenList(
    attack.projectileChoices,
    `${path}.projectileChoices`,
    idsReason,
    idsReason,
    (entry, idPath) => {
      const id = text(entry, idPath);
      known(id, idPath);
      return id;
    },
  );
  if (new Set(choices).size !== choices.length)
    reject(`${path}.projectileChoices`, "must not repeat a projectile id");
  return { projectileChoices: choices };
}

function validateSpeedChoices(value: unknown, path: string): readonly number[] {
  const reason = "must be a nonempty array of speeds";
  const speeds = frozenList(value, path, reason, reason, positiveNumber);
  if (new Set(speeds).size !== speeds.length) reject(path, "must not repeat a speed");
  return speeds;
}

export function validateAttackTiming(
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
  let previous = 0;
  const burstsReason = "must be a non-empty array of bursts";
  const offsetsReason = "must be a non-empty array of offsets";
  const bursts = frozenList(
    marks.bursts,
    `${path}.bursts`,
    burstsReason,
    burstsReason,
    (burst, burstPath) =>
      frozenList(burst, burstPath, offsetsReason, offsetsReason, (offset, offsetPath) => {
        const seconds = nonnegativeNumber(offset, offsetPath);
        if (seconds < previous) reject(offsetPath, "must not be before the previous offset");
        previous = seconds;
        return seconds;
      }),
  );
  const periodic = marks.periodSeconds !== undefined;
  if (!periodic && marks.stopAfterSeconds !== undefined)
    reject(`${path}.stopAfterSeconds`, "is only allowed with periodSeconds");
  return Object.freeze({
    bursts,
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
  return oneOf(value, path, ["player"], 'must be "player"');
}
