import { HelpMark } from "./HelpMark";
import * as help from "./helpText";
import type { SessionListEntry } from "./taggerSessions";
import styles from "./TaggerRoute.module.css";

export function TaggerSessionsTable({
  entries,
  error,
  onRestore,
  onDiscard,
  onDismiss,
}: Readonly<{
  entries: readonly SessionListEntry[];
  error: string | null;
  onRestore: (key: string) => void;
  onDiscard: (key: string) => void;
  onDismiss: () => void;
}>) {
  return (
    <section className={styles.card} aria-labelledby="sessions-title">
      <div className={styles.headingRow}>
        <h2 id="sessions-title">Continue a saved session</h2>
        <HelpMark text={help.HELP_SECTION_SESSIONS} />
      </div>
      {error && (
        <p className={styles.error} role="alert">
          Saved sessions are unavailable: {error}
        </p>
      )}
      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col">File</th>
              <th scope="col">Monster</th>
              <th scope="col">Marks</th>
              <th scope="col">Last saved</th>
              <th scope="col">
                <span className={styles.visuallyHidden}>Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {entries.map((entry) =>
              entry.readable ? (
                <tr key={entry.key}>
                  <td>{entry.fileName}</td>
                  <td>{entry.archetypeId ?? "primary"}</td>
                  <td>{entry.markCount}</td>
                  <td>{new Date(entry.savedAt).toLocaleString()}</td>
                  <td>
                    <button type="button" onClick={() => onRestore(entry.key)}>
                      Restore
                    </button>{" "}
                    <button type="button" onClick={() => onDiscard(entry.key)}>
                      Discard
                    </button>
                  </td>
                </tr>
              ) : (
                <tr key={entry.key}>
                  <td colSpan={4}>Unreadable: {entry.key}</td>
                  <td>
                    <button type="button" onClick={() => onDiscard(entry.key)}>
                      Discard
                    </button>
                  </td>
                </tr>
              ),
            )}
          </tbody>
        </table>
      </div>
      <div className={styles.cardFoot}>
        <p className={styles.note}>
          Sessions save automatically per video file name and stay until
          you discard them.
        </p>
        <button type="button" onClick={onDismiss}>
          Dismiss list
        </button>
      </div>
    </section>
  );
}
