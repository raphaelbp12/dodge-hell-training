import { afterEach, expect, test, vi } from "vitest";
import type { ReplayFile } from "../game/replay/replay";
import { downloadReplay, replayFileName, serializeReplay } from "./downloadReplay";

const file: ReplayFile = {
  formatVersion: 1,
  rulesVersion: "rules-test",
  encounterId: "crystal-worm",
  seed: 7,
  fixedStepSeconds: 1 / 60,
  durationSteps: 10,
  hitsTaken: 1,
  inputs: [],
};

afterEach(() => vi.restoreAllMocks());

test("serialises to JSON that parses back to the file", () => {
  expect(JSON.parse(serializeReplay(file))).toEqual(file);
});

test("names the file after the encounter and seed", () => {
  expect(replayFileName(file)).toBe("replay-crystal-worm-7.json");
});

test("downloads through a temporary anchor and revokes the object URL", () => {
  vi.useFakeTimers();
  const create = vi.fn(() => "blob:x");
  const revoke = vi.fn();
  Object.assign(URL, { createObjectURL: create, revokeObjectURL: revoke });
  const click = vi
    .spyOn(HTMLAnchorElement.prototype, "click")
    .mockImplementation(() => {});
  downloadReplay(file);
  expect(click).toHaveBeenCalledOnce();
  expect(create).toHaveBeenCalledOnce();
  vi.runAllTimers();
  expect(revoke).toHaveBeenCalledWith("blob:x");
  expect(document.querySelector("a[download]")).toBeNull();
  vi.useRealTimers();
});

test("names a Challenge run after its playlist and first fight's seed", () => {
  expect(replayFileName({ formatVersion: 2, playlistId: "easy", rulesVersion: "r", fights: [file, { ...file, seed: 9 }] })).toBe(
    "replay-challenge-easy-7.json",
  );
});
