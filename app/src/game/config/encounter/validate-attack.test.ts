import { describe, expect, it } from "vitest";
import { unsafeFixture } from "../../../test/fixture";
import { encounterConfigOf, type AttackSpec, type BulletSpec } from "../encounter";
import { assertPositiveSafeInteger, validateAttackSpec } from "./validate-attack";

describe("assertPositiveSafeInteger", () => {
  it("accepts a positive safe integer", () => {
    expect(() => assertPositiveSafeInteger(3, "n")).not.toThrow();
  });

  it("rejects zero before checking the integer rule", () => {
    expect(() => assertPositiveSafeInteger(0, "n")).toThrow("n must be positive");
  });

  it("rejects a fraction with the safe-integer message", () => {
    expect(() => assertPositiveSafeInteger(1.5, "n")).toThrow("n must be a safe integer");
  });
});

describe("an accelerating shard's runtime motion check", () => {
  const orrery = encounterConfigOf("orrery");
  const comet = orrery.projectiles["orrery-comet"] as BulletSpec;
  const attack = orrery.archetypes["orrery-wanderer"].phases
    .flatMap((phase) => phase.attacks)
    .find((candidate) => candidate.projectileId === "orrery-comet") as AttackSpec;
  const withMotion = (change: object) => {
    const changed = unsafeFixture<BulletSpec>({ ...comet, motion: { ...comet.motion, ...change } });
    validateAttackSpec({ ...orrery, projectiles: { ...orrery.projectiles, "orrery-comet": changed } }, attack);
  };

  it("accepts the shipped comet and a zero delay", () => {
    expect(() => withMotion({})).not.toThrow();
    expect(() => withMotion({ delaySeconds: 0 })).not.toThrow();
  });

  it("rejects each bad field with its own message", () => {
    expect(() => withMotion({ delaySeconds: -0.1 })).toThrow("delaySeconds must be finite and nonnegative");
    expect(() => withMotion({ accelerationTilesPerSecondSquared: 0 })).toThrow("accelerationTilesPerSecondSquared must be positive");
    expect(() => withMotion({ finalSpeedTilesPerSecond: 0 })).toThrow("finalSpeedTilesPerSecond must be positive");
    expect(() => withMotion({ rangeTiles: 0 })).toThrow("rangeTiles must be positive");
    expect(() => withMotion({ finalSpeedTilesPerSecond: comet.speedTilesPerSecond })).toThrow(
      "final speed must differ from its initial speed",
    );
  });
});

describe("a path shard's runtime motion check", () => {
  const orrery = encounterConfigOf("orrery");
  const comet = orrery.projectiles["orrery-comet"] as BulletSpec;
  const attack = orrery.archetypes["orrery-wanderer"].phases
    .flatMap((phase) => phase.attacks)
    .find((candidate) => candidate.projectileId === "orrery-comet") as AttackSpec;
  const check = (legs: unknown, speedTilesPerSecond = 6) => {
    const changed = unsafeFixture<BulletSpec>({ ...comet, speedTilesPerSecond, motion: { kind: "path", legs } });
    validateAttackSpec({ ...orrery, projectiles: { ...orrery.projectiles, "orrery-comet": changed } }, attack);
  };

  it("accepts legal legs, a zero bullet speed with a moving second leg and a negative turn rate", () => {
    expect(() => check([{ seconds: 0.5 }, { seconds: 2, turnDegrees: 90, turnRateDegreesPerSecond: -40, speedTilesPerSecond: 3 }])).not.toThrow();
    expect(() => check([{ seconds: 1 }])).not.toThrow();
    expect(() => check([{ seconds: 1 }, { seconds: 1, speedTilesPerSecond: 2 }], 0)).not.toThrow();
  });

  it.each([
    ["no legs", undefined, 6, "legs must be a non-empty array"],
    ["an empty list", [], 6, "legs must be a non-empty array"],
    ["zero seconds", [{ seconds: 0 }], 6, "legs[0].seconds must be positive"],
    ["nonfinite seconds", [{ seconds: Number.NaN }], 6, "legs[0].seconds must be positive"],
    ["seconds off the fixed step", [{ seconds: 1 }, { seconds: 0.025 }], 6, "legs[1].seconds must be a whole number of fixed steps"],
    ["a negative leg speed", [{ seconds: 1 }, { seconds: 1, speedTilesPerSecond: -1 }], 6, "legs[1].speedTilesPerSecond must be nonnegative"],
    ["a nonfinite end speed", [{ seconds: 1, endSpeedTilesPerSecond: Infinity }], 6, "legs[0].endSpeedTilesPerSecond must be nonnegative"],
    ["a nonfinite instant turn", [{ seconds: 1 }, { seconds: 1, turnDegrees: Number.NaN }], 6, "legs[1].turnDegrees must be finite"],
    ["a nonfinite turn rate", [{ seconds: 1, turnRateDegreesPerSecond: Infinity }], 6, "legs[0].turnRateDegreesPerSecond must be finite"],
    ["an instant turn on the first leg", [{ seconds: 1, turnDegrees: 10 }], 6, "legs[0].turnDegrees is not allowed on the first leg"],
    ["a speed on the first leg", [{ seconds: 1, speedTilesPerSecond: 3 }], 6, "legs[0].speedTilesPerSecond is not allowed on the first leg"],
    ["no leg that moves", [{ seconds: 1 }], 0, "legs must include a leg that moves"],
    ["a turn over the deviation bound", [{ seconds: 1, turnRateDegreesPerSecond: 5000 }], 8, "legs[0].turnRateDegreesPerSecond would deviate"],
  ])("rejects %s", (_name, legs, speed, message) => {
    expect(() => check(legs, speed)).toThrow(`A path shard's ${message}`);
  });
});
