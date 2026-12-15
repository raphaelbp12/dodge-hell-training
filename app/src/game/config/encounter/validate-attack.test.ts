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
