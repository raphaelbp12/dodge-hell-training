import { describe, expect, test } from "vitest";
import { validateAttack } from "../data";
import { type Json, expectRejectedAt } from "./test-support";

// --------------------------------------------------------------------- attacks

describe("validateAttack", () => {
  const ids = new Set(["proj"]);

  const cadence = {
    shotsPerBurst: 1,
    shotIntervalSeconds: 1,
    cooldownAfterLastShotSeconds: 1,
    initialDelaySeconds: 0,
  };

  const ring = (extra: Json = {}) => ({
    kind: "ring",
    arms: 3,
    emitterRadiusTiles: 0,
    initialPhaseDegrees: 0,
    clockwiseDegreesPerSecond: 0,
    ...extra,
  });

  const attack = (pattern: Json, id = "a") => ({
    id,
    projectile: "proj",
    tuningSource: "approved-v3",
    pattern,
    cadence,
  });

  const run = (pattern: Json) => () =>
    validateAttack(attack(pattern), "atk", ids, new Set<string>());

  test("rejects a repeated attack id sharing one seen set", () => {
    const seen = new Set<string>();
    validateAttack(attack(ring()), "atk", ids, seen);
    expectRejectedAt(() => validateAttack(attack(ring()), "atk2", ids, seen), "atk2.id");
  });

  test("rejects an unknown pattern kind at the kind field", () => {
    expectRejectedAt(run({ kind: "bogus" }), "atk.pattern.kind");
  });

  test("rejects an unknown inner arm kind at the arm's kind field", () => {
    expectRejectedAt(
      run(ring({ armPattern: { kind: "bogus" } })),
      "atk.pattern.armPattern.kind",
    );
  });

  test("rejects a 360 degree gap sector at the sector itself", () => {
    expectRejectedAt(
      run(ring({ gapSectorsDegrees: [[0, 360]] })),
      "atk.pattern.gapSectorsDegrees[0]",
    );
  });

  test("handles the arm-spread extensions precisely", () => {
    const zeroRate = validateAttack(
      attack(ring({ armSpreadDegreesPerSecond: 0 })),
      "atk",
      ids,
      new Set(),
    );
    expect(zeroRate.pattern).toHaveProperty("armSpreadDegreesPerSecond", 0);
    expect(zeroRate.pattern).not.toHaveProperty("maxArmSpreadDegrees");

    const plain = validateAttack(attack(ring()), "atk", ids, new Set());
    expect(plain.pattern).not.toHaveProperty("armSpreadDegreesPerSecond");
    expect(plain.pattern).not.toHaveProperty("maxArmSpreadDegrees");

    const zeroMax = validateAttack(
      attack(ring({ maxArmSpreadDegrees: 0 })),
      "atk",
      ids,
      new Set(),
    );
    expect(zeroMax.pattern).toHaveProperty("maxArmSpreadDegrees", 0);

    expectRejectedAt(
      run(ring({ maxArmSpreadDegrees: -1 })),
      "atk.pattern.maxArmSpreadDegrees",
    );
    expectRejectedAt(
      run(ring({ armSpreadDegreesPerSecond: 5 })),
      "atk.pattern.maxArmSpreadDegrees",
    );
    // A one-arm ring has no collision limit; a three-arm ring caps at 60.
    expect(() => run(ring({ arms: 1, maxArmSpreadDegrees: 1000 }))()).not.toThrow();
    expectRejectedAt(
      run(ring({ maxArmSpreadDegrees: 60 })),
      "atk.pattern.maxArmSpreadDegrees",
    );
    expect(() => run(ring({ maxArmSpreadDegrees: 59 }))()).not.toThrow();
  });
});
