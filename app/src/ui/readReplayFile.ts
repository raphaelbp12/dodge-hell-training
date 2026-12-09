import { validateReplayFile, type ReplayFile } from "../game/replay/replay";

export type ReplayRead =
  Readonly<{ replay: ReplayFile }> | Readonly<{ error: string }>;

/** Reads and validates a picked file; the error is the validator's readable message. */
export async function readReplayFile(file: File): Promise<ReplayRead> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(await file.text());
  } catch {
    return { error: "Invalid replay file: not valid JSON" };
  }
  try {
    return { replay: validateReplayFile(parsed) };
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : "Invalid replay file",
    };
  }
}
