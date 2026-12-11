import { HelpMark } from "./HelpMark";
import * as help from "./helpText";
import { formatSeconds } from "./formatUnits";
import { SegmentSelect } from "./SegmentSelect";
import type { Segment, SegmentWindow, StudyV6 } from "./study";
import styles from "./TaggerRoute.module.css";


/**
 * Plan V20 step 85.3: the Structure step. Boundaries, telegraph ends and
 * invulnerable spans, each added at the presented frame. The panel holds no
 * study state; every change goes through the route's callbacks.
 */
export function StructurePanel({
  study,
  segments,
  windows,
  mediaTime,
  frameRate,
  hasVideo,
  onSegmentStartsHere,
  onTelegraphEndsHere,
  onToggleInvulnerable,
  onSetBoundarySegment,
  onRemoveBoundary,
  onRemoveSpan,
  onSeek,
}: Readonly<{
  study: StudyV6;
  segments: readonly Segment[];
  windows: readonly SegmentWindow[];
  mediaTime: number;
  frameRate: number | null;
  hasVideo: boolean;
  onSegmentStartsHere: () => void;
  onTelegraphEndsHere: () => void;
  onToggleInvulnerable: () => void;
  onSetBoundarySegment: (index: number, segmentId: string) => void;
  onRemoveBoundary: (index: number) => void;
  onRemoveSpan: (index: number) => void;
  onSeek: (seconds: number) => void;
}>) {
  const rows = study.boundaries
    .map((boundary, index) => ({ boundary, index }))
    .sort((first, second) => second.boundary.timeSeconds - first.boundary.timeSeconds);
  const openSpan = study.statusSpans.some((span) => span.outSeconds === null);
  const frames = (value: number) =>
    frameRate === null ? "" : `, ${Math.round(value * frameRate)} frames`;
  const windowEnd = (timeSeconds: number) =>
    windows.find((window) => window.startSeconds === timeSeconds)?.endSeconds;
  return (
    <section className={styles.inspectorPanel} aria-labelledby="structure-title">
      <div className={styles.headingRow}>
        <h2 id="structure-title">Structure</h2>
      </div>
      <p className={styles.note}>
        Mark the frame each phase or sub-phase is entered. Every later mark takes its segment from
        these.
      </p>
      <p>
        <button type="button" onClick={onSegmentStartsHere} disabled={!hasVideo}>
          Segment starts here <kbd aria-hidden="true">S</kbd>
        </button>
        <HelpMark text={help.HELP_SEGMENT_STARTS_HERE} />{" "}
        <button type="button" onClick={onTelegraphEndsHere} disabled={!hasVideo}>
          Telegraph ends here <kbd aria-hidden="true">T</kbd>
        </button>
        <HelpMark text={help.HELP_TELEGRAPH_ENDS_HERE} />
      </p>
      {rows.length === 0 ? (
        <p className={styles.empty}>No boundaries yet.</p>
      ) : (
        <div className={styles.tableWrap}>
          <table className={`${styles.table} ${styles.compactTable}`}>
            <thead>
              <tr>
                <th scope="col">Time</th>
                <th scope="col">
                  Segment <HelpMark text={help.HELP_BOUNDARY_SEGMENT} />
                </th>
                <th scope="col">Telegraph (measured)</th>
                <th scope="col">Window ends</th>
                <th scope="col">
                  <span className={styles.visuallyHidden}>Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ boundary, index }) => {
                const end = windowEnd(boundary.timeSeconds);
                return (
                  <tr key={`${index}-${boundary.timeSeconds}`}>
                    <td>
                      <button
                        type="button"
                        onClick={() => onSeek(boundary.timeSeconds)}
                        disabled={!hasVideo}
                        aria-label={`Go to boundary at ${formatSeconds(boundary.timeSeconds)}`}
                      >
                        {boundary.timeSeconds.toFixed(3)}
                      </button>
                    </td>
                    <td>
                      <SegmentSelect
                        label={`Segment of boundary at ${formatSeconds(boundary.timeSeconds)}`}
                        segments={segments}
                        value={boundary.segmentId}
                        onChange={(segmentId) => onSetBoundarySegment(index, segmentId)}
                      />
                    </td>
                    <td>
                      {boundary.telegraphEndSeconds === undefined
                        ? "—"
                        : `${formatSeconds(boundary.telegraphEndSeconds - boundary.timeSeconds)}${frames(
                            boundary.telegraphEndSeconds - boundary.timeSeconds,
                          )}`}
                    </td>
                    <td>{end === undefined ? "—" : formatSeconds(end)}</td>
                    <td>
                      <button
                        type="button"
                        onClick={() => onRemoveBoundary(index)}
                        aria-label={`Remove boundary at ${formatSeconds(boundary.timeSeconds)}`}
                      >
                        Remove
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <h3>Invulnerable spans</h3>
      <p>
        <button type="button" onClick={onToggleInvulnerable} disabled={!hasVideo}>
          {openSpan ? "Invulnerable ends here" : "Invulnerable starts here"}{" "}
          <kbd aria-hidden="true">I</kbd>
        </button>
        <HelpMark text={help.HELP_INVULNERABLE} />
      </p>
      {study.statusSpans.length === 0 ? (
        <p className={styles.empty}>No invulnerable spans yet.</p>
      ) : (
        <ul>
          {study.statusSpans.map((span, index) => (
            <li key={`${index}-${span.inSeconds}`}>
              In {formatSeconds(span.inSeconds)}, out{" "}
              {span.outSeconds === null
                ? `open (now ${formatSeconds(mediaTime)})`
                : `${formatSeconds(span.outSeconds)}, ${formatSeconds(span.outSeconds - span.inSeconds)} long`}{" "}
              <button
                type="button"
                onClick={() => onRemoveSpan(index)}
                aria-label={`Remove invulnerable span at ${formatSeconds(span.inSeconds)}`}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
