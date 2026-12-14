import { ENCOUNTER_CONFIGS } from "../config/encounter";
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
  inputs: readonly ReplayInput[];
}>;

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

/** Returns the parsed file or throws a `RangeError` with a readable message. */
export function validateReplayFile(
  value: unknown,
  knownEncounterIds: readonly string[] = Object.keys(ENCOUNTER_CONFIGS),
): ReplayFile {
  const file = asRecord(value, "file");
  if (file.formatVersion !== 1) reject("formatVersion", "must be 1");
  if (typeof file.rulesVersion !== "string" || file.rulesVersion === "")
    reject("rulesVersion", "must be a non-empty string");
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
