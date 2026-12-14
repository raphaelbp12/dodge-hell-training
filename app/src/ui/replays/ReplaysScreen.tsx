import { useCallback, useEffect, useRef, useState, type DragEvent, type ReactNode } from "react";
import { ENCOUNTER_LIST, encounterConfigOf } from "../../game/config/encounter";
import type { ReplayFile } from "../../game/replay/replay";
import { REPLAY_NAME_MAX_LENGTH, type ReplayEntry, type ReplayLibrary } from "../../storage/replays";
import { downloadReplay } from "../downloadReplay";
import { formatSeconds } from "../format";
import { readReplayFile } from "../readReplayFile";
import { encountersDefaultFirst } from "../home/bossCards";
import { HOUSE_REPLAYS, type HouseReplay } from "./houseReplays";
import { replayNickname } from "./replayNames";
import styles from "./Replays.module.css";

type Props = Readonly<{
  library: ReplayLibrary;
  onWatch: (file: ReplayFile) => void;
  onBack: () => void;
  houseReplays?: readonly HouseReplay[];
}>;

type Facts = Readonly<{
  encounterId: string;
  rulesVersion: string;
  durationSteps: number;
  fixedStepSeconds: number;
  hitsTaken: number;
  outcome: "death" | "cleared" | null;
  savedAtIso?: string;
}>;

type House = { file: ReplayFile } | { error: string } | null;

const factsOf = (file: ReplayFile): Facts => ({
  ...file,
  outcome: file.outcome ?? null,
});
const seconds = (f: Facts) => f.durationSteps * f.fixedStepSeconds;
const houseName = (id: string) =>
  id.replace(/-/g, " ").replace(/\b[a-z]/g, (c) => c.toUpperCase());

function Card(props: {
  name: string;
  facts: Facts;
  longest: number;
  children?: ReactNode;
  extra?: ReactNode;
}) {
  const { facts } = props;
  const known = ENCOUNTER_LIST.find((e) => e.id === facts.encounterId);
  const outcome = facts.outcome === "cleared" ? "Cleared" : facts.outcome === "death" ? "Slain" : "Recording";
  const older = known !== undefined && facts.rulesVersion !== encounterConfigOf(facts.encounterId).rulesVersion;
  return (
    <div className={styles.card} data-outcome={facts.outcome ?? "unknown"}>
      <span className={styles.reel} aria-hidden="true" />
      <div className={styles.body}>
        <h4 className={styles.name}>{props.name}</h4>
        <p className={styles.meta}>
          <span>{known?.displayName ?? facts.encounterId}</span>
          <span>{outcome}</span>
          <span>{formatSeconds(seconds(facts), 1)}</span>
          <span>{facts.hitsTaken} {facts.hitsTaken === 1 ? "hit" : "hits"}</span>
          {facts.outcome === "cleared" && facts.hitsTaken === 0 && (
            <span className={styles.badge}>Flawless</span>
          )}
          {facts.savedAtIso && <span>{new Date(facts.savedAtIso).toLocaleDateString()}</span>}
          {older && <span className={styles.tag}>older rules</span>}
        </p>
        <span className={styles.strip} aria-hidden="true">
          <span style={{ width: `${Math.max(4, (seconds(facts) / props.longest) * 100)}%` }} />
        </span>
        <div className={styles.actions}>{props.children}</div>
        {props.extra}
      </div>
    </div>
  );
}

const longestOf = (list: readonly Facts[]) => Math.max(1e-9, ...list.map(seconds));

export function ReplaysScreen({ library, onWatch, onBack, houseReplays = HOUSE_REPLAYS }: Props) {
  const [entries, setEntries] = useState<readonly ReplayEntry[]>([]);
  const [warning, setWarning] = useState<string | null>(library.warning);
  const [notice, setNotice] = useState<{ id: string; text: string } | null>(null);
  const [renaming, setRenaming] = useState<{ id: string; text: string } | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [houses, setHouses] = useState<Record<string, House>>({});
  const [loaded, setLoaded] = useState<ReplayFile | null>(null);
  const [loadedSaved, setLoadedSaved] = useState<string | null>(null);
  const [savingLoaded, setSavingLoaded] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const headings = useRef<Record<string, HTMLHeadingElement | null>>({});

  const refresh = useCallback(async () => {
    setEntries(await library.list());
    setWarning(library.warning);
  }, [library]);

  useEffect(() => {
    let active = true;
    void library.list().then((list) => {
      if (!active) return;
      setEntries(list);
      setWarning(library.warning);
    });
    for (const house of houseReplays) {
      house.load().then(
        (file) => active && setHouses((h) => ({ ...h, [house.id]: { file } })),
        (error: unknown) =>
          active &&
          setHouses((h) => ({
            ...h,
            [house.id]: { error: error instanceof Error ? error.message : "This replay could not be read." },
          })),
      );
    }
    return () => {
      active = false;
    };
  }, [library, houseReplays]);

  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const fetchFile = async (id: string): Promise<ReplayFile | null> => {
    const file = await library.load(id);
    if (!mounted.current) return null;
    if (!file) setNotice({ id, text: "This replay could not be read." });
    else setNotice(null);
    return file;
  };

  const rename = async (id: string) => {
    if (!renaming) return;
    if (renaming.text.trim() === "") {
      setNotice({ id, text: "Give the replay a name." });
      return;
    }
    try {
      await library.rename(id, renaming.text.trim());
    } catch {
      setNotice({ id, text: "That name could not be saved." });
      return;
    }
    setRenaming(null);
    setNotice(null);
    await refresh();
  };

  const remove = async (id: string, kind: string) => {
    await library.remove(id);
    setConfirming(null);
    await refresh();
    headings.current[kind]?.focus();
  };

  const knownEncounter = (id: string) => ENCOUNTER_LIST.some((e) => e.id === id);

  /** Buttons for a stored entry; `removable` is true for best and saved runs. */
  const libraryCard = (entry: ReplayEntry, longest: number, kind: string) => {
    const label = (verb: string) => `${verb} ${entry.name}`;
    const isRenaming = renaming?.id === entry.id;
    const mine = notice?.id === entry.id ? notice.text : null;
    return (
      <Card
        name={entry.name}
        facts={entry}
        longest={longest}
        extra={mine && <p role="alert" className={styles.alert}>{mine}</p>}
      >
        {isRenaming ? (
          <form
            className={styles.rename}
            onSubmit={(event) => {
              event.preventDefault();
              void rename(entry.id);
            }}
          >
            <input
              aria-label={`New name for ${entry.name}`}
              value={renaming.text}
              maxLength={REPLAY_NAME_MAX_LENGTH}
              autoFocus
              onChange={(event) => setRenaming({ id: entry.id, text: event.target.value })}
              onKeyDown={(event) => {
                if (event.key === "Escape") {
                  setRenaming(null);
                  setNotice(null);
                }
              }}
            />
            <button type="submit" aria-label={label("Save name for")}>Save</button>
            <button type="button" aria-label={label("Cancel rename of")} onClick={() => setRenaming(null)}>
              Cancel
            </button>
          </form>
        ) : confirming === entry.id ? (
          <>
            <span className={styles.confirm}>Delete this replay?</span>
            <button type="button" aria-label={label("Confirm delete")} onClick={() => void remove(entry.id, kind)}>
              Confirm
            </button>
            <button type="button" aria-label={label("Cancel delete of")} onClick={() => setConfirming(null)}>
              Cancel
            </button>
          </>
        ) : (
          <>
            {knownEncounter(entry.encounterId) && (
              <button
                type="button"
                aria-label={label("Watch")}
                onClick={async () => {
                  const file = await fetchFile(entry.id);
                  if (file) onWatch(file);
                }}
              >
                Watch
              </button>
            )}
            <button
              type="button"
              aria-label={label("Download")}
              onClick={async () => {
                const file = await fetchFile(entry.id);
                if (file) downloadReplay(file);
              }}
            >
              Download
            </button>
            {entry.kind === "saved" && (
              <button
                type="button"
                aria-label={label("Rename")}
                onClick={() => setRenaming({ id: entry.id, text: entry.name })}
              >
                Rename
              </button>
            )}
            <button type="button" aria-label={label("Delete")} onClick={() => setConfirming(entry.id)}>
              Delete
            </button>
          </>
        )}
      </Card>
    );
  };

  const bests = entries.filter((e) => e.kind === "best");
  const saved = entries.filter((e) => e.kind === "saved");
  const bestLongest = longestOf(bests);
  const savedLongest = longestOf(saved);
  const houseFacts = houseReplays.flatMap((h) => {
    const state = houses[h.id];
    return state && "file" in state ? [factsOf(state.file)] : [];
  });
  const houseLongest = longestOf(houseFacts);

  const loadPicked = async (file: File | undefined) => {
    if (!file) return;
    const read = await readReplayFile(file);
    if ("error" in read) {
      setLoadError(read.error);
      return;
    }
    setLoadError(null);
    setLoadedSaved(null);
    setLoaded(read.replay);
  };
  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    void loadPicked(event.dataTransfer.files[0]);
  };

  const heading = (key: string, id: string, text: string) => (
    <h3 id={id} tabIndex={-1} ref={(el) => void (headings.current[key] = el)}>
      {text}
    </h3>
  );

  return (
    <div className={styles.page}>
      <header className={styles.top}>
        <button type="button" onClick={onBack}>Back</button>
        <h2>Replays</h2>
      </header>
      {warning && <p role="status" className={styles.warning}>{warning}</p>}

      <section aria-labelledby="replays-best">
        {heading("best", "replays-best", "Best runs")}
        <ul className={styles.list}>
          {encountersDefaultFirst().map(({ id, displayName }) => {
            const entry = bests.find((e) => e.id === `best:${id}`);
            return (
              <li key={id}>
                {entry ? (
                  libraryCard(entry, bestLongest, "best")
                ) : (
                  <div className={`${styles.card} ${styles.empty}`}>
                    <span className={styles.reel} aria-hidden="true" />
                    <div className={styles.body}>
                      <h4 className={styles.name}>{displayName}</h4>
                      <p className={styles.meta}>
                        The best run of this encounter is saved here automatically when you finish a fight.
                      </p>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="replays-saved">
        {heading("saved", "replays-saved", "Saved replays")}
        {saved.length === 0 ? (
          <p className={styles.note}>Nothing saved yet. Press "Save replay" after a fight.</p>
        ) : (
          <ul className={styles.list}>
            {saved.map((entry) => (
              <li key={entry.id}>{libraryCard(entry, savedLongest, "saved")}</li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="replays-house">
        {heading("house", "replays-house", "House replays")}
        <ul className={styles.list}>
          {houseReplays.map((h) => {
            const state = houses[h.id] ?? null;
            const name = houseName(h.id);
            if (state && "file" in state) {
              const file = state.file;
              return (
                <li key={h.id}>
                  <Card name={name} facts={factsOf(file)} longest={houseLongest}>
                    {knownEncounter(file.encounterId) && (
                      <button type="button" aria-label={`Watch ${name}`} onClick={() => onWatch(file)}>
                        Watch
                      </button>
                    )}
                    <button type="button" aria-label={`Download ${name}`} onClick={() => downloadReplay(file)}>
                      Download
                    </button>
                  </Card>
                </li>
              );
            }
            return (
              <li key={h.id}>
                <div className={`${styles.card} ${styles.empty}`}>
                  <span className={styles.reel} aria-hidden="true" />
                  <div className={styles.body}>
                    <h4 className={styles.name}>{name}</h4>
                    <p className={styles.meta}>{state ? state.error : "Loading"}</p>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <section
        aria-labelledby="replays-file"
        className={styles.drop}
        onDragOver={(event) => event.preventDefault()}
        onDrop={onDrop}
      >
        {heading("file", "replays-file", "Load a file")}
        <label className={styles.picker}>
          Load replay file
          <input
            type="file"
            accept=".json,application/json"
            onChange={async (event) => {
              const input = event.currentTarget;
              const file = input.files?.[0];
              // Lets the same file be picked again after a failure.
              input.value = "";
              await loadPicked(file);
            }}
          />
        </label>
        <p className={styles.note}>Or drop a replay file here.</p>
        {loadError && <p role="alert" className={styles.alert}>{loadError}</p>}
        {loaded && (
          <ul className={styles.list}>
            <li>
              <Card name={`Loaded: ${replayNickname(loaded.seed)}`} facts={factsOf(loaded)} longest={seconds(factsOf(loaded))}>
                {knownEncounter(loaded.encounterId) && (
                  <button type="button" onClick={() => onWatch(loaded)}>Watch loaded replay</button>
                )}
                {loadedSaved ? (
                  <button type="button" disabled>Saved as {loadedSaved}</button>
                ) : (
                  <button
                    type="button"
                    disabled={savingLoaded}
                    onClick={async () => {
                      setSavingLoaded(true);
                      const stored = await library.save(loaded, replayNickname(loaded.seed));
                      if (!mounted.current) return;
                      setSavingLoaded(false);
                      if (stored) setLoadedSaved(stored.name);
                      await refresh();
                    }}
                  >
                    Save to my replays
                  </button>
                )}
              </Card>
            </li>
          </ul>
        )}
      </section>
    </div>
  );
}
