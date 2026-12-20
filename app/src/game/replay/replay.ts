import { resolveChallengeEntry, type ChallengeEntryConfig } from "../config/challenge-entry";
import { DIFFICULTY_IDS, type Difficulty } from "../config/difficulties";
import { ENCOUNTER_CONFIGS } from "../config/encounter";
import { isPlayerSpeedStat } from "../config/stats";
import type { SimulationInput } from "../models";

/** The replay file (plan V46, D-46-5): minimal, versioned so it can grow. */
export type ReplayFile = Readonly<{
  formatVersion: 1;
  rulesVersion: string;
  encounterId: string;
  seed: number;
  /** Read from config; only a sanity check. */
  fixedStepSeconds: number;
  durationSteps: number;
  hitsTaken: number;
  /** How the recorded attempt ended; absent in files written before it existed. */
  outcome?: "death" | "cleared";
  /** A Challenge fight: the playlist entry's difficulty and one-shot drill. Absent for a Training attempt. */
  challenge?: Readonly<{
    difficulty: Difficulty;
    drillPhaseIndices?: readonly number[];
  }>;
  /** Present only when the fight was played at another speed than the Paladin's own. */
  playerSpeedStat?: number;
  inputs: readonly ReplayInput[];
}>;

/** A whole Challenge run: its fights in the order played (docs/replays.md). */
export type ChallengeReplayFile = Readonly<{
  formatVersion: 2;
  playlistId: string;
  /** `playlistRulesVersion` of the playlist when the run was played. */
  rulesVersion: string;
  fights: readonly ReplayFile[];
}>;

export type AnyReplayFile = ReplayFile | ChallengeReplayFile;

export const isChallengeReplay = (
  file: AnyReplayFile,
): file is ChallengeReplayFile => file.formatVersion === 2;

/** The configuration and drill a recording was played on. */
export function replaySetupOf(file: ReplayFile): ChallengeEntryConfig {
  // The file's own encounter comes last, so nothing inside `challenge` can replace it.
  return file.challenge
    ? resolveChallengeEntry({ ...file.challenge, encounterId: file.encounterId })
    : { config: ENCOUNTER_CONFIGS[file.encounterId], drill: null };
}

export type ReplayInput = Readonly<{
  /** Fixed-step index where this input starts. */
  step: number;
  input: SimulationInput;
}>;

function sameInput(a: SimulationInput, b: SimulationInput): boolean {
  return (
    a.north === b.north &&
    a.south === b.south &&
    a.east === b.east &&
    a.west === b.west &&
    a.aimRadians === b.aimRadians &&
    a.moveVector?.x === b.moveVector?.x &&
    a.moveVector?.y === b.moveVector?.y
  );
}

/** Stores an input only when it differs from the previous one (D-46-3). */
export class ReplayRecorder {
  private readonly entries: ReplayInput[] = [];

  get inputs(): readonly ReplayInput[] {
    return this.entries;
  }

  observe(step: number, input: SimulationInput): void {
    const last = this.entries[this.entries.length - 1];
    if (last && sameInput(last.input, input)) return;
    this.entries.push({
      step,
      input: {
        ...input,
        ...(input.moveVector && { moveVector: { ...input.moveVector } }),
      },
    });
  }
}

const NO_INPUT: SimulationInput = {
  north: false,
  south: false,
  east: false,
  west: false,
};

/** Returns the recorded input for a fixed step, holding it until the next change (D-46-4). */
export class ReplayPlayer {
  private readonly file: ReplayFile;

  constructor(file: ReplayFile) {
    this.file = file;
  }

  inputAt(step: number): SimulationInput {
    const { inputs } = this.file;
    // Binary search for the last entry whose step is at or before `step`.
    let low = 0;
    let high = inputs.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (inputs[middle].step <= step) low = middle + 1;
      else high = middle;
    }
    return low === 0 ? NO_INPUT : inputs[low - 1].input;
  }
}

const reject = (path: string, message: string): never => {
  throw new RangeError(`Invalid replay file: ${path} ${message}`);
};

function asRecord(value: unknown, path: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value))
    return reject(path, "must be an object");
  return value as Record<string, unknown>;
}

function finite(value: unknown, path: string): number {
  if (typeof value !== "number" || !Number.isFinite(value))
    return reject(path, "must be a finite number");
  return value;
}

function stepCount(value: unknown, path: string): number {
  const number = finite(value, path);
  if (!Number.isInteger(number) || number < 0)
    return reject(path, "must be a non-negative integer");
  return number;
}

function validateInput(value: unknown, path: string): SimulationInput {
  const record = asRecord(value, path);
  for (const key of ["north", "south", "east", "west"])
    if (typeof record[key] !== "boolean")
      reject(`${path}.${key}`, "must be a boolean");
  if (record.moveVector !== undefined) {
    const vector = asRecord(record.moveVector, `${path}.moveVector`);
    finite(vector.x, `${path}.moveVector.x`);
    finite(vector.y, `${path}.moveVector.y`);
  }
  if (record.aimRadians !== undefined && record.aimRadians !== null)
    finite(record.aimRadians, `${path}.aimRadians`);
  return record as SimulationInput;
}

const CHALLENGE_KEYS = ["difficulty", "drillPhaseIndices"];

function validateChallenge(value: unknown, encounterId: string): void {
  const challenge = asRecord(value, "challenge");
  // Playback reads this object as a playlist entry, so it may hold nothing else.
  for (const key of Object.keys(challenge))
    if (!CHALLENGE_KEYS.includes(key))
      reject(`challenge.${key}`, "is not a known field");
  if (!(DIFFICULTY_IDS as readonly unknown[]).includes(challenge.difficulty))
    reject("challenge.difficulty", "must be easy, normal or hard");
  // Resolved the way playback resolves it, so a file that passes cannot throw there.
  let drill = null;
  let resolved = false;
  try {
    const entry = { ...challenge, encounterId } as Parameters<typeof resolveChallengeEntry>[0];
    drill = resolveChallengeEntry(entry).drill;
    resolved = true;
  } catch {
    // Reported below.
  }
  if (challenge.drillPhaseIndices !== undefined && !drill)
    reject("challenge.drillPhaseIndices", "must be a phase drill of this encounter");
  if (!resolved) reject("challenge", "has no difficulty for this encounter");
}

const text = (value: unknown, path: string): void => {
  if (typeof value !== "string" || value === "")
    reject(path, "must be a non-empty string");
};

/** A Training attempt (format version 1) or a whole Challenge run (format version 2). */
export function validateAnyReplayFile(value: unknown): AnyReplayFile {
  const file = asRecord(value, "file");
  if (file.formatVersion !== 2) return validateReplayFile(value);
  text(file.playlistId, "playlistId");
  text(file.rulesVersion, "rulesVersion");
  const { fights } = file;
  if (!Array.isArray(fights) || fights.length === 0)
    return reject("fights", "must be a nonempty list");
  fights.forEach((fight: unknown, index: number) => {
    try {
      validateReplayFile(fight);
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      reject(`fights[${index}]:`, message.replace("Invalid replay file: ", ""));
    }
  });
  return file as unknown as ChallengeReplayFile;
}

/** Returns the parsed file or throws a `RangeError` with a readable message. */
export function validateReplayFile(
  value: unknown,
  knownEncounterIds: readonly string[] = Object.keys(ENCOUNTER_CONFIGS),
): ReplayFile {
  const file = asRecord(value, "file");
  if (file.formatVersion !== 1) reject("formatVersion", "must be 1");
  text(file.rulesVersion, "rulesVersion");
  if (typeof file.encounterId !== "string")
    reject("encounterId", "must be a string");
  if (!knownEncounterIds.includes(file.encounterId as string))
    reject("encounterId", `Unknown encounter: ${String(file.encounterId)}`);
  if (file.seed === undefined) reject("seed", "is missing");
  finite(file.seed, "seed");
  if (finite(file.fixedStepSeconds, "fixedStepSeconds") <= 0)
    reject("fixedStepSeconds", "must be positive");
  stepCount(file.durationSteps, "durationSteps");
  stepCount(file.hitsTaken, "hitsTaken");
  if (
    file.outcome !== undefined &&
    file.outcome !== "death" &&
    file.outcome !== "cleared"
  )
    reject("outcome", 'must be "death" or "cleared"');
  if (file.challenge !== undefined)
    validateChallenge(file.challenge, file.encounterId as string);
  if (file.playerSpeedStat !== undefined) {
    if (!isPlayerSpeedStat(file.playerSpeedStat))
      reject("playerSpeedStat", "must be a whole number from 0 to 75");
    if (file.challenge !== undefined)
      reject("playerSpeedStat", "is not allowed in a Challenge fight");
  }
  if (!Array.isArray(file.inputs)) return reject("inputs", "must be a list");
  let previousStep = -1;
  file.inputs.forEach((entry: unknown, index: number) => {
    const path = `inputs[${index}]`;
    const record = asRecord(entry, path);
    const step = stepCount(record.step, `${path}.step`);
    if (step <= previousStep)
      reject(`${path}.step`, "must be strictly increasing");
    previousStep = step;
    validateInput(record.input, `${path}.input`);
  });
  return file as unknown as ReplayFile;
}
