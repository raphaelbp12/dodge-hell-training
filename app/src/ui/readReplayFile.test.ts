import { expect, test } from "vitest";
import { readReplayFile } from "./readReplayFile";

const valid = {
  formatVersion: 1,
  rulesVersion: "rules-test",
  encounterId: "crystal-worm",
  seed: 7,
  fixedStepSeconds: 1 / 60,
  durationSteps: 10,
  hitsTaken: 1,
  inputs: [
    { step: 0, input: { north: false, south: false, east: true, west: false } },
  ],
};

const fileOf = (text: string) => new File([text], "replay.json");

test("returns the validated replay for a well-formed file", async () => {
  expect(await readReplayFile(fileOf(JSON.stringify(valid)))).toEqual({
    replay: valid,
  });
});

test("reports text that is not JSON", async () => {
  expect(await readReplayFile(fileOf("{nope"))).toEqual({
    error: "Invalid replay file: not valid JSON",
  });
});

test("reports the validator's message for JSON that is not a replay", async () => {
  const result = await readReplayFile(
    fileOf(JSON.stringify({ ...valid, encounterId: "no-such-boss" })),
  );
  expect(result).toEqual({
    error: expect.stringContaining("Unknown encounter: no-such-boss"),
  });
});

test("accepts a Challenge run file", async () => {
  const run = { formatVersion: 2, playlistId: "easy", rulesVersion: "rules-test", fights: [valid, { ...valid, seed: 8 }] };
  expect(await readReplayFile(fileOf(JSON.stringify(run)))).toEqual({ replay: run });
});
