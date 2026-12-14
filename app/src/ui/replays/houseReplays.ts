import { validateReplayFile, type ReplayFile } from "../../game/replay/replay";

export type HouseReplay = Readonly<{
  /** The file name without its folder and extension, e.g. `bot-loom`. */
  id: string;
  /** Loads and validates the file; rejects with the validator's RangeError for a bad file. */
  load(): Promise<ReplayFile>;
}>;

/** Builds the sorted list from a lazy module map (path to loader). */
export function houseReplaysFrom(
  modules: Record<string, () => Promise<unknown>>,
): HouseReplay[] {
  return Object.entries(modules)
    .map(([path, loader]) => ({
      id: (path.split("/").pop() ?? path).replace(/\.json$/, ""),
      load: async () => validateReplayFile(await loader()),
    }))
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

/** Every `.json` in `app/replays/`, sorted by id. Lazy: each file is its own chunk. */
export const HOUSE_REPLAYS: readonly HouseReplay[] = houseReplaysFrom(
  import.meta.glob("../../../replays/*.json", { import: "default" }),
);
