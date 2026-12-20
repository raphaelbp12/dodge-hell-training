import styles from "../App.module.css";

/** Keys, the short action the fight overlays show, and the fuller line of the Keys list when it says more. */
type KeyEntry = readonly [keys: readonly string[], action: string, detail?: string];
type KeyGroup = readonly [title: string, entries: readonly KeyEntry[]];

/** The one list of keys: the overlays, the Options dialog and the Help page all read it. */
const FIGHT_GROUPS: readonly KeyGroup[] = [
  [
    "Fight",
    [
      [["WASD"], "Move"],
      [["Mouse"], "Aim weapon"],
      [["R"], "Retry", "Retry at once. In a Challenge run: restart the run"],
      [["Esc"], "Pause", "Pause / resume, or close Options"],
      [["K"], "Options", "Open / close Options (in a replay it plays and pauses)"],
    ],
  ],
  [
    "Camera and view",
    [
      [["Q", "E"], "Rotate camera", "Rotate camera counter-clockwise / clockwise"],
      [["Z"], "Reset camera", "Reset camera angle"],
      [["O", "P"], "Zoom", "Zoom out / in"],
      [["H"], "Hide overlays", "Hide / show hit zone, status chips and time"],
    ],
  ],
];

const OTHER_GROUPS: readonly KeyGroup[] = [
  [
    "Menus",
    [
      [["Enter"], "Start the fight or the run"],
      [["A", "D"], "Challenge page: change the difficulty (the left and right arrows too)"],
    ],
  ],
  [
    "Replay playback",
    [
      [["Space", "K"], "Play / pause (play again at the end)"],
      [["←", "→"], "Back / forward 5 seconds"],
      [["Shift+←", "Shift+→"], "Previous / next hit"],
      [[",", "."], "Previous / next frame"],
      [["↓", "↑"], "Slower / faster"],
    ],
  ],
];

function Keys({ names }: { names: readonly string[] }) {
  return names.map((name) => <kbd key={name}>{name}</kbd>);
}

/** The fight's keys on the countdown and on the pause card: one line, or one column, for each group. */
export function KeyHints({ retryLabel = "Retry" }: { retryLabel?: string }) {
  return (
    <div className={styles.keyHints} role="group" aria-label="Fight keys">
      {FIGHT_GROUPS.map(([title, entries]) => (
        <dl key={title}>
          {entries.map(([names, action]) => (
            <div key={action}>
              <dt>
                <Keys names={names} />
              </dt>
              <dd>{action === "Retry" ? retryLabel : action}</dd>
            </div>
          ))}
        </dl>
      ))}
    </div>
  );
}

/** Every key, grouped by where it works: the body of the Options dialog's Keys tab and of the Help page. */
export function KeyList() {
  return [...FIGHT_GROUPS, ...OTHER_GROUPS].map(([title, entries]) => (
    <section key={title}>
      <h3>{title}</h3>
      <dl className={styles.defs}>
        {entries.map(([names, action, detail]) => (
          <div key={action}>
            <dt>
              <Keys names={names} />
            </dt>
            <dd>{detail ?? action}</dd>
          </div>
        ))}
      </dl>
    </section>
  ));
}
