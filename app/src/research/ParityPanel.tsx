import type { ReactNode } from "react";
import { formatSeconds } from "./formatUnits";
import { HelpMark } from "./HelpMark";
import * as help from "./helpText";
import type { ParityReport, ValueChange } from "./parity";
import styles from "./TaggerRoute.module.css";

const FIELD_NAMES: Readonly<Record<ValueChange["field"], string>> = {
  telegraphSeconds: "telegraph",
  invulnerableOnEnterSeconds: "invulnerable",
  durationSeconds: "duration",
  exitAfterSeconds: "exit after",
};

const valueText = (value: number | null) => (value === null ? "none" : formatSeconds(value));

function ListSection<T>({
  title,
  empty,
  label,
  items,
  render,
}: Readonly<{
  title: string;
  empty: string;
  label: string;
  items: readonly T[];
  render: (item: T) => ReactNode;
}>) {
  return (
    <>
      <h4>{title}</h4>
      {items.length === 0 ? (
        <p className={styles.note}>{empty}</p>
      ) : (
        <ul aria-label={label}>{items.map(render)}</ul>
      )}
    </>
  );
}

/**
 * Plan V23 Q19: the read-only parity panel in the Reconcile step. It lists
 * whether the game will fire each exported track's marks, the tracks export
 * drops, the segment values it changes and the later windows whose marks
 * differ from the first. It never blocks the export; a time seeks there.
 */
export function ParityPanel({
  report,
  onSeek,
}: Readonly<{ report: ParityReport | null; onSeek: (seconds: number) => void }>) {
  const seek = (time: number) => (
    <button type="button" onClick={() => onSeek(time)}>
      {formatSeconds(time)}
    </button>
  );
  return (
    <section aria-labelledby="parity-title">
      <h3 id="parity-title">
        Parity <HelpMark text={help.HELP_PARITY} />
      </h3>
      {report === null ? (
        <p className={styles.note}>The export has an error, so parity cannot be checked.</p>
      ) : (
        <>
          <ListSection
            title="The game fires the marks"
            empty="No track is exported yet."
            label="Track parity"
            items={report.tracks}
            render={(track) => (
              <li key={track.trackId}>
                {track.segmentId} {track.trackId}:{" "}
                {track.firstMismatchSeconds === null ? (
                  "matches"
                ) : (
                  <>differs first at {seek(track.firstMismatchSeconds)}</>
                )}
              </li>
            )}
          />
          <ListSection
            title="Dropped tracks"
            empty="No track is dropped."
            label="Dropped tracks"
            items={report.dropped}
            render={(track) => (
              <li key={track.trackId}>
                {track.segmentId} {track.trackId}: no volley mark in its first window
              </li>
            )}
          />
          <ListSection
            title="Changed segment values"
            empty="No segment value changes."
            label="Changed segment values"
            items={report.valueChanges}
            render={(change) => (
              <li key={`${change.segmentId}-${change.field}`}>
                {change.segmentId} {FIELD_NAMES[change.field]}: {valueText(change.shipped)} to{" "}
                {valueText(change.exported)}
              </li>
            )}
          />
          <ListSection
            title="Later windows that differ"
            empty="Every later window matches its first window."
            label="Later windows that differ"
            items={report.laterWindows}
            render={(window) => (
              <li key={`${window.trackId}-${window.windowStartSeconds}`}>
                {window.trackId} in the window from {formatSeconds(window.windowStartSeconds)}: differs
                first at {seek(window.firstDifferenceSeconds)}
              </li>
            )}
          />
        </>
      )}
    </section>
  );
}
