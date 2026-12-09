import { expect, test } from "vitest";
import { DEFAULT_ENCOUNTER_ID } from "../config/encounter";
import type { SimulationInput } from "../models";
import { ReplayRecorder, validateReplayFile, type ReplayFile } from "./replay";

const idle: SimulationInput = {
  north: false,
  south: false,
  east: false,
  west: false,
};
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
    validateReplayFile(validFile({ inputs: [{ step: 0, input: { north: 1 } }] })),
  ).toThrow(/inputs\[0\]/);
});
