import { useCallback, useEffect, useRef, useState, type DragEvent, type ReactNode } from "react";
import { playlistRulesVersion } from "../../game/config/challenge-entry";
import { speedRulesVersion } from "../../game/config/drill";
import { ENCOUNTER_LIST, encounterConfigOf } from "../../game/config/encounter";
import { PALADIN_STATS } from "../../game/config/stats";
import { PLAYLISTS, type Playlist } from "../../game/config/playlists";
import type { AnyReplayFile } from "../../game/replay/replay";
import {
  REPLAY_NAME_MAX_LENGTH,
  replayFactsOf,
  type ReplayEntry,
  type ReplayFacts,
  type ReplayLibrary,
} from "../../storage/replays";
import { downloadReplay } from "../downloadReplay";
import { formatSeconds } from "../format";
import { readReplayFile } from "../readReplayFile";
import { encountersDefaultFirst } from "../home/bossCards";
import { PageFooter } from "../PageFooter";
import { HOUSE_REPLAYS, isBotReplay, type HouseReplay } from "./houseReplays";
import { replayNickname, replayTitle } from "./replayNames";
import styles from "./Replays.module.css";

type Props = Readonly<{
  library: ReplayLibrary;
  onWatch: (file: AnyReplayFile) => void;
  houseReplays?: readonly HouseReplay[];
}>;

type Facts = ReplayFacts & Readonly<{ savedAtIso?: string }>;

type House = { file: AnyReplayFile } | { error: string } | null;

const seconds = (f: Facts) => f.durationSteps * f.fixedStepSeconds;
const houseName = (id: string) =>
  id.replace(/-/g, " ").replace(/\b[a-z]/g, (c) => c.toUpperCase());

/** A best run is named after what was played, and so is a saved replay that still has its old seed nickname. */
const shownName = (entry: ReplayEntry) =>
  entry.kind !== "saved" || entry.name === replayNickname(entry.seed) ? replayTitle(entry) : entry.name;

const runRules: Record<string, string> = {};
/** Resolving a playlist applies each fight's difficulty, so it is done once per playlist. */
const currentRunRules = (playlist: Playlist) => (runRules[playlist.id] ??= playlistRulesVersion(playlist));

function Card(props: {
  name: string;
  facts: Facts;
  longest: number;
  children?: ReactNode;
  extra?: ReactNode;
}) {
  const { facts } = props;
  const { run } = facts;
  const subject = replayTitle(facts);
  const playlist = run && PLAYLISTS.find((p) => p.id === run.playlistId);
  const completed = run
    ? playlist !== undefined && run.fightsCleared >= playlist.entries.length
    : facts.outcome === "cleared";
  const outcome = run
    ? completed
      ? "Completed"
      : `${run.fightsCleared}${playlist ? ` of ${playlist.entries.length}` : ""} fights cleared`
    : completed
      ? "Cleared"
      : facts.outcome === "death"
        ? "Slain"
        : "Recording";
  const speed = facts.playerSpeedStat ?? PALADIN_STATS.speed;
  const older = run
    ? playlist !== undefined && facts.rulesVersion !== currentRunRules(playlist)
    : ENCOUNTER_LIST.some((e) => e.id === facts.encounterId) &&
      facts.rulesVersion !== speedRulesVersion(encounterConfigOf(facts.encounterId).rulesVersion, speed);
  return (
    <div className={styles.card} data-outcome={facts.outcome ?? "unknown"}>
      <span className={styles.screen} aria-hidden="true" />
      <div className={styles.body}>
        <h4 className={styles.name}>{props.name}</h4>
        <p className={styles.meta}>
          {subject !== props.name && <span>{subject}</span>}
          <span>{outcome}</span>
          {speed !== PALADIN_STATS.speed && <span>{speed} SPD</span>}
          <span>{formatSeconds(seconds(facts), 1)}</span>
          <span>{facts.hitsTaken} {facts.hitsTaken === 1 ? "hit" : "hits"}</span>
          {completed && facts.hitsTaken === 0 && (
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

/** A shelf slot with no replay in it. */
const placeholder = (name: string, text: string) => (
  <div className={`${styles.card} ${styles.empty}`}>
    <span className={styles.screen} aria-hidden="true" />
    <div className={styles.body}>
      <h4 className={styles.name}>{name}</h4>
      <p className={styles.meta}>{text}</p>
    </div>
  </div>
);

export function ReplaysScreen({ library, onWatch, houseReplays = HOUSE_REPLAYS }: Props) {
  const [entries, setEntries] = useState<readonly ReplayEntry[]>([]);
  const [warning, setWarning] = useState<string | null>(library.warning);
  const [notice, setNotice] = useState<{ id: string; text: string } | null>(null);
  const [renaming, setRenaming] = useState<{ id: string; text: string } | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [houses, setHouses] = useState<Record<string, House>>({});
  const [loaded, setLoaded] = useState<AnyReplayFile | null>(null);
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

  const fetchFile = async (id: string): Promise<AnyReplayFile | null> => {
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

  /** A stored entry with its buttons; `kind` names the shelf whose heading takes focus after a delete. */
  const libraryCard = (entry: ReplayEntry, longest: number, kind: string) => {
    const name = shownName(entry);
    const label = (verb: string) => `${verb} ${name}`;
    const isRenaming = renaming?.id === entry.id;
    const mine = notice?.id === entry.id ? notice.text : null;
    return (
      <Card
        name={name}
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
              aria-label={`New name for ${name}`}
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
                onClick={() => setRenaming({ id: entry.id, text: name })}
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

  const runs = entries.filter((e) => e.kind === "challenge");
  const bests = entries.filter((e) => e.kind === "best");
  const saved = entries.filter((e) => e.kind === "saved");
  const runLongest = longestOf(runs);
  const bestLongest = longestOf(bests);
  const savedLongest = longestOf(saved);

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

  /** A shelf of files bundled with the app (`app/replays/`). */
  const bundledShelf = (key: string, title: string, list: readonly HouseReplay[]) => {
    const fileOf = (h: HouseReplay) => {
      const state = houses[h.id];
      return state && "file" in state ? state.file : null;
    };
    const longest = longestOf(list.flatMap((h) => fileOf(h) ?? []).map(replayFactsOf));
    return (
      <section aria-labelledby={`replays-${key}`}>
        {heading(key, `replays-${key}`, title)}
        {list.length === 0 && <p className={styles.note}>None selected yet.</p>}
        <ul className={styles.list}>
          {list.map((h) => {
            const file = fileOf(h);
            const state = houses[h.id];
            if (!file)
              return (
                <li key={h.id}>
                  {placeholder(houseName(h.id), state && "error" in state ? state.error : "Loading")}
                </li>
              );
            const facts = replayFactsOf(file);
            const name = replayTitle(facts);
            return (
              <li key={h.id}>
                <Card name={name} facts={facts} longest={longest}>
                  {knownEncounter(facts.encounterId) && (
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
          })}
        </ul>
      </section>
    );
  };

  const loadedFacts = loaded && replayFactsOf(loaded);

  return (
    <div className={styles.page}>
      <header className={styles.top}>
        <h2>Replays</h2>
      </header>
      {warning && <p role="status" className={styles.warning}>{warning}</p>}

      <section aria-labelledby="replays-challenge">
        {heading("challenge", "replays-challenge", "Your best challenges")}
        <ul className={styles.list}>
          {PLAYLISTS.map(({ id, displayName }) => {
            const entry = runs.find((e) => e.id === `challenge:${id}`);
            return (
              <li key={id}>
                {entry
                  ? libraryCard(entry, runLongest, "challenge")
                  : placeholder(
                      displayName,
                      "The best run of this difficulty is saved here automatically when a Challenge run ends.",
                    )}
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="replays-best">
        {heading("best", "replays-best", "Your best trainings")}
        <ul className={styles.list}>
          {encountersDefaultFirst().map(({ id, displayName }) => {
            const entry = bests.find((e) => e.id === `best:${id}`);
            return (
              <li key={id}>
                {entry
                  ? libraryCard(entry, bestLongest, "best")
                  : placeholder(
                      displayName,
                      "The best run of this encounter is saved here automatically when you finish a fight.",
                    )}
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="replays-saved">
        {heading("saved", "replays-saved", "Your saved replays")}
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

      {bundledShelf("bots", "Bot runs", houseReplays.filter(isBotReplay))}
      {bundledShelf(
        "community",
        "Selected community runs",
        houseReplays.filter((h) => !isBotReplay(h)),
      )}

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
        {loaded && loadedFacts && (
          <ul className={styles.list}>
            <li>
              <Card name={`Loaded: ${replayTitle(loadedFacts)}`} facts={loadedFacts} longest={seconds(loadedFacts)}>
                {knownEncounter(loadedFacts.encounterId) && (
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
                      const stored = await library.save(loaded, replayTitle(loadedFacts));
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
      <PageFooter />
    </div>
  );
}
