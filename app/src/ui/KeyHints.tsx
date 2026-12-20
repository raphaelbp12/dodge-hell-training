import { DEFAULT_KEY_BINDINGS, type ActionId, type KeyBindings } from "../game/config/key-bindings";
import styles from "../App.module.css";
import { useOptions } from "./options/OptionsContext";

/** Keys, the short action the fight overlays show, and the fuller line of the Keys list when it says more. */
type KeyEntry = readonly [keys: readonly string[], action: string, detail?: string];
type KeyGroup = readonly [title: string, entries: readonly KeyEntry[]];

const MOVE_ACTIONS: readonly ActionId[] = ["moveUp", "moveLeft", "moveDown", "moveRight"];

/** The one list of keys: the overlays, the Options dialog and the Help page all read it. */
function fightGroups(bindings: KeyBindings): readonly KeyGroup[] {
  const keys = (...actions: readonly ActionId[]) => actions.map((action) => bindings[action].label);
  const untouched = MOVE_ACTIONS.every(
    (action) =>
      bindings[action].code === DEFAULT_KEY_BINDINGS[action].code &&
      bindings[action].label === DEFAULT_KEY_BINDINGS[action].label,
  );
  return [
    [
      "Fight",
      [
        [untouched ? ["WASD"] : keys(...MOVE_ACTIONS), "Move"],
        [["Mouse"], "Aim weapon"],
        [keys("retry"), "Retry", "Retry at once. In a Challenge run: restart the run"],
        [["Esc"], "Pause", "Pause / resume, or close Options"],
        [["K"], "Options", "Open / close Options (in a replay it plays and pauses)"],
      ],
    ],
    [
      "Camera and view",
      [
        [keys("rotateLeft", "rotateRight"), "Rotate camera", "Rotate camera counter-clockwise / clockwise"],
        [keys("resetCamera"), "Reset camera", "Reset camera angle"],
        [keys("zoomOut", "zoomIn"), "Zoom", "Zoom out / in"],
        [keys("hideOverlays"), "Hide overlays", "Hide / show hit zone, status chips and time"],
      ],
    ],
  ];
}

/** The Fight lines no player can change. */
const FIXED_FIGHT_ACTIONS = new Set(["Aim weapon", "Pause", "Options"]);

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
  return names.map((name, index) => <kbd key={index}>{name}</kbd>);
}

/** The fight's keys on the countdown and on the pause card: one line, or one column, for each group. */
export function KeyHints({ retryLabel = "Retry" }: { retryLabel?: string }) {
  const { options } = useOptions();
  return (
    <div className={styles.keyHints} role="group" aria-label="Fight keys">
      {fightGroups(options.keys).map(([title, entries]) => (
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

/**
 * Every key, grouped by where it works: the body of the Help page. With `fixedOnly`, the read-only
 * part of the Options dialog's Keys tab.
 */
export function KeyList({ fixedOnly = false }: { fixedOnly?: boolean }) {
  const { options } = useOptions();
  const [fight, camera] = fightGroups(options.keys);
  const fixed: KeyGroup = ["Fixed fight keys", fight[1].filter(([, action]) => FIXED_FIGHT_ACTIONS.has(action))];
  return [...(fixedOnly ? [fixed] : [fight, camera]), ...OTHER_GROUPS].map(([title, entries]) => (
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
