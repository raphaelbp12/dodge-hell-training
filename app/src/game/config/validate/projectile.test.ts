import { expect, test } from "vitest";
import { turningDeviationTiles, validateProjectile, validateProjectiles, wavyDeviationTiles } from "../data";

const TEST_STEP_SECONDS = 1 / 60;

const VALID_PROJECTILE = {
  source: "docs/mechanics.md approved v3 tuning",
  damageHp: 160,
  speedTilesPerSecond: 8,
  armorPiercing: false,
  conditions: [],
  body: { shape: "shard-hexagon", widthTiles: 1.45, heightTiles: 0.65 },
  expiration: "lifetime-only",
  hitPolicy: "once-per-shard",
  motion: { kind: "boomerang", reversalAgeSeconds: 1.5, lifetimeSeconds: 3 },
};

test("validateProjectile accepts a valid boomerang entry", () => {
  expect(() =>
    validateProjectile(VALID_PROJECTILE, "shard", TEST_STEP_SECONDS),
  ).not.toThrow();
});

test.each([
  ["missing motion kind", { ...VALID_PROJECTILE, motion: { ...VALID_PROJECTILE.motion, kind: "nonsense" } }],
  ["nonpositive reversalAgeSeconds", { ...VALID_PROJECTILE, motion: { ...VALID_PROJECTILE.motion, reversalAgeSeconds: 0 } }],
  ["nonpositive lifetimeSeconds", { ...VALID_PROJECTILE, motion: { ...VALID_PROJECTILE.motion, lifetimeSeconds: 0 } }],
  ["reversal at or beyond lifetime", { ...VALID_PROJECTILE, motion: { ...VALID_PROJECTILE.motion, reversalAgeSeconds: 3, lifetimeSeconds: 3 } }],
  ["negative damageHp", { ...VALID_PROJECTILE, damageHp: -1 }],
  ["nonpositive speedTilesPerSecond", { ...VALID_PROJECTILE, speedTilesPerSecond: 0 }],
  ["non-boolean armorPiercing", { ...VALID_PROJECTILE, armorPiercing: "no" }],
  ["non-array conditions", { ...VALID_PROJECTILE, conditions: {} }],
  ["missing body", { ...VALID_PROJECTILE, body: undefined }],
  ["empty expiration", { ...VALID_PROJECTILE, expiration: "" }],
  ["empty hitPolicy", { ...VALID_PROJECTILE, hitPolicy: "" }],
  ["missing source", { ...VALID_PROJECTILE, source: "" }],
] as const)("validateProjectile rejects %s", (_name, bad) => {
  expect(() => validateProjectile(bad, "shard", TEST_STEP_SECONDS)).toThrow(
    RangeError,
  );
});

test.each([
  ["an unknown key", [{ key: "stunned", seconds: 1 }]],
  ["a duplicate key", [{ key: "slowed", seconds: 1 }, { key: "slowed", seconds: 2 }]],
  ["a zero duration", [{ key: "slowed", seconds: 0 }]],
  ["a negative duration", [{ key: "slowed", seconds: -1 }]],
  ["a non-object entry", ["slowed"]],
  ["a nonfinite duration", [{ key: "slowed", seconds: Number.NaN }]],
] as const)("validateProjectile rejects %s in conditions", (_name, conditions) => {
  expect(() =>
    validateProjectile(
      { ...VALID_PROJECTILE, conditions },
      "condition-shard",
      TEST_STEP_SECONDS,
    ),
  ).toThrow(RangeError);
});

test("validateProjectiles rejects an empty catalog", () => {
  expect(() =>
    validateProjectiles({ projectiles: {} }, TEST_STEP_SECONDS),
  ).toThrow(RangeError);
});

const VALID_LINEAR_PROJECTILE = {
  ...VALID_PROJECTILE,
  motion: { kind: "linear", rangeTiles: 9.5 },
};

test("validateProjectile accepts a valid linear entry", () => {
  expect(() =>
    validateProjectile(VALID_LINEAR_PROJECTILE, "linear-shard", TEST_STEP_SECONDS),
  ).not.toThrow();
});

test.each([
  ["nonpositive rangeTiles", { ...VALID_LINEAR_PROJECTILE, motion: { kind: "linear", rangeTiles: 0 } }],
  ["missing rangeTiles", { ...VALID_LINEAR_PROJECTILE, motion: { kind: "linear" } }],
  ["authored lifetimeSeconds on linear", { ...VALID_LINEAR_PROJECTILE, motion: { kind: "linear", rangeTiles: 9.5, lifetimeSeconds: 3 } }],
  ["authored reversalAgeSeconds on linear", { ...VALID_LINEAR_PROJECTILE, motion: { kind: "linear", rangeTiles: 9.5, reversalAgeSeconds: 1.5 } }],
  ["unknown motion kind", { ...VALID_PROJECTILE, motion: { kind: "spiral" } }],
] as const)("validateProjectile rejects %s", (_name, bad) => {
  expect(() =>
    validateProjectile(bad, "linear-shard", TEST_STEP_SECONDS),
  ).toThrow(RangeError);
});

const VALID_TURNING_PROJECTILE = {
  ...VALID_PROJECTILE,
  motion: { kind: "turning", rangeTiles: 9.5, turnRateDegreesPerSecond: 70 },
};

const VALID_WAVY_PROJECTILE = {
  ...VALID_PROJECTILE,
  motion: { kind: "wavy", rangeTiles: 9.5, amplitudeTiles: 0.8, frequencyHz: 1 },
};

test("the derived path deviation matches the source's worst-case figures", () => {
  // Source's most extreme authored values: speed 8, turn rate 70 deg/s.
  expect(turningDeviationTiles(8, 70, TEST_STEP_SECONDS)).toBeCloseTo(
    0.00034,
    5,
  );
  // Source's values: amplitude 0.8 tiles, frequency 1 Hz.
  expect(wavyDeviationTiles(0.8, 1, TEST_STEP_SECONDS)).toBeCloseTo(0.0044, 4);
});

test("validateProjectile accepts the source's most extreme authored turning and wavy values", () => {
  expect(() =>
    validateProjectile(VALID_TURNING_PROJECTILE, "turning-shard", TEST_STEP_SECONDS),
  ).not.toThrow();
  expect(() =>
    validateProjectile(VALID_WAVY_PROJECTILE, "wavy-shard", TEST_STEP_SECONDS),
  ).not.toThrow();
});

test.each([
  ["nonzero sign flip still valid", -70],
])("validateProjectile accepts a signed turnRateDegreesPerSecond of %s", (_label, turnRateDegreesPerSecond) => {
  expect(() =>
    validateProjectile(
      { ...VALID_TURNING_PROJECTILE, motion: { ...VALID_TURNING_PROJECTILE.motion, turnRateDegreesPerSecond } },
      "turning-shard",
      TEST_STEP_SECONDS,
    ),
  ).not.toThrow();
});

test.each([
  ["zero turnRateDegreesPerSecond", { ...VALID_TURNING_PROJECTILE, motion: { ...VALID_TURNING_PROJECTILE.motion, turnRateDegreesPerSecond: 0 } }],
  ["nonfinite turnRateDegreesPerSecond", { ...VALID_TURNING_PROJECTILE, motion: { ...VALID_TURNING_PROJECTILE.motion, turnRateDegreesPerSecond: Number.NaN } }],
  ["a turn rate exceeding the path-deviation tolerance", { ...VALID_TURNING_PROJECTILE, speedTilesPerSecond: 8, motion: { ...VALID_TURNING_PROJECTILE.motion, turnRateDegreesPerSecond: 7000 } }],
  ["nonpositive amplitudeTiles", { ...VALID_WAVY_PROJECTILE, motion: { ...VALID_WAVY_PROJECTILE.motion, amplitudeTiles: 0 } }],
  ["nonpositive frequencyHz", { ...VALID_WAVY_PROJECTILE, motion: { ...VALID_WAVY_PROJECTILE.motion, frequencyHz: 0 } }],
  ["a wave exceeding the path-deviation tolerance", { ...VALID_WAVY_PROJECTILE, motion: { ...VALID_WAVY_PROJECTILE.motion, amplitudeTiles: 50 } }],
] as const)("validateProjectile rejects %s", (_name, bad) => {
  expect(() =>
    validateProjectile(bad, "curved-shard", TEST_STEP_SECONDS),
  ).toThrow(RangeError);
});

const { speedTilesPerSecond: _speed, motion: _motion, ...VALID_BOMB_BASE } =
  VALID_PROJECTILE;

const VALID_BOMB = {
  ...VALID_BOMB_BASE,
  type: "bomb",
  rangeTiles: 1.8,
  travelSeconds: 0.6,
  detonationRadiusTiles: 2,
};

test("validateProjectile accepts a valid bomb entry", () => {
  expect(
    validateProjectile(VALID_BOMB, "bomb", TEST_STEP_SECONDS),
  ).toMatchObject({
    type: "bomb",
    rangeTiles: 1.8,
    travelSeconds: 0.6,
    detonationRadiusTiles: 2,
  });
});

test("a bomb with rangeTiles 0 validates: it detonates on its shooter", () => {
  expect(
    validateProjectile({ ...VALID_BOMB, rangeTiles: 0 }, "bomb", TEST_STEP_SECONDS),
  ).toMatchObject({ type: "bomb", rangeTiles: 0 });
});

test("an entry without type validates as a bullet", () => {
  expect(
    validateProjectile(VALID_PROJECTILE, "shard", TEST_STEP_SECONDS),
  ).toMatchObject({ type: "bullet" });
});

test.each([
  ["a speedTilesPerSecond", { ...VALID_BOMB, speedTilesPerSecond: 3 }],
  ["a motion", { ...VALID_BOMB, motion: VALID_PROJECTILE.motion }],
  ["an unknown type", { ...VALID_BOMB, type: "mine" }],
  ["a negative rangeTiles", { ...VALID_BOMB, rangeTiles: -1 }],
  ["a nonpositive travelSeconds", { ...VALID_BOMB, travelSeconds: 0 }],
  ["a nonpositive detonationRadiusTiles", { ...VALID_BOMB, detonationRadiusTiles: 0 }],
  ["a missing rangeTiles", { ...VALID_BOMB, rangeTiles: undefined }],
  ["a lob motion on a bullet", { ...VALID_PROJECTILE, motion: { kind: "lob", travelSeconds: 1.2, detonationRadiusTiles: 2 } }],
  ["a bomb field on a bullet", { ...VALID_PROJECTILE, detonationRadiusTiles: 2 }],
] as const)("validateProjectile rejects %s", (_name, bad) => {
  expect(() =>
    validateProjectile(bad, "bomb", TEST_STEP_SECONDS),
  ).toThrow(RangeError);
});

test("validateProjectile requires a body, an appearance or both", () => {
  const withBoth = {
    ...VALID_PROJECTILE,
    appearance: "red-stinger-small",
  };
  const withNeither = { ...VALID_PROJECTILE };
  delete (withNeither as { body?: unknown }).body;
  expect(
    validateProjectile(withBoth, "test", TEST_STEP_SECONDS, new Set(["red-stinger-small"])).appearance,
  ).toBe("red-stinger-small");
  expect(() =>
    validateProjectile(withNeither, "test", TEST_STEP_SECONDS, new Set()),
  ).toThrow(/a body, an appearance or both/);
  const missingAppearance: Record<string, unknown> = {
    ...VALID_PROJECTILE,
    appearance: "missing",
  };
  delete missingAppearance.body;
  expect(() =>
    validateProjectile(
      missingAppearance,
      "test",
      TEST_STEP_SECONDS,
      new Set(["red-stinger-small"]),
    ),
  ).toThrow(/defined appearance/);
});

const VALID_ACCELERATING_PROJECTILE = {
  ...VALID_PROJECTILE,
  speedTilesPerSecond: 4,
  motion: {
    kind: "accelerating",
    rangeTiles: 16,
    delaySeconds: 0.6,
    accelerationTilesPerSecondSquared: 5,
    finalSpeedTilesPerSecond: 8,
  },
};

test("validateProjectile accepts an accelerating entry", () => {
  expect(
    (validateProjectile(VALID_ACCELERATING_PROJECTILE, "acc", TEST_STEP_SECONDS) as { motion: unknown }).motion,
  ).toEqual(VALID_ACCELERATING_PROJECTILE.motion);
  expect(() =>
    validateProjectile(
      { ...VALID_ACCELERATING_PROJECTILE, motion: { ...VALID_ACCELERATING_PROJECTILE.motion, delaySeconds: 0 } },
      "acc",
      TEST_STEP_SECONDS,
    ),
  ).not.toThrow();
});

test("only a bullet that speeds up by itself or is staged may start from rest", () => {
  const atRest = (entry: object) => () => validateProjectile({ ...entry, speedTilesPerSecond: 0 }, "rest", TEST_STEP_SECONDS);
  expect(atRest(VALID_ACCELERATING_PROJECTILE)).not.toThrow();
  expect(atRest(VALID_PROJECTILE)).toThrow(/speedTilesPerSecond must be positive/);
  expect(() =>
    validateProjectile({ ...VALID_ACCELERATING_PROJECTILE, speedTilesPerSecond: -1 }, "rest", TEST_STEP_SECONDS),
  ).toThrow(/speedTilesPerSecond must be/);
});

test.each([
  ["rangeTiles", 0, /motion\.rangeTiles must be positive/],
  ["delaySeconds", -0.1, /motion\.delaySeconds must be zero or more/],
  ["accelerationTilesPerSecondSquared", 0, /motion\.accelerationTilesPerSecondSquared must be positive/],
  ["finalSpeedTilesPerSecond", 0, /motion\.finalSpeedTilesPerSecond must be positive/],
  ["finalSpeedTilesPerSecond", 4, /motion\.finalSpeedTilesPerSecond must differ from speedTilesPerSecond/],
  ["lifetimeSeconds", 3, /motion\.lifetimeSeconds must not be authored on a accelerating projectile/],
])("validateProjectile rejects an accelerating %s of %s", (field, value, message) => {
  expect(() =>
    validateProjectile(
      { ...VALID_ACCELERATING_PROJECTILE, motion: { ...VALID_ACCELERATING_PROJECTILE.motion, [field]: value } },
      "acc",
      TEST_STEP_SECONDS,
    ),
  ).toThrow(message);
});

const TURNTABLE_LEGS = [
  { seconds: 0.5 },
  { seconds: 6, turnDegrees: 90, speedTilesPerSecond: 2.0944, turnRateDegreesPerSecond: 40 },
];
const pathProjectile = (legs: unknown, speedTilesPerSecond = 6, motion: object = {}) => ({
  ...VALID_PROJECTILE,
  speedTilesPerSecond,
  motion: { kind: "path", legs, ...motion },
});
const validatePath = (...args: Parameters<typeof pathProjectile>) =>
  validateProjectile(pathProjectile(...args), "path", TEST_STEP_SECONDS);

test.each([
  ["the turntable legs", TURNTABLE_LEGS, 6],
  ["one leg", [{ seconds: 1 }], 6],
  ["a bullet speed of 0 with a moving second leg", [{ seconds: 1 }, { seconds: 1, speedTilesPerSecond: 2 }], 0],
  ["a bullet speed of 0 that speeds up in its first leg", [{ seconds: 1, endSpeedTilesPerSecond: 2 }], 0],
  ["a negative turn rate", [{ seconds: 1, turnRateDegreesPerSecond: -40 }], 6],
  ["a turn just inside the deviation bound", [{ seconds: 1, turnRateDegreesPerSecond: 4000 }], 8],
])("validateProjectile accepts a path with %s", (_name, legs, speed) => {
  const projectile = validatePath(legs, speed);
  expect(projectile.type === "bullet" && projectile.motion.kind).toBe("path");
});

test("validateProjectile keeps the legs as authored", () => {
  const projectile = validatePath(TURNTABLE_LEGS);
  expect(projectile.type === "bullet" && projectile.motion).toEqual({ kind: "path", legs: TURNTABLE_LEGS });
});

test.each([
  ["no legs", undefined, 6, /motion\.legs must be an array/],
  ["an object for legs", {}, 6, /motion\.legs must be an array/],
  ["an empty list", [], 6, /motion\.legs must not be empty/],
  ["a leg that is not an object", [{ seconds: 1 }, 3], 6, /motion\.legs\[1\] must be an object/],
  ["no seconds", [{}], 6, /motion\.legs\[0\]\.seconds must be a finite number/],
  ["zero seconds", [{ seconds: 0 }], 6, /motion\.legs\[0\]\.seconds must be positive/],
  ["negative seconds", [{ seconds: 1 }, { seconds: -1 }], 6, /motion\.legs\[1\]\.seconds must be positive/],
  ["a leg that is not a whole number of steps", [{ seconds: 0.025 }], 6, /motion\.legs\[0\]\.seconds must be a whole number of fixed steps/],
  ["a negative leg speed", [{ seconds: 1 }, { seconds: 1, speedTilesPerSecond: -1 }], 6, /motion\.legs\[1\]\.speedTilesPerSecond must be nonnegative/],
  ["a negative end speed", [{ seconds: 1, endSpeedTilesPerSecond: -1 }], 6, /motion\.legs\[0\]\.endSpeedTilesPerSecond must be nonnegative/],
  ["an infinite instant turn", [{ seconds: 1 }, { seconds: 1, turnDegrees: Infinity }], 6, /motion\.legs\[1\]\.turnDegrees must be a finite number/],
  ["a text turn rate", [{ seconds: 1, turnRateDegreesPerSecond: "fast" }], 6, /motion\.legs\[0\]\.turnRateDegreesPerSecond must be a finite number/],
  ["an instant turn on the first leg", [{ seconds: 1, turnDegrees: 0 }], 6, /motion\.legs\[0\]\.turnDegrees is not allowed on the first leg/],
  ["a speed on the first leg", [{ seconds: 1, speedTilesPerSecond: 0 }], 6, /motion\.legs\[0\]\.speedTilesPerSecond is not allowed on the first leg/],
  ["no leg that moves", [{ seconds: 1 }, { seconds: 1, speedTilesPerSecond: 0 }], 0, /motion\.legs must include a leg that moves/],
  ["a turn over the deviation bound", [{ seconds: 1 }, { seconds: 1, turnRateDegreesPerSecond: 5000 }], 8, /legs\[1\]\.turnRateDegreesPerSecond would deviate .* over the 0\.02-tile bound/],
  ["a bound broken only by the end speed", [{ seconds: 1 }, { seconds: 1, speedTilesPerSecond: 0, endSpeedTilesPerSecond: 8, turnRateDegreesPerSecond: 5000 }], 8, /legs\[1\]\.turnRateDegreesPerSecond would deviate/],
  ["a bound broken only by the start speed", [{ seconds: 1, endSpeedTilesPerSecond: 0, turnRateDegreesPerSecond: 5000 }], 8, /legs\[0\]\.turnRateDegreesPerSecond would deviate/],
])("validateProjectile rejects a path with %s", (_name, legs, speed, message) => {
  expect(() => validatePath(legs, speed)).toThrow(message);
});

test.each([
  ["rangeTiles", 5, /motion\.rangeTiles must not be authored on a path projectile/],
  ["reversalAgeSeconds", 1, /motion\.reversalAgeSeconds must not be authored on a path projectile/],
  ["lifetimeSeconds", 3, /motion\.lifetimeSeconds must not be authored on a path projectile/],
])("validateProjectile rejects %s on a path", (field, value, message) => {
  expect(() => validatePath(TURNTABLE_LEGS, 6, { [field]: value })).toThrow(message);
});

test("validateProjectile rejects a negative bullet speed on a path", () => {
  expect(() => validatePath(TURNTABLE_LEGS, -1)).toThrow(/speedTilesPerSecond must be nonnegative/);
});

test("validateProjectile names path among the kinds it accepts", () => {
  expect(() => validateProjectile({ ...VALID_PROJECTILE, motion: { kind: "bent" } }, "x", TEST_STEP_SECONDS)).toThrow(/or "path"/);
});

const { body: _body, ...BODYLESS_PROJECTILE } = VALID_PROJECTILE;
const POINT_PROJECTILE = { ...BODYLESS_PROJECTILE, motion: { kind: "linear", rangeTiles: 4 }, hitSquareHalfTiles: 0.5 };

test("validateProjectile accepts a point shot with a square or a circle, with no body and no appearance", () => {
  expect(validateProjectile(POINT_PROJECTILE, "shard", TEST_STEP_SECONDS)).toMatchObject({ hitSquareHalfTiles: 0.5 });
  expect(validateProjectile({ ...POINT_PROJECTILE, hitSquareHalfTiles: 2 }, "shard", TEST_STEP_SECONDS)).toMatchObject({ hitSquareHalfTiles: 2 });
  const { hitSquareHalfTiles: _half, ...noSquare } = POINT_PROJECTILE;
  expect(validateProjectile({ ...noSquare, hitCircleRadiusTiles: 0.8 }, "shard", TEST_STEP_SECONDS)).toMatchObject({ hitCircleRadiusTiles: 0.8 });
});

test.each([
  ["a zero square", { hitSquareHalfTiles: 0 }, "p.hitSquareHalfTiles"],
  ["a square over 2", { hitSquareHalfTiles: 2.01 }, "hitSquareHalfTiles must be at most 2"],
  ["a body", { body: { shape: "rectangle", widthTiles: 1, heightTiles: 1 } }, "body must not be authored with hitSquareHalfTiles"],
  ["both fields", { hitCircleRadiusTiles: 0.8 }, "hitCircleRadiusTiles must not be authored with hitSquareHalfTiles"],
  ["a circle over 2", { hitSquareHalfTiles: undefined, hitCircleRadiusTiles: 2.5 }, "hitCircleRadiusTiles must be at most 2"],
  ["a staged motion", { motion: { kind: "staged", firstStageSeconds: 1, nextProjectileId: "q" } }, "hitSquareHalfTiles must not be authored on a staged projectile"],
  ["a bomb", { type: "bomb", speedTilesPerSecond: undefined, motion: undefined }, "bomb"],
])("validateProjectile rejects a point shot with %s", (_name, extra, message) => {
  const entry = Object.fromEntries(Object.entries({ ...POINT_PROJECTILE, ...extra }).filter(([, value]) => value !== undefined));
  expect(() => validateProjectile(entry, "p", TEST_STEP_SECONDS)).toThrow(message);
});

test("validateProjectile still needs a body or an appearance when a shot has no area", () => {
  const { hitSquareHalfTiles: _half, ...none } = POINT_PROJECTILE;
  expect(() => validateProjectile(none, "p", TEST_STEP_SECONDS)).toThrow("must define a body, an appearance or both");
});

test.each([
  { kind: "linear", rangeTiles: 6 },
  { kind: "accelerating", delaySeconds: 0, accelerationTilesPerSecondSquared: 1, finalSpeedTilesPerSecond: 2, rangeTiles: 3 },
  { kind: "turning", delaySeconds: 0, accelerationTilesPerSecondSquared: 1, finalSpeedTilesPerSecond: 2, rangeTiles: 3, turnRateDegreesPerSecond: 10 },
])("validateProjectile rejects an authored motion spin on a $kind shot and names the appearance", (motion) => {
  expect(() =>
    validateProjectile({ ...VALID_PROJECTILE, motion: { ...motion, spinDegreesPerSecond: 240 } }, "spin", TEST_STEP_SECONDS),
  ).toThrow(/motion\.spinDegreesPerSecond.*spinDegreesPerSecond on the appearance/);
});
