import { IDBFactory } from "fake-indexeddb";
import { describe, expect, it } from "vitest";
import { ENCOUNTER_CONFIGS } from "../game/config/encounter";
import type { ReplayFile } from "../game/replay/replay";
import {
  isBetterRun,
  REPLAY_DB_NAME,
  REPLAY_NAME_MAX_LENGTH,
  ReplayLibrary,
  type ReplayEntry,
} from "./replays";

const ENCOUNTER = Object.keys(ENCOUNTER_CONFIGS)[0] as string;

function file(extra: Record<string, unknown> = {}): ReplayFile {
  const base: ReplayFile = {
    formatVersion: 1,
    rulesVersion: "v1",
    encounterId: ENCOUNTER,
    seed: 7,
    fixedStepSeconds: 0.01,
    durationSteps: 100,
    hitsTaken: 2,
    inputs: [],
  };
  return Object.assign(base, extra);
}

function entry(extra: Partial<ReplayEntry> = {}): ReplayEntry {
  return {
    id: `best:${ENCOUNTER}`,
    kind: "best",
    name: "n",
    savedAtIso: "2026-01-01T00:00:00.000Z",
    encounterId: ENCOUNTER,
    rulesVersion: "v1",
    seed: 7,
    durationSteps: 100,
    fixedStepSeconds: 0.01,
    hitsTaken: 2,
    outcome: "death",
    ...extra,
  };
}

function library(factory = new IDBFactory(), start = 0) {
  let ticks = 0;
  let ids = 0;
  return new ReplayLibrary(
    () => factory,
    () => new Date(Date.UTC(2026, 0, 1) + start + ticks++ * 1000),
    () => `id${++ids}`,
  );
}

describe("isBetterRun", () => {
  it("accepts a first run and a run on newer rules", () => {
    expect(isBetterRun(file(), undefined)).toBe(true);
    expect(
      isBetterRun(file({ outcome: "death", durationSteps: 1 }), entry({ rulesVersion: "v0", outcome: "cleared" })),
    ).toBe(true);
  });

  it("ranks cleared above not cleared in both directions", () => {
    expect(isBetterRun(file({ outcome: "cleared" }), entry({ outcome: "death" }))).toBe(true);
    expect(isBetterRun(file({ outcome: "cleared" }), entry({ outcome: null }))).toBe(true);
    expect(isBetterRun(file({ outcome: "death", durationSteps: 999 }), entry({ outcome: "cleared" }))).toBe(false);
    expect(isBetterRun(file(), entry({ outcome: "cleared" }))).toBe(false);
  });

  it("prefers longer survival when neither cleared", () => {
    expect(isBetterRun(file({ outcome: "death", durationSteps: 101 }), entry())).toBe(true);
    expect(isBetterRun(file({ outcome: "death", durationSteps: 99 }), entry())).toBe(false);
    expect(isBetterRun(file({ outcome: "death" }), entry())).toBe(false);
    expect(isBetterRun(file({ outcome: "junk", durationSteps: 101 }), entry({ outcome: null }))).toBe(true);
  });

  it("prefers fewer hits, then fewer steps, when both cleared", () => {
    const best = entry({ outcome: "cleared" });
    const cleared = { outcome: "cleared" };
    expect(isBetterRun(file({ ...cleared, hitsTaken: 1, durationSteps: 500 }), best)).toBe(true);
    expect(isBetterRun(file({ ...cleared, hitsTaken: 3, durationSteps: 1 }), best)).toBe(false);
    expect(isBetterRun(file({ ...cleared, durationSteps: 99 }), best)).toBe(true);
    expect(isBetterRun(file({ ...cleared, durationSteps: 101 }), best)).toBe(false);
    expect(isBetterRun(file(cleared), best)).toBe(false);
  });
});

describe("ReplayLibrary", () => {
  it("round-trips a file and lists entries newest first", async () => {
    const lib = library();
    const a = await lib.save(file({ seed: 1 }), "first");
    const b = await lib.save(file({ seed: 2, outcome: "cleared" }), "second");
    expect(a?.id).toBe("saved:id1");
    expect(b).toMatchObject({
      id: "saved:id2",
      kind: "saved",
      name: "second",
      encounterId: ENCOUNTER,
      rulesVersion: "v1",
      seed: 2,
      durationSteps: 100,
      fixedStepSeconds: 0.01,
      hitsTaken: 2,
      outcome: "cleared",
    });
    expect(a?.outcome).toBeNull();
    expect((await lib.list()).map((e) => e.name)).toEqual(["second", "first"]);
    expect(await lib.load("saved:id1")).toEqual(file({ seed: 1 }));
    expect(lib.warning).toBeNull();
  });

  it("narrows outcome to death, cleared or null", async () => {
    const lib = library();
    const outcomes = [];
    for (const outcome of ["death", "cleared", 5, undefined]) {
      outcomes.push((await lib.save(file({ outcome }), "x"))?.outcome);
    }
    expect(outcomes).toEqual(["death", "cleared", null, null]);
  });

  it("uses a random uuid and the current time by default", async () => {
    const lib = new ReplayLibrary(() => new IDBFactory());
    const saved = await lib.save(file(), "x");
    expect(saved?.id).toMatch(/^saved:[0-9a-f-]{36}$/);
    expect(Date.now() - Date.parse(saved?.savedAtIso ?? "")).toBeLessThan(5000);
  });

  it("offerBest keeps one best per encounter and leaves saved entries", async () => {
    const lib = library();
    await lib.save(file(), "saved");
    const first = await lib.offerBest(file({ outcome: "death" }), "best");
    expect(first).toMatchObject({ id: `best:${ENCOUNTER}`, kind: "best" });
    expect(await lib.offerBest(file({ outcome: "death" }), "tie")).toBeNull();
    const better = await lib.offerBest(file({ outcome: "death", durationSteps: 200 }), "better");
    expect(better?.name).toBe("better");
    await lib.offerBest(file({ encounterId: "other" }), "other best");
    const list = await lib.list();
    expect(list.map((e) => e.id).sort()).toEqual(
      ["best:other", `best:${ENCOUNTER}`, "saved:id1"].sort(),
    );
    expect((await lib.load(`best:${ENCOUNTER}`))?.durationSteps).toBe(200);
  });

  it("rename trims, truncates, validates and ignores unknown ids", async () => {
    const lib = library();
    const saved = await lib.save(file(), "old");
    await lib.rename("saved:id1", "  new  ");
    expect((await lib.list())[0]?.name).toBe("new");
    await lib.rename("saved:id1", "x".repeat(REPLAY_NAME_MAX_LENGTH + 5));
    expect((await lib.list())[0]?.name).toBe("x".repeat(REPLAY_NAME_MAX_LENGTH));
    await expect(lib.rename("saved:id1", "   ")).rejects.toThrow(RangeError);
    await expect(lib.save(file(), " ")).rejects.toThrow(RangeError);
    await expect(lib.offerBest(file(), "")).rejects.toThrow(RangeError);
    await lib.rename("missing", "name");
    expect(await lib.list()).toHaveLength(1);
    expect(await lib.load(saved?.id ?? "")).toEqual(file());
    expect(lib.warning).toBeNull();
  });

  it("remove deletes entry and file, and ignores unknown ids", async () => {
    const lib = library();
    await lib.save(file(), "a");
    await lib.remove("missing");
    expect(await lib.list()).toHaveLength(1);
    await lib.remove("saved:id1");
    expect(await lib.list()).toEqual([]);
    expect(await lib.load("saved:id1")).toBeNull();
  });

  it("load returns null for a corrupt or missing file", async () => {
    const factory = new IDBFactory();
    const lib = library(factory);
    await lib.save(file(), "a");
    const db = await new Promise<IDBDatabase>((resolve) => {
      const open = factory.open(REPLAY_DB_NAME, 1);
      open.onsuccess = () => resolve(open.result);
    });
    const tx = db.transaction("files", "readwrite");
    tx.objectStore("files").put({ formatVersion: 2 }, "saved:id1");
    await new Promise((resolve) => (tx.oncomplete = resolve));
    expect(await lib.load("saved:id1")).toBeNull();
    expect(await lib.load("nope")).toBeNull();
  });

  it("a second library over the same factory sees stored replays", async () => {
    const factory = new IDBFactory();
    await library(factory).save(file(), "kept");
    const again = library(factory);
    expect((await again.list()).map((e) => e.name)).toEqual(["kept"]);
    expect(await again.load("saved:id1")).toEqual(file());
  });

  it("sets a warning and resolves empty when a write fails, leaving nothing behind", async () => {
    const lib = library();
    const bad = file({ inputs: [() => 1] });
    expect(await lib.save(bad, "bad")).toBeNull();
    expect(lib.warning).toBe("Replay could not be saved. Download it to keep it.");
    expect(await lib.offerBest(bad, "bad")).toBeNull();
    expect(await lib.list()).toEqual([]);
  });

  it("a failing rename or remove sets a warning instead of throwing", async () => {
    const lib = library();
    await lib.save(file(), "a");
    await lib.rename("saved:id1", "b");
    expect(lib.warning).toBeNull();
    const broken = new ReplayLibrary(() => {
      const f = new IDBFactory();
      const open = f.open.bind(f);
      f.open = (name, version) => {
        const r = open(name, version);
        r.addEventListener("success", () => {
          r.result.transaction = () => {
            throw new Error("boom");
          };
        });
        return r;
      };
      return f;
    });
    await broken.remove("x");
    expect(broken.warning).toBe("Replay library could not be updated.");
    expect(await broken.list()).toEqual([]);
  });

  /** A factory whose opened database runs `patch` over every transaction it hands out. */
  function patched(factory: IDBFactory, patch: (tx: IDBTransaction, mode?: IDBTransactionMode) => void) {
    const open = factory.open.bind(factory);
    const wrapped = Object.create(factory) as IDBFactory;
    wrapped.open = (name, version) => {
      const r = open(name, version);
      r.addEventListener("success", () => {
        const db = r.result;
        const real = db.transaction.bind(db);
        db.transaction = (stores, mode, options) => {
          const tx = real(stores, mode, options);
          patch(tx, mode);
          return tx;
        };
      });
      return r;
    };
    return wrapped;
  }

  describe("when a transaction fails after it started", () => {
    it("save resolves null and stores nothing when the write aborts", { timeout: 2000 }, async () => {
      const factory = new IDBFactory();
      const lib = library(
        patched(factory, (tx, mode) => {
          if (mode === "readwrite") queueMicrotask(() => tx.abort());
        }),
      );
      expect(await lib.save(file(), "a")).toBeNull();
      expect(lib.warning).toBe("Replay could not be saved. Download it to keep it.");
      expect(await library(factory).list()).toEqual([]);
    });

    it("remove keeps the entry and warns when the delete aborts", { timeout: 2000 }, async () => {
      const factory = new IDBFactory();
      await library(factory).save(file(), "a");
      const lib = library(
        patched(factory, (tx, mode) => {
          if (mode === "readwrite") queueMicrotask(() => tx.abort());
        }),
      );
      await lib.remove("saved:id1");
      expect(lib.warning).toBe("Replay library could not be updated.");
      expect((await library(factory).list()).map((e) => e.name)).toEqual(["a"]);
    });

    it("list and load resolve empty and warn when a read request errors", { timeout: 2000 }, async () => {
      const failing = <T>(): IDBRequest<T> => {
        const req: Partial<IDBRequest<T>> = { error: new DOMException("read failed", "UnknownError") };
        setTimeout(() => req.onerror?.call(req as IDBRequest<T>, new Event("error")));
        return req as IDBRequest<T>;
      };
      const factory = new IDBFactory();
      await library(factory).save(file(), "a");
      const make = () =>
        library(
          patched(factory, (tx) => {
            const objectStore = tx.objectStore.bind(tx);
            tx.objectStore = (name) => {
              const store = objectStore(name);
              store.getAll = failing;
              store.get = failing;
              return store;
            };
          }),
        );
      const listing = make();
      expect(await listing.list()).toEqual([]);
      expect(listing.warning).toBe("Replay library could not be updated.");
      const loading = make();
      expect(await loading.load("saved:id1")).toBeNull();
      expect(loading.warning).toBe("Replay library could not be updated.");
    });
  });

  describe("offerBest under overlap and failure", () => {
    const better = file({ outcome: "death", durationSteps: 300 });
    const worse = file({ outcome: "death", durationSteps: 200 });
    const bestId = `best:${ENCOUNTER}`;

    async function expectStoredBetter(lib: ReplayLibrary) {
      expect(await lib.load(bestId)).toEqual(better);
      const stored = (await lib.list()).filter((e) => e.id === bestId);
      expect(stored).toHaveLength(1);
      expect(stored[0]).toMatchObject({ durationSteps: 300, name: "A" });
    }

    it("keeps the better run when the better offer starts first", async () => {
      const lib = library();
      const [a, b] = await Promise.all([lib.offerBest(better, "A"), lib.offerBest(worse, "B")]);
      expect(a).toMatchObject({ id: bestId, durationSteps: 300 });
      expect(b).toBeNull();
      await expectStoredBetter(lib);
      expect(lib.warning).toBeNull();
    });

    it("keeps the better run when the worse offer starts first", async () => {
      const lib = library();
      const [b, a] = await Promise.all([lib.offerBest(worse, "B"), lib.offerBest(better, "A")]);
      expect(a).toMatchObject({ id: bestId, durationSteps: 300 });
      expect(b).toMatchObject({ id: bestId, durationSteps: 200 });
      await expectStoredBetter(lib);
      expect(lib.warning).toBeNull();
    });

    it("keeps the best of three overlapping offers", async () => {
      const lib = library();
      const mid = file({ outcome: "death", durationSteps: 250 });
      await Promise.all([
        lib.offerBest(worse, "B"),
        lib.offerBest(better, "A"),
        lib.offerBest(mid, "C"),
      ]);
      await expectStoredBetter(lib);
    });

    it("stores overlapping offers for different encounters", async () => {
      const lib = library();
      const [a, b] = await Promise.all([
        lib.offerBest(better, "A"),
        lib.offerBest(file({ encounterId: "other" }), "B"),
      ]);
      expect(a?.id).toBe(bestId);
      expect(b?.id).toBe("best:other");
      expect(await lib.load(bestId)).toEqual(better);
      expect((await lib.list()).map((e) => e.id).sort()).toEqual(["best:other", bestId].sort());
    });

    it("resolves null with the save warning and keeps the previous best when the write aborts", { timeout: 2000 }, async () => {
      const factory = new IDBFactory();
      const first = await library(factory).offerBest(worse, "B");
      const lib = library(
        patched(factory, (tx, mode) => {
          if (mode === "readwrite") queueMicrotask(() => tx.abort());
        }),
      );
      expect(await lib.offerBest(better, "A")).toBeNull();
      expect(lib.warning).toBe("Replay could not be saved. Download it to keep it.");
      const again = library(factory);
      expect(await again.load(bestId)).toEqual(worse);
      expect(await again.list()).toEqual([first]);
    });

    it("leaves entry and file untouched and the warning null when not better", async () => {
      const lib = library();
      const stored = await lib.offerBest(better, "A");
      expect(await lib.offerBest(worse, "B")).toBeNull();
      expect(lib.warning).toBeNull();
      expect(await lib.list()).toEqual([stored]);
      expect(await lib.load(bestId)).toEqual(better);
    });
  });

  describe("when the database is unavailable", () => {
    async function expectEmpty(lib: ReplayLibrary) {
      expect(await lib.list()).toEqual([]);
      expect(await lib.load("a")).toBeNull();
      expect(await lib.save(file(), "x")).toBeNull();
      expect(await lib.offerBest(file(), "x")).toBeNull();
      await lib.rename("a", "b");
      await lib.remove("a");
      expect(lib.warning).toBe("Saved replays are unavailable in this browser session.");
    }

    it("handles a factory that throws", async () => {
      await expectEmpty(
        new ReplayLibrary(() => {
          throw new Error("no idb");
        }),
      );
    });

    it("handles an open error", async () => {
      const factory = new IDBFactory();
      const open = factory.open("dodge-hell-training.replays", 2);
      await new Promise((resolve) => (open.onsuccess = resolve));
      open.result.close();
      await expectEmpty(new ReplayLibrary(() => factory)); // version 1 < stored 2
    });

    it("handles a blocked open", async () => {
      await expectEmpty(
        new ReplayLibrary(
          () =>
            ({
              open: () => {
                const request: Partial<IDBOpenDBRequest> = {};
                const blocked: unknown = new Event("blocked");
                setTimeout(() => request.onblocked?.call(request as IDBOpenDBRequest, blocked as IDBVersionChangeEvent));
                return request;
              },
            }) as unknown as IDBFactory,
        ),
      );
    });
  });
});
