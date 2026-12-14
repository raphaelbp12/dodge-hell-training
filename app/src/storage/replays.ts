import type { ReplayFile } from "../game/replay/replay";
import { validateReplayFile } from "../game/replay/replay";

export const REPLAY_DB_NAME = "dodge-hell-training.replays";
export const REPLAY_DB_VERSION = 1;
export const REPLAY_NAME_MAX_LENGTH = 60;
const ENTRIES = "entries";
const FILES = "files";
export const UNAVAILABLE_WARNING = "Saved replays are unavailable in this browser session.";
const SAVE_WARNING = "Replay could not be saved. Download it to keep it.";
const CHANGE_WARNING = "Replay library could not be updated.";

type Outcome = "death" | "cleared" | null;

export type ReplayEntry = Readonly<{
  /** `best:<encounterId>` for a best run, `saved:<unique id>` for a saved one. */
  id: string;
  kind: "best" | "saved";
  /** User-facing name; the caller supplies it. */
  name: string;
  savedAtIso: string;
  encounterId: string;
  rulesVersion: string;
  seed: number;
  durationSteps: number;
  fixedStepSeconds: number;
  hitsTaken: number;
  /** null for a file recorded before the field existed. */
  outcome: Outcome;
}>;

function outcomeOf(file: ReplayFile): Outcome {
  const { outcome } = file;
  return outcome === "death" || outcome === "cleared" ? outcome : null;
}

/** Whether `candidate` should replace the stored best run of its encounter. */
export function isBetterRun(
  candidate: ReplayFile,
  best: ReplayEntry | undefined,
): boolean {
  // An old-rules best cannot be replayed faithfully, so the fresh run replaces it.
  if (!best || best.rulesVersion !== candidate.rulesVersion) return true;
  const cleared = outcomeOf(candidate) === "cleared";
  if (cleared !== (best.outcome === "cleared")) return cleared;
  if (!cleared) return candidate.durationSteps > best.durationSteps;
  if (candidate.hitsTaken !== best.hitsTaken)
    return candidate.hitsTaken < best.hitsTaken;
  return candidate.durationSteps < best.durationSteps;
}

function cleanName(name: string): string {
  const trimmed = name.trim();
  if (trimmed === "") throw new RangeError("Replay name must not be empty.");
  return trimmed.slice(0, REPLAY_NAME_MAX_LENGTH);
}

function request<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

function finished(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error);
  });
}

export class ReplayLibrary {
  private db: Promise<IDBDatabase | null> | undefined;
  private message: string | null = null;

  private readonly getFactory: () => IDBFactory;
  private readonly now: () => Date;
  private readonly newId: () => string;

  constructor(
    getFactory: () => IDBFactory,
    now: () => Date = () => new Date(),
    newId: () => string = () => crypto.randomUUID(),
  ) {
    this.getFactory = getFactory;
    this.now = now;
    this.newId = newId;
  }

  get warning(): string | null {
    return this.message;
  }

  async list(): Promise<readonly ReplayEntry[]> {
    return this.run([], CHANGE_WARNING, async (db) => {
      const all = await request<ReplayEntry[]>(
        db.transaction(ENTRIES).objectStore(ENTRIES).getAll(),
      );
      return all.sort((a, b) => b.savedAtIso.localeCompare(a.savedAtIso));
    });
  }

  async load(id: string): Promise<ReplayFile | null> {
    return this.run(null, CHANGE_WARNING, async (db) => {
      const value: unknown = await request(
        db.transaction(FILES).objectStore(FILES).get(id),
      );
      try {
        return validateReplayFile(value);
      } catch {
        return null;
      }
    });
  }

  async save(file: ReplayFile, name: string): Promise<ReplayEntry | null> {
    const clean = cleanName(name);
    return this.run(null, SAVE_WARNING, async (db) => {
      const tx = db.transaction([ENTRIES, FILES], "readwrite");
      const entry = this.write(tx, file, clean, `saved:${this.newId()}`, "saved");
      await finished(tx);
      return entry;
    });
  }

  async offerBest(file: ReplayFile, name: string): Promise<ReplayEntry | null> {
    const clean = cleanName(name);
    const id = `best:${file.encounterId}`;
    return this.run(null, SAVE_WARNING, async (db) => {
      // One readwrite transaction: overlapping offers run one after the other,
      // so each compares against the latest stored best.
      const tx = db.transaction([ENTRIES, FILES], "readwrite");
      const done = finished(tx);
      done.catch(() => undefined); // an early throw below must not leave this unhandled
      const best = await request<ReplayEntry | undefined>(
        tx.objectStore(ENTRIES).get(id),
      );
      const entry = isBetterRun(file, best)
        ? this.write(tx, file, clean, id, "best")
        : null;
      await done;
      return entry;
    });
  }

  async rename(id: string, name: string): Promise<void> {
    const clean = cleanName(name);
    await this.run(undefined, CHANGE_WARNING, async (db) => {
      const tx = db.transaction(ENTRIES, "readwrite");
      const entries = tx.objectStore(ENTRIES);
      const found = await request<ReplayEntry | undefined>(entries.get(id));
      if (found) entries.put({ ...found, name: clean });
      await finished(tx);
    });
  }

  async remove(id: string): Promise<void> {
    await this.run(undefined, CHANGE_WARNING, async (db) => {
      const tx = db.transaction([ENTRIES, FILES], "readwrite");
      tx.objectStore(ENTRIES).delete(id);
      tx.objectStore(FILES).delete(id);
      await finished(tx);
    });
  }

  /** Puts entry and file into `tx` so neither exists alone; aborts `tx` if a put throws. */
  private write(
    tx: IDBTransaction,
    file: ReplayFile,
    name: string,
    id: string,
    kind: ReplayEntry["kind"],
  ): ReplayEntry {
    const entry: ReplayEntry = {
      id,
      kind,
      name,
      savedAtIso: this.now().toISOString(),
      encounterId: file.encounterId,
      rulesVersion: file.rulesVersion,
      seed: file.seed,
      durationSteps: file.durationSteps,
      fixedStepSeconds: file.fixedStepSeconds,
      hitsTaken: file.hitsTaken,
      outcome: outcomeOf(file),
    };
    try {
      tx.objectStore(ENTRIES).put(entry);
      tx.objectStore(FILES).put(file, id);
    } catch (error) {
      tx.abort(); // an uncloneable value must not leave the entry behind
      throw error;
    }
    return entry;
  }

  private async run<T>(
    empty: T,
    failure: string,
    action: (db: IDBDatabase) => Promise<T>,
  ): Promise<T> {
    const db = await this.open();
    if (!db) return empty;
    try {
      return await action(db);
    } catch {
      this.message = failure;
      return empty;
    }
  }

  private open(): Promise<IDBDatabase | null> {
    this.db ??= new Promise((resolve) => {
      const fail = () => {
        this.message = UNAVAILABLE_WARNING;
        resolve(null);
      };
      try {
        const opening = this.getFactory().open(REPLAY_DB_NAME, REPLAY_DB_VERSION);
        opening.onupgradeneeded = () => {
          opening.result.createObjectStore(ENTRIES, { keyPath: "id" });
          opening.result.createObjectStore(FILES);
        };
        opening.onsuccess = () => resolve(opening.result);
        opening.onerror = fail;
        opening.onblocked = fail;
      } catch {
        fail();
      }
    });
    return this.db;
  }
}
