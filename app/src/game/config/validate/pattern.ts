import {
  finiteNumber,
  nonnegativeNumber,
  positiveNumber,
  record,
  reject,
  rejectAuthoredFields,
  safeCount,
} from "./primitives";
import { firstArmCollisionDegrees, sectorWidthDegrees, totalCoverageDegrees } from "../sectors";

/**
 * N03/N04/N06/N11: what one arm of a ring fires. Absent on a ring means
 * `single`. An inner pattern has no aim and no emitter radius: it centres on
 * its arm's bearing and spawns from the outermost ring's radius (N06, N07).
 */
export type ArmPattern =
  | Readonly<{ kind: "single" }>
  | Readonly<{ kind: "spread"; shots: number; arcDegrees: number }>
  | Readonly<{ kind: "scatter"; shots: number; coneDegrees: number }>
  | Readonly<{
      kind: "ring";
      arms: number;
      phaseOffsetDegrees?: number;
      armPattern?: ArmPattern;
    }>;

export type AuthoredRingPattern = Readonly<{
  kind: "ring";
  arms: number;
  emitterRadiusTiles: number;
  initialPhaseDegrees: number;
  clockwiseDegreesPerSecond: number;
  perBurstAdvanceDegrees?: number;
  perVolleyAdvanceDegrees?: number;
  shotHeadingOffsetDegrees?: number;
  gapSectorsDegrees?: readonly (readonly [number, number])[];
  armSpreadDegreesPerSecond?: number;
  maxArmSpreadDegrees?: number;
  /** DC-V45-14: orients arm 0 from the enemy's heading; both fields or neither. */
  aim?: "front" | "player";
  offsetDegrees?: number;
  armPattern?: ArmPattern;
}>;

export type AuthoredSpreadPattern =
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
      aim: "front";
      offsetDegrees: number;
      emitterRadiusTiles: number;
    }>
  | Readonly<{
      kind: "spread";
      shots: number;
      arcDegrees: number;
      aim: "fixed";
      fixedBearingDegrees: number;
      emitterRadiusTiles: number;
    }>;

/**
 * A scatter spreads either continuously over `coneDegrees` or over a discrete
 * list of offsets (DC-V45-15), never both. The list is in the application's
 * angle convention: entries are added to the aim bearing as they stand.
 */
type ScatterForm =
  | Readonly<{ coneDegrees: number; offsetChoicesDegrees?: undefined }>
  | Readonly<{ offsetChoicesDegrees: readonly number[]; coneDegrees?: undefined }>;

export type AuthoredScatterPattern = Readonly<{
  kind: "scatter";
  shots: number;
  emitterRadiusTiles: number;
}> &
  ScatterForm &
  (
    | Readonly<{ aim: "player" }>
    | Readonly<{ aim: "arena-center" }>
    | Readonly<{ aim: "owner" }>
    | Readonly<{ aim: "front"; offsetDegrees: number }>
    | Readonly<{ aim: "fixed"; fixedBearingDegrees: number }>
  );

export type AuthoredOneOfPattern = Readonly<{
  kind: "one-of";
  patterns: readonly (
    | AuthoredRingPattern
    | AuthoredSpreadPattern
    | AuthoredScatterPattern
  )[];
}>;

export type AuthoredAttackPattern =
  | AuthoredRingPattern
  | AuthoredSpreadPattern
  | AuthoredScatterPattern
  | AuthoredOneOfPattern;

/** Rejects a stray `offsetDegrees`; reads the `front` aim and its offset, or `undefined` for any other aim. */
function readFrontAim(
  pattern: Record<string, unknown>,
  path: string,
): Readonly<{ aim: "front"; offsetDegrees: number }> | undefined {
  if (pattern.aim !== "front" && "offsetDegrees" in pattern)
    reject(`${path}.offsetDegrees`, "must only be authored when aim is front");
  return pattern.aim === "front"
    ? {
        aim: "front",
        offsetDegrees: finiteNumber(pattern.offsetDegrees, `${path}.offsetDegrees`),
      }
    : undefined;
}

/**
 * Validates the shared aim fields for `spread`/`scatter`. `front` (N16) aims
 * relative to the enemy's movement heading: 0 is ahead, 180 behind.
 */
function validateAim(
  pattern: Record<string, unknown>,
  path: string,
):
  | Readonly<{ aim: "player" }>
  | Readonly<{ aim: "fixed"; fixedBearingDegrees: number }>
  | Readonly<{ aim: "arena-center" }>
  | Readonly<{ aim: "owner" }>
  | Readonly<{ aim: "front"; offsetDegrees: number }> {
  if (pattern.aim !== "fixed" && "fixedBearingDegrees" in pattern)
    reject(
      `${path}.fixedBearingDegrees`,
      "must only be authored when aim is fixed",
    );
  const front = readFrontAim(pattern, path);
  if (front !== undefined) return front;
  if (pattern.aim === "fixed") {
    return {
      aim: "fixed",
      fixedBearingDegrees: finiteNumber(
        pattern.fixedBearingDegrees,
        `${path}.fixedBearingDegrees`,
      ),
    };
  }
  if (pattern.aim === "player") return { aim: "player" };
  if (pattern.aim === "arena-center") return { aim: "arena-center" };
  if (pattern.aim === "owner") return { aim: "owner" };
  reject(`${path}.aim`, 'must be "player", "fixed", "front", "arena-center" or "owner"');
}

/** Validates and copies the optional ring extensions, omitting absent ones. */
function validateRingOptions(
  pattern: Record<string, unknown>,
  arms: number,
  path: string,
): Pick<
  AuthoredRingPattern,
  | "perBurstAdvanceDegrees"
  | "perVolleyAdvanceDegrees"
  | "shotHeadingOffsetDegrees"
  | "gapSectorsDegrees"
  | "armSpreadDegreesPerSecond"
  | "maxArmSpreadDegrees"
> {
  const options: {
    perBurstAdvanceDegrees?: number;
    perVolleyAdvanceDegrees?: number;
    shotHeadingOffsetDegrees?: number;
    gapSectorsDegrees?: readonly (readonly [number, number])[];
    armSpreadDegreesPerSecond?: number;
    maxArmSpreadDegrees?: number;
  } = {};

  if ("perBurstAdvanceDegrees" in pattern)
    options.perBurstAdvanceDegrees = finiteNumber(
      pattern.perBurstAdvanceDegrees,
      `${path}.perBurstAdvanceDegrees`,
    );
  if ("perVolleyAdvanceDegrees" in pattern)
    options.perVolleyAdvanceDegrees = finiteNumber(
      pattern.perVolleyAdvanceDegrees,
      `${path}.perVolleyAdvanceDegrees`,
    );
  if ("shotHeadingOffsetDegrees" in pattern)
    options.shotHeadingOffsetDegrees = finiteNumber(
      pattern.shotHeadingOffsetDegrees,
      `${path}.shotHeadingOffsetDegrees`,
    );

  if ("gapSectorsDegrees" in pattern) {
    const raw = pattern.gapSectorsDegrees;
    if (!Array.isArray(raw))
      reject(
        `${path}.gapSectorsDegrees`,
        "must be an array of [fromDegrees, toDegrees] pairs",
      );
    const sectors = raw.map((sector, index) => {
      const sectorPath = `${path}.gapSectorsDegrees[${index}]`;
      if (!Array.isArray(sector) || sector.length !== 2)
        reject(
          sectorPath,
          "must be a two-element [fromDegrees, toDegrees] pair",
        );
      const fromDegrees = finiteNumber(sector[0], `${sectorPath}[0]`);
      const toDegrees = finiteNumber(sector[1], `${sectorPath}[1]`);
      if (sectorWidthDegrees(fromDegrees, toDegrees) >= 360)
        reject(sectorPath, "must be narrower than 360 degrees");
      return [fromDegrees, toDegrees] as const;
    });
    if (totalCoverageDegrees(sectors) >= 360)
      reject(
        `${path}.gapSectorsDegrees`,
        "must leave at least some of the circle un-gapped",
      );
    options.gapSectorsDegrees = Object.freeze(sectors);
  }

  const rate = "armSpreadDegreesPerSecond" in pattern
    ? finiteNumber(
        pattern.armSpreadDegreesPerSecond,
        `${path}.armSpreadDegreesPerSecond`,
      )
    : undefined;
  const maximum = "maxArmSpreadDegrees" in pattern
    ? finiteNumber(
        pattern.maxArmSpreadDegrees,
        `${path}.maxArmSpreadDegrees`,
      )
    : undefined;
  if (maximum !== undefined && maximum < 0)
    reject(`${path}.maxArmSpreadDegrees`, "must be nonnegative");
  if (rate !== undefined && rate !== 0 && maximum === undefined)
    reject(
      `${path}.maxArmSpreadDegrees`,
      "must be present when armSpreadDegreesPerSecond is nonzero",
    );
  if (maximum !== undefined && arms > 1 && maximum >= firstArmCollisionDegrees(arms))
    reject(
      `${path}.maxArmSpreadDegrees`,
      "must stay below the first spread that makes two arms share a bearing",
    );
  if (rate !== undefined) options.armSpreadDegreesPerSecond = rate;
  if (maximum !== undefined) options.maxArmSpreadDegrees = maximum;

  return options;
}

function validateSpreadArc(
  pattern: Record<string, unknown>,
  path: string,
): { shots: number; arcDegrees: number } {
  const shots = safeCount(pattern.shots, `${path}.shots`);
  const arcDegrees = nonnegativeNumber(pattern.arcDegrees, `${path}.arcDegrees`);
  if (arcDegrees >= 360)
    reject(
      `${path}.arcDegrees`,
      "must be below 360 degrees; a full circle is a ring, not a spread",
    );
  return { shots, arcDegrees };
}

function validateScatterCone(
  pattern: Record<string, unknown>,
  path: string,
): { shots: number; coneDegrees: number } {
  const shots = safeCount(pattern.shots, `${path}.shots`);
  const coneDegrees = positiveNumber(pattern.coneDegrees, `${path}.coneDegrees`);
  if (coneDegrees > 360)
    reject(`${path}.coneDegrees`, "must be at most 360 degrees");
  return { shots, coneDegrees };
}

/**
 * A top-level scatter authors exactly one spread form: a continuous
 * `coneDegrees`, or a non-empty list of finite `offsetChoicesDegrees`.
 */
function validateScatterForm(
  pattern: Record<string, unknown>,
  path: string,
):
  | { shots: number; coneDegrees: number }
  | { shots: number; offsetChoicesDegrees: readonly number[] } {
  if (!("offsetChoicesDegrees" in pattern)) return validateScatterCone(pattern, path);
  if ("coneDegrees" in pattern)
    reject(`${path}.offsetChoicesDegrees`, "must not be authored together with coneDegrees");
  const list = pattern.offsetChoicesDegrees;
  if (!Array.isArray(list) || list.length === 0)
    reject(`${path}.offsetChoicesDegrees`, "must list at least one offset");
  return {
    shots: safeCount(pattern.shots, `${path}.shots`),
    offsetChoicesDegrees: Object.freeze(
      list.map((entry, index) => finiteNumber(entry, `${path}.offsetChoicesDegrees[${index}]`)),
    ),
  };
}

/**
 * Validates what one arm of a ring fires, recursively (N03). Plan V15 N10
 * records that no nesting depth or volley size is enforced here: the existing
 * `safeCount` rule on each count is the only limit, and a typo can therefore
 * author a huge volley. That risk was accepted by the user and is not an
 * oversight.
 */
function validateArmPattern(value: unknown, path: string): ArmPattern {
  const arm = record(value, path);
  if (arm.kind === "single") {
    for (const key of Object.keys(arm))
      if (key !== "kind") reject(`${path}.${key}`, "must not be authored on a single");
    return Object.freeze({ kind: "single" });
  }
  if (arm.kind === "spread") {
    rejectAuthoredFields(
      arm,
      path,
      ["aim", "fixedBearingDegrees", "emitterRadiusTiles", "armPattern"],
      "must not be authored on an inner spread",
    );
    return Object.freeze({ kind: "spread", ...validateSpreadArc(arm, path) });
  }
  if (arm.kind === "scatter") {
    rejectAuthoredFields(
      arm,
      path,
      ["aim", "fixedBearingDegrees", "emitterRadiusTiles", "armPattern"],
      "must not be authored on an inner scatter",
    );
    return Object.freeze({ kind: "scatter", ...validateScatterCone(arm, path) });
  }
  if (arm.kind === "ring") {
    rejectAuthoredFields(
      arm,
      path,
      [
        "emitterRadiusTiles",
        "clockwiseDegreesPerSecond",
        "initialPhaseDegrees",
        "perBurstAdvanceDegrees",
        "perVolleyAdvanceDegrees",
        "shotHeadingOffsetDegrees",
        "gapSectorsDegrees",
        "armSpreadDegreesPerSecond",
        "maxArmSpreadDegrees",
      ],
      "must not be authored on an inner ring (only the outermost ring rotates)",
    );
    return Object.freeze({
      kind: "ring",
      arms: safeCount(arm.arms, `${path}.arms`),
      ...("phaseOffsetDegrees" in arm
        ? {
            phaseOffsetDegrees: finiteNumber(
              arm.phaseOffsetDegrees,
              `${path}.phaseOffsetDegrees`,
            ),
          }
        : {}),
      ...("armPattern" in arm
        ? { armPattern: validateArmPattern(arm.armPattern, `${path}.armPattern`) }
        : {}),
    });
  }
  reject(`${path}.kind`, 'must be "single", "spread", "scatter" or "ring"');
}

export function validateAttackPattern(
  value: unknown,
  path: string,
): AuthoredAttackPattern {
  const pattern = record(value, path);
  if (pattern.kind === "one-of") {
    rejectAuthoredFields(pattern, path, ["aim", "armPattern"], "belongs on an entry, not on one-of");
    if (!Array.isArray(pattern.patterns) || pattern.patterns.length < 2)
      reject(`${path}.patterns`, "must list at least two patterns");
    return Object.freeze({
      kind: "one-of",
      patterns: Object.freeze(
        pattern.patterns.map((entry, index) => {
          if (record(entry, `${path}.patterns[${index}]`).kind === "one-of")
            reject(`${path}.patterns[${index}]`, "must not be a one-of");
          return validateAttackPattern(entry, `${path}.patterns[${index}]`) as Exclude<
            AuthoredAttackPattern,
            AuthoredOneOfPattern
          >;
        }),
      ),
    });
  }
  if (pattern.kind === "ring") {
    rejectAuthoredFields(
      pattern,
      path,
      ["fixedBearingDegrees"],
      "is not valid on a ring: rings keep an absolute phase (N14)",
    );
    // DC-V45-14: only `front` may orient a ring, and it needs its offset.
    // DC-V56-7: `player` aims arm 0 at the player and takes no offset.
    if ("aim" in pattern && pattern.aim !== "front" && pattern.aim !== "player")
      reject(`${path}.aim`, 'must be "front" or "player" when authored on a ring');
    const readFront = readFrontAim(pattern, path); // also rejects a stray offsetDegrees
    const frontOptions = pattern.aim === "player" ? { aim: "player" as const } : readFront;
    const arms = safeCount(pattern.arms, `${path}.arms`);
    return Object.freeze({
      kind: "ring",
      arms,
      emitterRadiusTiles: nonnegativeNumber(
        pattern.emitterRadiusTiles,
        `${path}.emitterRadiusTiles`,
      ),
      initialPhaseDegrees: finiteNumber(
        pattern.initialPhaseDegrees,
        `${path}.initialPhaseDegrees`,
      ),
      clockwiseDegreesPerSecond: finiteNumber(
        pattern.clockwiseDegreesPerSecond,
        `${path}.clockwiseDegreesPerSecond`,
      ),
      ...validateRingOptions(pattern, arms, path),
      ...frontOptions,
      ...("armPattern" in pattern
        ? {
            armPattern: validateArmPattern(
              pattern.armPattern,
              `${path}.armPattern`,
            ),
          }
        : {}),
    });
  }
  if (pattern.kind === "spread") {
    rejectAuthoredFields(
      pattern,
      path,
      ["armPattern"],
      "is only valid on a ring (N04)",
    );
    const emitterRadiusTiles = nonnegativeNumber(
      pattern.emitterRadiusTiles,
      `${path}.emitterRadiusTiles`,
    );
    return Object.freeze({
      kind: "spread",
      ...validateSpreadArc(pattern, path),
      emitterRadiusTiles,
      ...validateAim(pattern, path),
    });
  }
  if (pattern.kind === "scatter") {
    rejectAuthoredFields(
      pattern,
      path,
      ["armPattern"],
      "is only valid on a ring (N04)",
    );
    const emitterRadiusTiles = nonnegativeNumber(
      pattern.emitterRadiusTiles,
      `${path}.emitterRadiusTiles`,
    );
    return Object.freeze({
      kind: "scatter",
      ...validateScatterForm(pattern, path),
      emitterRadiusTiles,
      ...validateAim(pattern, path),
    }) as AuthoredScatterPattern;
  }
  reject(`${path}.kind`, 'must be "ring", "spread", "scatter" or "one-of"');
}
