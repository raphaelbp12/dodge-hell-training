import { describe, expect, test } from "vitest";
import { MAXIMUM_PATH_DEVIATION_TILES, turningDeviationTiles, validateProjectile, validateProjectiles, wavyDeviationTiles } from "../data";
import { type Json, expectRejectedAt } from "./test-support";

// ------------------------------------------------------------ projectile maths

describe("path deviation", () => {
  test("wavyDeviationTiles follows 0.5 * amplitude * (2 pi f)^2 * step^2", () => {
    const expected = 0.5 * 0.8 * (2 * Math.PI) ** 2 * (1 / 60) ** 2;
    expect(wavyDeviationTiles(0.8, 1, 1 / 60)).toBeCloseTo(expected, 12);
  });

  /** Walks a few ulps around `guess` until `measure` equals `target` exactly. */
  function exactInput(
    measure: (input: number) => number,
    guess: number,
    target: number,
  ): number | undefined {
    for (let k = -64; k <= 64; k++) {
      const candidate = guess * (1 + k * Number.EPSILON);
      if (measure(candidate) === target) return candidate;
    }
    return undefined;
  }

  const bullet = (motion: Json, speed = 8) => ({
    source: "s",
    damageHp: 1,
    speedTilesPerSecond: speed,
    armorPiercing: false,
    conditions: [],
    body: { shape: "beveled-octagon", widthTiles: 1, heightTiles: 1 },
    expiration: "e",
    hitPolicy: "h",
    motion,
  });

  test("a turning path at exactly the bound is accepted", () => {
    const rate = exactInput(
      (value) => turningDeviationTiles(8, value, 1),
      (MAXIMUM_PATH_DEVIATION_TILES * 180) / Math.PI,
      MAXIMUM_PATH_DEVIATION_TILES,
    );
    expect(rate).toBeDefined();
    expect(() =>
      validateProjectile(
        bullet({ kind: "turning", rangeTiles: 5, turnRateDegreesPerSecond: rate }),
        "p",
        1,
      ),
    ).not.toThrow();
  });

  test("a wavy path at exactly the bound is accepted", () => {
    const amplitude = exactInput(
      (value) => wavyDeviationTiles(value, 1, 1),
      (2 * MAXIMUM_PATH_DEVIATION_TILES) / (2 * Math.PI) ** 2,
      MAXIMUM_PATH_DEVIATION_TILES,
    );
    expect(amplitude).toBeDefined();
    expect(() =>
      validateProjectile(
        bullet({ kind: "wavy", rangeTiles: 5, amplitudeTiles: amplitude, frequencyHz: 1 }),
        "p",
        1,
      ),
    ).not.toThrow();
  });

  test("a path beyond the bound is rejected at the motion field", () => {
    expectRejectedAt(
      () =>
        validateProjectile(
          bullet({ kind: "turning", rangeTiles: 5, turnRateDegreesPerSecond: 70 }),
          "p",
          1,
        ),
      "projectiles.projectiles.p.motion.turnRateDegreesPerSecond",
    );
    expectRejectedAt(
      () =>
        validateProjectile(
          bullet({ kind: "wavy", rangeTiles: 5, amplitudeTiles: 0.8, frequencyHz: 1 }),
          "p",
          1,
        ),
      "projectiles.projectiles.p.motion.amplitudeTiles",
    );
  });
});

// ------------------------------------------------------------------ projectiles

describe("validateProjectile", () => {
  const base = {
    source: "s",
    damageHp: 1,
    speedTilesPerSecond: 8,
    armorPiercing: false,
    conditions: [],
    expiration: "e",
    hitPolicy: "h",
    motion: { kind: "linear", rangeTiles: 5 },
  };

  const withBody = {
    ...base,
    body: { shape: "beveled-octagon", widthTiles: 1, heightTiles: 1 },
  };

  const path = "projectiles.projectiles.p";

  test("keeps the appearance name only when one is authored", () => {
    const ids = new Set(["look"]);
    const looked = validateProjectile({ ...base, appearance: "look" }, "p", 1 / 60, ids);
    expect(looked.appearance).toBe("look");
    expect(looked).not.toHaveProperty("body");
    const bodied = validateProjectile(withBody, "p", 1 / 60, ids);
    expect(bodied).not.toHaveProperty("appearance");
    expect(bodied.body).toBeDefined();
  });

  test("rejects an unknown type at the type field", () => {
    expectRejectedAt(
      () => validateProjectile({ ...withBody, type: "banana" }, "p", 1 / 60),
      `${path}.type`,
    );
  });

  test("returns the exact motion for linear and boomerang", () => {
    // A bomb has no motion, so narrow the validated projectile before reading it.
    const motionOf = (projectile: ReturnType<typeof validateProjectile>) =>
      "motion" in projectile ? projectile.motion : undefined;
    expect(motionOf(validateProjectile(withBody, "p", 1 / 60))).toEqual({
      kind: "linear",
      rangeTiles: 5,
    });
    const boomerang = { kind: "boomerang", reversalAgeSeconds: 1, lifetimeSeconds: 2 };
    expect(motionOf(validateProjectile({ ...withBody, motion: boomerang }, "p", 1 / 60))).toEqual(
      boomerang,
    );
  });

  test("rejects an unknown motion kind at the kind field", () => {
    expectRejectedAt(
      () => validateProjectile({ ...withBody, motion: { kind: "bogus" } }, "p", 1 / 60),
      `${path}.motion.kind`,
    );
  });

  test("rejects an empty catalogue at the catalogue path", () => {
    expectRejectedAt(
      () => validateProjectiles({ projectiles: {} }, 1 / 60),
      "projectiles.projectiles",
    );
  });
});
