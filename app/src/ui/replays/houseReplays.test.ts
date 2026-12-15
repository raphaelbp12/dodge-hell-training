import { readdirSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { HOUSE_REPLAYS, houseReplaysFrom, isBotReplay } from "./houseReplays";

/** Documented in app/replays/README.md: each file is shipped to players. */
const MAX_FILE_BYTES = 400 * 1024;
const FOLDER = new URL("../../../replays/", import.meta.url);

describe("houseReplaysFrom", () => {
  it("derives ids, sorts, validates and rejects bad files", async () => {
    const real = (await HOUSE_REPLAYS[0]!.load()) as unknown;
    const list = houseReplaysFrom({
      "../../../replays/zeta.json": async () => real,
      "../../../replays/alpha.json": async () => ({ nope: true }),
    });
    expect(list.map((r) => r.id)).toEqual(["alpha", "zeta"]);
    await expect(list[0]!.load()).rejects.toThrow(/^Invalid replay file/);
    await expect(list[1]!.load()).resolves.toBe(real);
  });
});

describe("real replays folder", () => {
  it("lists files and every one loads", async () => {
    expect(HOUSE_REPLAYS.length).toBeGreaterThan(0);
    for (const replay of HOUSE_REPLAYS) await replay.load();
  });

  it("keeps each file under the size ceiling", () => {
    const files = readdirSync(FOLDER).filter((f) => f.endsWith(".json"));
    expect(files.length).toBe(HOUSE_REPLAYS.length);
    for (const f of files)
      expect(statSync(fileURLToPath(new URL(f, FOLDER))).size).toBeLessThanOrEqual(MAX_FILE_BYTES);
  });
});

describe("isBotReplay", () => {
  it("is true only for ids starting with bot-", () => {
    const replay = (id: string) => ({ id, load: async () => Promise.reject(new Error("unused")) });
    expect(isBotReplay(replay("bot-loom"))).toBe(true);
    expect(isBotReplay(replay("loom-bot"))).toBe(false);
    expect(isBotReplay(replay("someone"))).toBe(false);
  });
});
