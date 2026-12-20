import { expect, test } from "vitest";
import { resolveChallengeEntry } from "../config/challenge-entry";
import { DEFAULT_ENCOUNTER_ID, ENCOUNTER_CONFIGS } from "../config/encounter";
import type { SimulationInput } from "../models";
import {
  isChallengeReplay,
  ReplayPlayer,
  ReplayRecorder,
  replaySetupOf,
  validateAnyReplayFile,
  validateReplayFile,
  type ReplayFile,
} from "./replay";
import { IDLE_INPUT as idle } from "../simulation/test-support";

const east: SimulationInput = { ...idle, east: true };
const north: SimulationInput = { ...idle, north: true };

function validFile(overrides: Record<string, unknown> = {}): ReplayFile {
  const file: ReplayFile = {
    formatVersion: 1,
    rulesVersion: "rules-test",
    encounterId: DEFAULT_ENCOUNTER_ID,
    seed: 20261026,
    fixedStepSeconds: 1 / 60,
    durationSteps: 120,
    hitsTaken: 2,
    inputs: [
      { step: 0, input: idle },
      { step: 30, input: east },
    ],
  };
  return { ...file, ...overrides };
}

const QUEEN = "killer-bee-queen";
const queenDrill = { difficulty: "normal", drillPhaseIndices: [2] } as const;

test("a Challenge fight's difficulty and drill are checked", () => {
  const plain = validFile({ challenge: { difficulty: "hard" } });
  expect(validateReplayFile(plain)).toBe(plain);
  const drilled = validFile({ encounterId: QUEEN, challenge: queenDrill });
  expect(validateReplayFile(drilled)).toBe(drilled);

  expect(() => validateReplayFile(validFile({ challenge: "hard" }))).toThrow(
    "Invalid replay file: challenge must be an object",
  );
  for (const challenge of [{}, { difficulty: "brutal" }])
    expect(() => validateReplayFile(validFile({ challenge }))).toThrow(
      "Invalid replay file: challenge.difficulty must be easy, normal or hard",
    );
  // Playback reads `challenge` as a playlist entry, so a file may not slip another field into it.
  expect(() =>
    validateReplayFile(validFile({ challenge: { difficulty: "easy", encounterId: "nope" } })),
  ).toThrow("Invalid replay file: challenge.encounterId is not a known field");
  // An encounter the difficulties do not cover cannot be resolved at playback.
  expect(() =>
    validateReplayFile(validFile({ encounterId: "ghost", challenge: { difficulty: "easy" } }), ["ghost"]),
  ).toThrow("Invalid replay file: challenge has no difficulty for this encounter");
  // An empty, out-of-range, fractional or non-list drill.
  const badDrills: [string, unknown][] = [
    [QUEEN, []],
    [QUEEN, [99]],
    [QUEEN, [0.5]],
    [QUEEN, "2"],
    ["loom", [1]],
  ];
  for (const [encounterId, drillPhaseIndices] of badDrills)
    expect(() =>
      validateReplayFile(validFile({ encounterId, challenge: { difficulty: "easy", drillPhaseIndices } })),
    ).toThrow("Invalid replay file: challenge.drillPhaseIndices must be a phase drill of this encounter");
  // A survive encounter may be drilled too: Kitsune Umi's Rage phase is a Challenge fight.
  expect(() =>
    validateReplayFile(validFile({ encounterId: "kitsune-umi", challenge: { difficulty: "hard", drillPhaseIndices: [2] } })),
  ).not.toThrow();
});

test("replaySetupOf gives the baseline for a Training file and the resolved entry for a Challenge fight", () => {
  const training = replaySetupOf(validFile());
  expect(training.config).toBe(ENCOUNTER_CONFIGS[DEFAULT_ENCOUNTER_ID]);
  expect(training.drill).toBeNull();
  const queen = resolveChallengeEntry({ encounterId: QUEEN, ...queenDrill });
  expect(replaySetupOf(validFile({ encounterId: QUEEN, challenge: queenDrill }))).toEqual(queen);
  // An unvalidated file cannot name another encounter inside `challenge`.
  const hostile = { ...queenDrill, encounterId: "nope" };
  expect(replaySetupOf(validFile({ encounterId: QUEEN, challenge: hostile }))).toEqual(queen);
});

test("a run file (format version 2) needs a playlist, a rules version and valid fights", () => {
  const run = {
    formatVersion: 2,
    playlistId: "easy",
    rulesVersion: "p1",
    fights: [validFile(), validFile({ challenge: { difficulty: "easy" } })],
  };
  expect(validateAnyReplayFile(run)).toBe(run);
  expect(isChallengeReplay(validateAnyReplayFile(run))).toBe(true);
  const fight = validFile();
  expect(validateAnyReplayFile(fight)).toBe(fight);
  expect(isChallengeReplay(fight)).toBe(false);

  const rejects = (overrides: Record<string, unknown>, message: string) =>
    expect(() => validateAnyReplayFile({ ...run, ...overrides })).toThrow(`Invalid replay file: ${message}`);
  rejects({ playlistId: "" }, "playlistId must be a non-empty string");
  rejects({ playlistId: 3 }, "playlistId must be a non-empty string");
  rejects({ rulesVersion: "" }, "rulesVersion must be a non-empty string");
  rejects({ fights: [] }, "fights must be a nonempty list");
  rejects({ fights: "x" }, "fights must be a nonempty list");
  rejects({ fights: [validFile(), validFile({ seed: undefined })] }, "fights[1]: seed is missing");
  rejects({ formatVersion: 3 }, "formatVersion must be 1");
  expect(() => validateAnyReplayFile(null)).toThrow("Invalid replay file: file must be an object");
});

test("recorder stores one entry per input change and none for repeats", () => {
  const recorder = new ReplayRecorder();
  recorder.observe(0, idle);
  recorder.observe(1, { ...idle });
  recorder.observe(2, east);
  recorder.observe(3, { ...east });
  recorder.observe(4, { ...east, aimRadians: 1 });
  recorder.observe(5, { ...east, aimRadians: 1, moveVector: { x: 1, y: 0 } });
  recorder.observe(6, north);
  expect(recorder.inputs.map((entry) => entry.step)).toEqual([0, 2, 4, 5, 6]);
});

test("recorder does not alias the observed input", () => {
  const recorder = new ReplayRecorder();
  const live = { ...idle, moveVector: { x: 1, y: 0 } };
  recorder.observe(0, live);
  live.moveVector.x = 5;
  expect(recorder.inputs[0]!.input.moveVector).toEqual({ x: 1, y: 0 });
});

test("a valid file passes and round-trips through JSON", () => {
  const file = validFile();
  const parsed = validateReplayFile(JSON.parse(JSON.stringify(file)));
  expect(parsed).toEqual(file);
});

test("validator rejects a non-increasing step list with a readable message", () => {
  const inputs = [
    { step: 5, input: idle },
    { step: 5, input: east },
  ];
  expect(() => validateReplayFile(validFile({ inputs }))).toThrow(
    /strictly increasing/,
  );
});

test("validator rejects a missing seed, an unknown encounter and malformed input", () => {
  const { seed: _seed, ...noSeed } = validFile();
  expect(() => validateReplayFile(noSeed)).toThrow(/seed/);
  expect(() => validateReplayFile(validFile({ encounterId: "nope" }))).toThrow(
    /Unknown encounter: nope/,
  );
  expect(() => validateReplayFile("text")).toThrow(/object/);
  expect(() => validateReplayFile(validFile({ formatVersion: 2 }))).toThrow(
    /formatVersion/,
  );
  expect(() =>
    validateReplayFile(
      validFile({ inputs: [{ step: 0, input: { north: 1 } }] }),
    ),
  ).toThrow(/inputs\[0\]/);
});

test("player holds each input until the next recorded change", () => {
  const south: SimulationInput = { ...idle, south: true };
  const player = new ReplayPlayer(
    validFile({
      inputs: [
        { step: 0, input: north },
        { step: 3, input: south },
      ],
    }),
  );
  expect([0, 1, 2].map((step) => player.inputAt(step))).toEqual([
    north,
    north,
    north,
  ]);
  expect([3, 4, 99].map((step) => player.inputAt(step))).toEqual([
    south,
    south,
    south,
  ]);
});

test("player gives no movement before the first entry or with no entries", () => {
  expect(new ReplayPlayer(validFile({ inputs: [] })).inputAt(5)).toEqual(idle);
  expect(
    new ReplayPlayer(validFile({ inputs: [{ step: 4, input: east }] })).inputAt(
      3,
    ),
  ).toEqual(idle);
});

test("inputAt matches a linear scan before, between, on and after the entries", () => {
  const inputs = [3, 7, 8, 20, 21, 50].map((step, index) => ({
    step,
    input: { ...idle, aimRadians: index },
  }));
  const player = new ReplayPlayer(validFile({ inputs }));
  const linear = (step: number): SimulationInput => {
    let held = idle;
    for (const entry of inputs) if (entry.step <= step) held = entry.input;
    return held;
  };
  for (let step = 0; step <= 60; step++)
    expect(player.inputAt(step)).toEqual(linear(step));
});

test("the optional outcome accepts death, cleared and absence, and rejects anything else", () => {
  for (const outcome of ["death", "cleared", undefined])
    expect(() => validateReplayFile(validFile({ outcome }))).not.toThrow();
  expect(() => validateReplayFile(validFile({ outcome: "won" }))).toThrow(
    /outcome/,
  );
  expect(() => validateReplayFile(validFile({ outcome: null }))).toThrow(
    /outcome/,
  );
});

test("the player speed is a whole number from 0 to 75, and never on a Challenge fight", () => {
  for (const playerSpeedStat of [0, 60, 75]) {
    const file = validFile({ playerSpeedStat });
    expect(validateReplayFile(file)).toBe(file);
  }
  for (const playerSpeedStat of [-1, 76, 41.5, "60", null])
    expect(() => validateReplayFile(validFile({ playerSpeedStat }))).toThrow(
      "Invalid replay file: playerSpeedStat must be a whole number from 0 to 75",
    );
  expect(() =>
    validateReplayFile(validFile({ playerSpeedStat: 60, challenge: { difficulty: "easy" } })),
  ).toThrow("Invalid replay file: playerSpeedStat is not allowed in a Challenge fight");
});
