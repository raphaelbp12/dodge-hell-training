import { describe, expect, test } from "vitest";
import { unsafeFixture } from "../../test/fixture";
import { attackSpecFromAuthored, ENCOUNTER_CONFIG, encounterConfigOf, validateAttackSpec } from "./encounter";
import type { AttackSpec, EncounterConfig } from "./encounter";
import { validateAttack } from "./data";

// DC-V47-11 / DC-V47-16: the exact Patience turret values, authored generically.
const probabilistic = {
  kind: "probabilistic",
  initialDelaySeconds: 26 / 60,
  attemptEverySeconds: 26 / 60,
  successChance: 1 / 12,
  shotDelaySeconds: 12 / 60,
};
const turretAttack = {
  id: "turret-fire",
  projectileChoices: ["red-ball", "blue-ball-v2"],
  speedChoicesTilesPerSecond: [2, 3, 5],
  tuningSource: "encounter-sheet",
  pattern: { kind: "spread", shots: 1, arcDegrees: 0, emitterRadiusTiles: 0, aim: "front", offsetDegrees: 0 },
  cadence: probabilistic,
};
const ids = new Set(["red-ball", "blue-ball-v2", "crystal-worm-child-shard", "white-bomb-v1"]);
const authored = (override: Record<string, unknown> = {}) =>
  validateAttack({ ...turretAttack, ...override }, "attacks[0]", ids, new Set());
const withCadence = (override: Record<string, unknown>) =>
  authored({ cadence: { ...probabilistic, ...override } });

describe("authored probabilistic attack", () => {
  test("accepts the exact 26/60 interval, 1/12 chance, 12/60 delay, two colours and speeds 2/3/5", () => {
    const attack = authored();
    expect(attack.cadence).toEqual(probabilistic);
    expect(attack.projectileChoices).toEqual(["red-ball", "blue-ball-v2"]);
    expect(attack.speedChoicesTilesPerSecond).toEqual([2, 3, 5]);
    expect(attack.tuningSource).toBe("encounter-sheet");
  });

  test.each([0, 1, -0.1, 1.5, Number.NaN])("rejects successChance %s", (successChance) => {
    expect(() => withCadence({ successChance })).toThrow(RangeError);
  });

  test.each([0, -1, Number.POSITIVE_INFINITY])("rejects attemptEverySeconds %s", (attemptEverySeconds) => {
    expect(() => withCadence({ attemptEverySeconds })).toThrow("attacks[0].cadence.attemptEverySeconds");
  });

  test("rejects a shot delay that is not positive", () => {
    expect(() => withCadence({ shotDelaySeconds: 0 })).toThrow("attacks[0].cadence.shotDelaySeconds");
  });

  test("rejects a pending emission that overlaps the next attempt", () => {
    for (const shotDelaySeconds of [26 / 60, 30 / 60])
      expect(() => withCadence({ shotDelaySeconds })).toThrow("must be strictly less than attemptEverySeconds");
    expect(() => withCadence({ shotDelaySeconds: 25 / 60 })).not.toThrow();
  });

  test("rejects a negative initial delay and an unknown cadence kind", () => {
    expect(() => withCadence({ initialDelaySeconds: -1 })).toThrow("cadence.initialDelaySeconds");
    expect(() => withCadence({ kind: "random" })).toThrow("cadence.kind");
  });

  test("requires exactly one of projectile and projectileChoices", () => {
    expect(() => authored({ projectile: "red-ball" })).toThrow("exactly one of projectile and projectileChoices");
    expect(() => authored({ projectileChoices: undefined })).toThrow("exactly one of projectile and projectileChoices");
    expect(authored({ projectileChoices: undefined, projectile: "red-ball", speedChoicesTilesPerSecond: undefined }).projectile).toBe(
      "red-ball",
    );
  });

  test("rejects empty, duplicate, unknown and non-string projectile choices", () => {
    expect(() => authored({ projectileChoices: [] })).toThrow("projectileChoices");
    expect(() => authored({ projectileChoices: ["red-ball", "red-ball"] })).toThrow("must not repeat a projectile id");
    expect(() => authored({ projectileChoices: ["red-ball", "nope"] })).toThrow("projectileChoices[1]");
    expect(() => authored({ projectileChoices: ["red-ball", 3] })).toThrow("projectileChoices[1]");
  });

  test.each([[[]], [[2, 2]], [[2, 0]], [[2, -1]], [[2, Number.NaN]], [[2, Number.POSITIVE_INFINITY]]])(
    "rejects speed choices %j",
    (speedChoicesTilesPerSecond) => {
      expect(() => authored({ speedChoicesTilesPerSecond })).toThrow("speedChoicesTilesPerSecond");
    },
  );

  test("keeps the fixed cadence form unchanged", () => {
    const fixed = validateAttack(
      {
        id: "a",
        projectile: "red-ball",
        tuningSource: "approved-v3",
        pattern: turretAttack.pattern,
        cadence: { shotsPerBurst: 1, shotIntervalSeconds: 0.1, cooldownAfterLastShotSeconds: 1, initialDelaySeconds: 0 },
      },
      "attacks[0]",
      ids,
      new Set(),
    );
    expect(fixed.cadence).not.toHaveProperty("kind");
    expect(fixed).not.toHaveProperty("projectileChoices");
    expect(fixed).not.toHaveProperty("speedChoicesTilesPerSecond");
  });
});

describe("runtime probabilistic attack", () => {
  const queen = encounterConfigOf("killer-bee-queen");
  const base: EncounterConfig = {
    ...ENCOUNTER_CONFIG,
    projectiles: { ...ENCOUNTER_CONFIG.projectiles, ...queen.projectiles },
  };
  const spec = (override: Record<string, unknown> = {}): AttackSpec =>
    unsafeFixture<AttackSpec>({ ...attackSpecFromAuthored(authored({ projectileChoices: ["red-ball", "blue-ball-v2"] })), ...override });

  test("maps choices and speeds from authored data and keeps the first choice as projectileId", () => {
    const attack = attackSpecFromAuthored(authored());
    expect(attack.projectileId).toBe("red-ball");
    expect(attack.projectileChoiceIds).toEqual(["red-ball", "blue-ball-v2"]);
    expect(attack.speedChoicesTilesPerSecond).toEqual([2, 3, 5]);
    expect(attack.cadence).toEqual(probabilistic);
  });

  test("accepts linear choices with selected speeds, and catalog speed when no speeds are authored", () => {
    expect(() => validateAttackSpec(base, spec())).not.toThrow();
    expect(() => validateAttackSpec(base, spec({ speedChoicesTilesPerSecond: undefined }))).not.toThrow();
  });

  test("rejects unknown, empty, duplicate and mismatched choices", () => {
    expect(() => validateAttackSpec(base, spec({ projectileChoiceIds: ["red-ball", "nope"] }))).toThrow("Unknown projectile");
    expect(() => validateAttackSpec(base, spec({ projectileChoiceIds: [] }))).toThrow("projectileChoiceIds");
    expect(() => validateAttackSpec(base, spec({ projectileChoiceIds: ["red-ball", "red-ball"] }))).toThrow("repeat");
    expect(() => validateAttackSpec(base, spec({ projectileId: "blue-ball-v2" }))).toThrow("first projectile choice");
  });

  test("rejects invalid speed choices", () => {
    for (const bad of [[], [2, 2], [0], [-1], [Number.NaN], [Number.POSITIVE_INFINITY]])
      expect(() => validateAttackSpec(base, spec({ speedChoicesTilesPerSecond: bad }))).toThrow("speedChoicesTilesPerSecond");
  });

  test("rejects speed choices on a bomb or a boomerang, in the singular or plural form", () => {
    for (const projectileChoiceIds of [
      ["red-ball", "white-bomb-v1"],
      ["red-ball", "crystal-worm-child-shard"],
    ])
      expect(() =>
        validateAttackSpec(base, spec({ projectileChoiceIds })),
      ).toThrow("linear bullet");
    expect(() =>
      validateAttackSpec(
        base,
        spec({ projectileId: "white-bomb-v1", projectileChoiceIds: undefined }),
      ),
    ).toThrow("linear bullet");
  });

  test("allows a non-linear projectile when no speed choices override its speed", () => {
    expect(() =>
      validateAttackSpec(
        base,
        spec({ projectileChoiceIds: ["red-ball", "crystal-worm-child-shard"], speedChoicesTilesPerSecond: undefined }),
      ),
    ).not.toThrow();
  });

  test("validates the probabilistic cadence of a hand-built spec", () => {
    const cadence = (override: object) => spec({ cadence: { ...probabilistic, ...override } });
    expect(() => validateAttackSpec(base, cadence({}))).not.toThrow();
    for (const bad of [
      { successChance: 0 },
      { successChance: 1 },
      { attemptEverySeconds: 0 },
      { shotDelaySeconds: 0 },
      { shotDelaySeconds: 26 / 60 },
      { initialDelaySeconds: -1 },
    ])
      expect(() => validateAttackSpec(base, cadence(bad))).toThrow(RangeError);
  });

  test("names the violated probabilistic rule", () => {
    const cadence = (override: object) => spec({ cadence: { ...probabilistic, ...override } });
    expect(() => validateAttackSpec(base, cadence({ successChance: 0 }))).toThrow("strictly between 0 and 1");
    expect(() => validateAttackSpec(base, cadence({ successChance: 1 }))).toThrow("strictly between 0 and 1");
    expect(() => validateAttackSpec(base, cadence({ successChance: Number.NaN }))).toThrow("strictly between 0 and 1");
    expect(() => validateAttackSpec(base, cadence({ shotDelaySeconds: 26 / 60 }))).toThrow("strictly less than");
    expect(() => validateAttackSpec(base, cadence({ attemptEverySeconds: 0 }))).toThrow("attemptEverySeconds");
    expect(() => validateAttackSpec(base, cadence({ shotDelaySeconds: 0 }))).toThrow("shotDelaySeconds");
    expect(() => validateAttackSpec(base, cadence({ initialDelaySeconds: -1 }))).toThrow("initialDelaySeconds");
  });

  test("rejects a non-finite number anywhere in the probabilistic cadence, naming it", () => {
    const cadence = (override: object) => spec({ cadence: { ...probabilistic, ...override } });
    expect(() => validateAttackSpec(base, cadence({ initialDelaySeconds: Number.POSITIVE_INFINITY }))).toThrow(RangeError);
    expect(() => validateAttackSpec(base, cadence({ extraSeconds: Number.POSITIVE_INFINITY }))).toThrow("extraSeconds must be finite");
    expect(() => validateAttackSpec(base, cadence({ extraSeconds: 3 }))).not.toThrow();
    expect(() => validateAttackSpec(base, cadence({ extraLabel: "x" }))).not.toThrow();
  });
});
