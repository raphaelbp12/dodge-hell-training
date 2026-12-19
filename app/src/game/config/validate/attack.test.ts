import { expect, test } from "vitest";
import { validateAttack } from "../data";
import { drawGroupProblem } from "./attack";
import { CATALOG_IDS, VALID_ATTACK } from "./test-support";

test("validateAttack accepts the authored spiral-shards attack", () => {
  expect(() =>
    validateAttack(VALID_ATTACK, "attacks[0]", CATALOG_IDS, new Set()),
  ).not.toThrow();
});

test("validateAttack names the phase as the scope of a repeated attack id", () => {
  // validatePhase keeps one id set per phase (sub-phases included), so the
  // message must not claim archetype-wide uniqueness.
  expect(() =>
    validateAttack(VALID_ATTACK, "attacks[1]", CATALOG_IDS, new Set([VALID_ATTACK.id])),
  ).toThrow("Authored data attacks[1].id must be unique within the phase");
});

test("validateAttack accepts the video-observation tuning source", () => {
  const attack = validateAttack(
    { ...VALID_ATTACK, tuningSource: "video-observation" },
    "attacks[0]",
    CATALOG_IDS,
    new Set(),
  );
  expect(attack.tuningSource).toBe("video-observation");
});

test("validateAttack accepts the footage-measured tuning source", () => {
  const attack = validateAttack(
    { ...VALID_ATTACK, tuningSource: "footage-measured" },
    "attacks[0]",
    CATALOG_IDS,
    new Set(),
  );
  expect(attack.tuningSource).toBe("footage-measured");
});

test("validateAttack rejects a duplicate id within the same archetype", () => {
  const seenIds = new Set(["spiral-shards"]);
  expect(() =>
    validateAttack(VALID_ATTACK, "attacks[1]", CATALOG_IDS, seenIds),
  ).toThrow(RangeError);
});

test.each([
  ["an unknown projectile", { ...VALID_ATTACK, projectile: "no-such-projectile" }],
  ["an absent tuningSource", { ...VALID_ATTACK, tuningSource: undefined }],
  ["an unapproved tuningSource", { ...VALID_ATTACK, tuningSource: "guessed" }],
  ["an unknown pattern kind", { ...VALID_ATTACK, pattern: { ...VALID_ATTACK.pattern, kind: "scatter" } }],
  ["a nonpositive arms count", { ...VALID_ATTACK, pattern: { ...VALID_ATTACK.pattern, arms: 0 } }],
  ["a fractional arms count", { ...VALID_ATTACK, pattern: { ...VALID_ATTACK.pattern, arms: 1.5 } }],
  ["a negative emitterRadiusTiles", { ...VALID_ATTACK, pattern: { ...VALID_ATTACK.pattern, emitterRadiusTiles: -1 } }],
  ["a nonfinite initialPhaseDegrees", { ...VALID_ATTACK, pattern: { ...VALID_ATTACK.pattern, initialPhaseDegrees: Number.NaN } }],
  ["a nonfinite clockwiseDegreesPerSecond", { ...VALID_ATTACK, pattern: { ...VALID_ATTACK.pattern, clockwiseDegreesPerSecond: Number.NaN } }],
  ["a fractional shotsPerBurst", { ...VALID_ATTACK, cadence: { ...VALID_ATTACK.cadence, shotsPerBurst: 1.5 } }],
  ["a nonpositive shotIntervalSeconds", { ...VALID_ATTACK, cadence: { ...VALID_ATTACK.cadence, shotIntervalSeconds: 0 } }],
  ["a nonpositive cooldownAfterLastShotSeconds", { ...VALID_ATTACK, cadence: { ...VALID_ATTACK.cadence, cooldownAfterLastShotSeconds: 0 } }],
  ["a negative initialDelaySeconds", { ...VALID_ATTACK, cadence: { ...VALID_ATTACK.cadence, initialDelaySeconds: -1 } }],
] as const)("validateAttack rejects %s", (_name, bad) => {
  expect(() =>
    validateAttack(bad, "attacks[0]", CATALOG_IDS, new Set()),
  ).toThrow(RangeError);
});

const ringAttack = (overrides: Record<string, unknown>) => ({
  ...VALID_ATTACK,
  pattern: { ...VALID_ATTACK.pattern, ...overrides },
});

test("validateAttack accepts and preserves every optional ring field", () => {
  const attack = validateAttack(
    ringAttack({
      arms: 2,
      perBurstAdvanceDegrees: 15,
      gapSectorsDegrees: [
        [350, 10],
        [100, 150],
      ],
      armSpreadDegreesPerSecond: 10,
      maxArmSpreadDegrees: 45,
    }),
    "attacks[0]",
    CATALOG_IDS,
    new Set(),
  );
  if (attack.pattern.kind !== "ring")
    throw new Error("expected a validated ring pattern");
  expect(attack.pattern.perBurstAdvanceDegrees).toBe(15);
  expect(attack.pattern.gapSectorsDegrees).toEqual([
    [350, 10],
    [100, 150],
  ]);
  expect(attack.pattern.armSpreadDegreesPerSecond).toBe(10);
  expect(attack.pattern.maxArmSpreadDegrees).toBe(45);
});

test("validateAttack accepts overlapping gaps whose union is below a full circle", () => {
  expect(() =>
    validateAttack(
      ringAttack({
        gapSectorsDegrees: [
          [0, 200],
          [100, 300],
        ],
      }),
      "attacks[0]",
      CATALOG_IDS,
      new Set(),
    ),
  ).not.toThrow();
});

test("validateAttack accepts a maximum spread just below the first arm collision", () => {
  expect(() =>
    validateAttack(
      ringAttack({
        arms: 4,
        armSpreadDegreesPerSecond: 10,
        // Four arms first coincide at 360 / (4 * 3) = 30 degrees.
        maxArmSpreadDegrees: 29.9,
      }),
      "attacks[0]",
      CATALOG_IDS,
      new Set(),
    ),
  ).not.toThrow();
});

test.each([
  ["a nonfinite perBurstAdvanceDegrees", ringAttack({ perBurstAdvanceDegrees: Number.NaN })],
  ["a non-array gapSectorsDegrees", ringAttack({ gapSectorsDegrees: 5 })],
  ["a sector that is not a pair", ringAttack({ gapSectorsDegrees: [[0]] })],
  ["a three-element sector", ringAttack({ gapSectorsDegrees: [[0, 10, 20]] })],
  ["a nonfinite sector bound", ringAttack({ gapSectorsDegrees: [[0, Number.NaN]] })],
  ["a sector of 360 degrees", ringAttack({ gapSectorsDegrees: [[0, 360]] })],
  ["total gap coverage of 360 degrees", ringAttack({ gapSectorsDegrees: [[0, 180], [180, 360]] })],
  ["an arm spread rate without a maximum", ringAttack({ armSpreadDegreesPerSecond: 10 })],
  ["a nonfinite armSpreadDegreesPerSecond", ringAttack({ armSpreadDegreesPerSecond: Number.POSITIVE_INFINITY, maxArmSpreadDegrees: 45 })],
  ["a negative maxArmSpreadDegrees", ringAttack({ armSpreadDegreesPerSecond: 10, maxArmSpreadDegrees: -1 })],
  ["a nonfinite maxArmSpreadDegrees", ringAttack({ armSpreadDegreesPerSecond: 10, maxArmSpreadDegrees: Number.NaN })],
  ["an arm spread that collides two arms", ringAttack({ arms: 4, armSpreadDegreesPerSecond: 10, maxArmSpreadDegrees: 30 })],
] as const)("validateAttack rejects %s", (_name, bad) => {
  expect(() =>
    validateAttack(bad, "attacks[0]", CATALOG_IDS, new Set()),
  ).toThrow(RangeError);
});

const VALID_SPREAD_ATTACK = {
  id: "red-stinger-spread",
  projectile: "crystal-worm-child-shard",
  tuningSource: "trainer-authored",
  pattern: {
    kind: "spread",
    shots: 3,
    arcDegrees: 24,
    aim: "player",
    emitterRadiusTiles: 0.6,
  },
  cadence: {
    shotsPerBurst: 1,
    shotIntervalSeconds: 0.2,
    cooldownAfterLastShotSeconds: 1.4,
    initialDelaySeconds: 0,
  },
};

test("validateAttack accepts a valid player-aimed spread attack", () => {
  expect(() =>
    validateAttack(VALID_SPREAD_ATTACK, "attacks[0]", CATALOG_IDS, new Set()),
  ).not.toThrow();
});

test("validateAttack accepts a valid fixed-aimed spread attack", () => {
  const fixed = {
    ...VALID_SPREAD_ATTACK,
    pattern: {
      kind: "spread",
      shots: 3,
      arcDegrees: 24,
      aim: "fixed",
      fixedBearingDegrees: 90,
      emitterRadiusTiles: 0.6,
    },
  };
  expect(() =>
    validateAttack(fixed, "attacks[0]", CATALOG_IDS, new Set()),
  ).not.toThrow();
});

test.each([
  ["a zero shots count", { ...VALID_SPREAD_ATTACK, pattern: { ...VALID_SPREAD_ATTACK.pattern, shots: 0 } }],
  ["a fractional shots count", { ...VALID_SPREAD_ATTACK, pattern: { ...VALID_SPREAD_ATTACK.pattern, shots: 1.5 } }],
  ["an arcDegrees of 360", { ...VALID_SPREAD_ATTACK, pattern: { ...VALID_SPREAD_ATTACK.pattern, arcDegrees: 360 } }],
  ["a negative arcDegrees", { ...VALID_SPREAD_ATTACK, pattern: { ...VALID_SPREAD_ATTACK.pattern, arcDegrees: -1 } }],
  ["an unknown aim", { ...VALID_SPREAD_ATTACK, pattern: { ...VALID_SPREAD_ATTACK.pattern, aim: "homing" } }],
  ["fixedBearingDegrees present with aim player", { ...VALID_SPREAD_ATTACK, pattern: { ...VALID_SPREAD_ATTACK.pattern, fixedBearingDegrees: 90 } }],
  ["fixedBearingDegrees absent with aim fixed", { ...VALID_SPREAD_ATTACK, pattern: { kind: "spread", shots: 3, arcDegrees: 24, aim: "fixed", emitterRadiusTiles: 0.6 } }],
  ["a negative emitterRadiusTiles", { ...VALID_SPREAD_ATTACK, pattern: { ...VALID_SPREAD_ATTACK.pattern, emitterRadiusTiles: -1 } }],
] as const)("validateAttack rejects a spread with %s", (_name, bad) => {
  expect(() =>
    validateAttack(bad, "attacks[0]", CATALOG_IDS, new Set()),
  ).toThrow(RangeError);
});

const ORIGINS = { positionsTiles: [{ x: -3, y: -2 }, { x: 4, y: 1 }], jitterTiles: 0.5, jitterSteps: 4 };
const authoredWith = (volleyOrigins: unknown) =>
  validateAttack({ ...VALID_ATTACK, volleyOrigins }, "attacks[0]", CATALOG_IDS, new Set());

test("validateAttack keeps authored volley origins and leaves them off otherwise", () => {
  expect(authoredWith(ORIGINS).volleyOrigins).toEqual(ORIGINS);
  expect(validateAttack(VALID_ATTACK, "attacks[0]", CATALOG_IDS, new Set())).not.toHaveProperty("volleyOrigins");
});

test.each([
  ["an empty position list", { ...ORIGINS, positionsTiles: [] }, "positionsTiles"],
  ["a non-point position", { ...ORIGINS, positionsTiles: [{ x: 1 }] }, "positionsTiles[0]"],
  ["a negative jitter", { ...ORIGINS, jitterTiles: -1 }, "jitterTiles"],
  ["zero jitter steps", { ...ORIGINS, jitterSteps: 0 }, "jitterSteps"],
  ["fractional jitter steps", { ...ORIGINS, jitterSteps: 1.5 }, "jitterSteps"],
  ["an unknown selection", { ...ORIGINS, selection: "nearest" }, "selection"],
  ["a warning on random origins", { ...ORIGINS, jitterTiles: 0, warningSeconds: 1, selection: "random" }, "warningSeconds"],
  ["a companion on ordered origins", { ...ORIGINS, companion: { chance: 0.5, stepChoices: [1] } }, "companion"],
  ["a companion chance over 1", { ...ORIGINS, selection: "random", companion: { chance: 1.5, stepChoices: [1] } }, "companion.chance"],
  ["no companion steps", { ...ORIGINS, selection: "random", companion: { chance: 0.5, stepChoices: [] } }, "companion.stepChoices"],
  ["a fractional companion step", { ...ORIGINS, selection: "random", companion: { chance: 0.5, stepChoices: [1.5] } }, "companion.stepChoices[0]"],
])("validateAttack rejects volley origins with %s", (_name, origins, field) => {
  expect(() => authoredWith(origins)).toThrow(`attacks[0].volleyOrigins.${field}`);
});

test("validateAttack keeps weighted random sets", () => {
  const sets = { ...ORIGINS, randomSets: [{ weight: 3, indices: [0] }, { weight: 1, indices: [0, 1] }] };
  expect(authoredWith(sets).volleyOrigins).toEqual(sets);
  expect(authoredWith(ORIGINS).volleyOrigins).not.toHaveProperty("randomSets");
});

test.each([
  ["no sets", { randomSets: [] }, "randomSets"],
  ["a zero weight", { randomSets: [{ weight: 0, indices: [0] }] }, "randomSets[0].weight"],
  ["an empty set", { randomSets: [{ weight: 1, indices: [] }] }, "randomSets[0].indices"],
  ["an index past the positions", { randomSets: [{ weight: 1, indices: [0, 2] }] }, "randomSets[0].indices[1]"],
  ["a selection beside the sets", { randomSets: [{ weight: 1, indices: [0] }], selection: "random" }, "selection"],
  ["a warning beside the sets", { randomSets: [{ weight: 1, indices: [0] }], jitterTiles: 0, warningSeconds: 1 }, "warningSeconds"],
  ["a companion beside the sets", { randomSets: [{ weight: 1, indices: [0] }], companion: { chance: 1, stepChoices: [1] } }, "companion"],
])("validateAttack rejects volley origins with %s", (_name, extra, field) => {
  expect(() => authoredWith({ ...ORIGINS, ...extra })).toThrow(`attacks[0].volleyOrigins.${field}`);
});

test("validateAttack keeps random origins with a companion that always fires", () => {
  const random = { ...ORIGINS, selection: "random", companion: { chance: 1, stepChoices: [1, -2] } };
  expect(authoredWith(random).volleyOrigins).toEqual(random);
});

const GROUPED = { ...ORIGINS, jitterTiles: 0, randomSets: [{ weight: 3, indices: [0] }, { weight: 1, indices: [] }], drawGroup: "corner" };
const MARKED_ATTACK = { ...VALID_ATTACK, cadence: undefined, marks: { bursts: [[0]], periodSeconds: 2.4 } };
const GROUP_MEMBER = validateAttack({ ...MARKED_ATTACK, volleyOrigins: GROUPED }, "attacks[0]", CATALOG_IDS, new Set());
/** Two attacks of one group, the second changed. */
const groupOf = (change: object = {}, origins: object = {}) => [
  GROUP_MEMBER,
  { ...GROUP_MEMBER, ...change, volleyOrigins: { ...GROUP_MEMBER.volleyOrigins!, ...origins } },
];

test("validateAttack keeps a draw group, whose sets alone may be empty", () => {
  expect(GROUP_MEMBER.volleyOrigins).toEqual(GROUPED);
  expect(Object.isFrozen(GROUP_MEMBER.volleyOrigins!.randomSets![1].indices)).toBe(true);
  expect(() => authoredWith({ ...GROUPED, drawGroup: undefined })).toThrow("randomSets[1].indices must be a nonempty array");
  expect(() => authoredWith({ ...GROUPED, drawGroup: " " })).toThrow("attacks[0].volleyOrigins.drawGroup must be a nonempty string");
  expect(() => authoredWith({ ...GROUPED, randomSets: [{ weight: 1, indices: "0" }] })).toThrow("randomSets[0].indices must be a nonempty array");
  expect(() => authoredWith({ ...GROUPED, randomSets: [{ weight: 1, indices: [2] }] })).toThrow("randomSets[0].indices[0] must index positionsTiles");
});

test("drawGroupProblem accepts a warning and its shots, silent sets, other places, stops and other groups", () => {
  expect(drawGroupProblem(groupOf())).toBeUndefined();
  expect(drawGroupProblem(groupOf({ marks: { bursts: [[1.2, 1.6]], periodSeconds: 2.4, stopAfterSeconds: 20 } }))).toBeUndefined();
  expect(drawGroupProblem(groupOf({}, { positionsTiles: [{ x: 1, y: 1 }], randomSets: [{ weight: 3, indices: [] }, { weight: 1, indices: [0] }] }))).toBeUndefined();
  expect(drawGroupProblem([...groupOf(), authoredWith(ORIGINS)], groupOf().map((attack) => ({ ...attack, volleyOrigins: { ...attack.volleyOrigins!, drawGroup: "other" } })))).toBeUndefined();
});

test.each([
  ["no random sets", 1, groupOf({}, { randomSets: undefined }), "needs randomSets"],
  ["a jitter", 1, groupOf({}, { jitterTiles: 0.5 }), "needs jitterTiles 0"],
  ["a cadence", 1, groupOf({ cadence: VALID_ATTACK.cadence, marks: undefined }), "needs an attack timed by marks"],
  ["one attack", 0, groupOf().slice(0, 1), "is used by one attack only"],
  ["a set missing", 1, groupOf({}, { randomSets: GROUPED.randomSets.slice(0, 1) }), "needs the same number of randomSets with the same weights"],
  ["another weight", 1, groupOf({}, { randomSets: [GROUPED.randomSets[0], { weight: 2, indices: [1] }] }), "needs the same number of randomSets with the same weights"],
  ["another period", 1, groupOf({ marks: { bursts: [[0]], periodSeconds: 2 } }), "needs the same marks.periodSeconds and the same number of bursts"],
  ["another burst count", 1, groupOf({ marks: { bursts: [[0], [1]], periodSeconds: 2.4 } }), "needs the same marks.periodSeconds and the same number of bursts"],
])("drawGroupProblem reports a group with %s", (_name, index, attacks, reason) => {
  expect(drawGroupProblem(attacks)).toEqual({ index, reason: expect.stringContaining(reason) });
});

test("drawGroupProblem reports a sub-phase that reuses a name of its phase", () => {
  expect(drawGroupProblem(groupOf(), groupOf())).toEqual({ index: 0, reason: expect.stringContaining("already used by the phase's own attacks") });
});

const ONE_SHOT = { ...VALID_ATTACK, pattern: { ...VALID_ATTACK.pattern, arms: 1 } };
const gated = (extra: object) => () => validateAttack({ ...ONE_SHOT, playerWithinDegrees: 25, ...extra }, "attacks[0]", CATALOG_IDS, new Set());

test("validateAttack keeps the player gate of a cadence that fires one shot", () => {
  expect(gated({})()).toMatchObject({ playerWithinDegrees: 25 });
  expect(validateAttack(ONE_SHOT, "attacks[0]", CATALOG_IDS, new Set())).not.toHaveProperty("playerWithinDegrees");
});

test.each([
  ["no angle", { playerWithinDegrees: 0 }, "must be positive"],
  ["half a turn", { playerWithinDegrees: 180 }, "must be below 180"],
  ["marks", { cadence: undefined, marks: { bursts: [[0]] } }, "needs a cadence with bursts"],
  ["random attempts", { cadence: { kind: "probabilistic", initialDelaySeconds: 0, attemptEverySeconds: 1, successChance: 0.5, shotDelaySeconds: 0.5 } }, "needs a cadence with bursts"],
  ["origins of its own", { volleyOrigins: ORIGINS }, "cannot be used with volleyOrigins"],
])("validateAttack rejects a player gate with %s", (_name, extra, reason) => {
  expect(gated(extra)).toThrow(`attacks[0].playerWithinDegrees ${reason}`);
});

test("neverRepeats is kept as true only, and only with a drawGroup", () => {
  const never = { ...GROUPED, randomSets: [{ weight: 1, indices: [0] }, { weight: 1, indices: [0] }], neverRepeats: true };
  expect(authoredWith(never).volleyOrigins).toEqual(never);
  expect(authoredWith(GROUPED).volleyOrigins).not.toHaveProperty("neverRepeats");
  expect(() => authoredWith({ ...never, neverRepeats: false })).toThrow("volleyOrigins.neverRepeats must be true");
  expect(() => authoredWith({ ...never, drawGroup: undefined })).toThrow("volleyOrigins.neverRepeats needs a drawGroup");
});

test("drawGroupProblem needs neverRepeats alike on every attack of a group and at least two sets", () => {
  const two = [{ weight: 1, indices: [0] }, { weight: 1, indices: [1] }];
  const never = { randomSets: two, neverRepeats: true as const };
  const member = { ...GROUP_MEMBER, volleyOrigins: { ...GROUP_MEMBER.volleyOrigins!, ...never } };
  expect(drawGroupProblem([member, member])).toBeUndefined();
  expect(drawGroupProblem([member, { ...member, volleyOrigins: { ...member.volleyOrigins, neverRepeats: undefined } }])).toEqual({
    index: 1,
    reason: expect.stringContaining("neverRepeats on every attack or on none"),
  });
  const one = { ...member, volleyOrigins: { ...member.volleyOrigins, randomSets: [two[0]] } };
  expect(drawGroupProblem([one, one])).toEqual({ index: 0, reason: expect.stringContaining("at least two randomSets") });
});
