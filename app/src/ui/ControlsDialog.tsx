import { Fragment, useEffect, useRef } from "react";
import {
  CONDITION_DESCRIPTIONS,
  CONDITION_KEYS,
  CONDITION_LABELS,
  INERT_CONDITIONS,
  UNTIL_DEATH_LABEL,
} from "../game/simulation/conditions";
import styles from "../App.module.css";

const isInert = (key: string) =>
  (INERT_CONDITIONS as readonly string[]).includes(key);

export function ControlsDialog({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const opener = document.activeElement;
    const element = dialog.current!;
    element.showModal();
    return () => {
      element.close();
      if (opener instanceof HTMLElement && opener.isConnected)
        opener.focus({ preventScroll: true });
    };
  }, []);
  const conditionKeys = [
    ...CONDITION_KEYS.filter((key) => !isInert(key)),
    ...CONDITION_KEYS.filter(isInert),
  ];
  return (
    <dialog
      ref={dialog}
      className={styles.controls}
      aria-labelledby="controls-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onKeyDown={(event) => {
        if (event.key === "Tab") {
          event.preventDefault();
          dialog.current?.querySelector<HTMLButtonElement>("button")?.focus();
        }
      }}
    >
      <h2 id="controls-title">Controls</h2>
      <h3>Keys</h3>
      <dl>
        <dt>
          <kbd>WASD</kbd>
        </dt>
        <dd>Move</dd>
        <dt>
          <kbd>R</kbd>
        </dt>
        <dd>Immediate retry</dd>
        <dt>
          <kbd>O / P</kbd>
        </dt>
        <dd>Zoom out / in</dd>
        <dt>
          <kbd>Q</kbd>
        </dt>
        <dd>Rotate camera counter-clockwise</dd>
        <dt>
          <kbd>E</kbd>
        </dt>
        <dd>Rotate camera clockwise</dd>
        <dt>
          <kbd>Z</kbd>
        </dt>
        <dd>Reset camera angle</dd>
        <dt>
          <kbd>H</kbd>
        </dt>
        <dd>Hide / show hit zone, status chips and time</dd>
        <dt>
          <kbd>Escape</kbd>
        </dt>
        <dd>Pause / resume, or close Controls</dd>
        <dt>
          <kbd>Enter</kbd>
        </dt>
        <dd>Challenge page: start the run</dd>
        <dt>
          <kbd>A</kbd> / <kbd>D</kbd>
        </dt>
        <dd>Challenge page: change the difficulty (the left and right arrows too)</dd>
        <dt>Mute</dt>
        <dd>Hit audio checkbox</dd>
        <dt>Resume</dt>
        <dd>Continue a paused attempt</dd>
        <dt>Start / Retry / Home</dt>
        <dd>Screen actions</dd>
        <dt>Watch replay</dt>
        <dd>Result screen: play the last attempt back</dd>
        <dt>Save replay</dt>
        <dd>Result screen: keep the last attempt in Replays</dd>
        <dt>Download replay (.json)</dt>
        <dd>Result screen: save the last attempt's recording as a file</dd>
        <dt>Replays</dt>
        <dd>Replays page: best runs, saved replays and loading a file</dd>
        <dt>Tab / Shift+Tab</dt>
        <dd>Move focus</dd>
        <dt>Enter / Space</dt>
        <dd>Activate a focused control</dd>
      </dl>
      <h3>Replay playback</h3>
      <dl>
        <dt>
          <kbd>Space / K</kbd>
        </dt>
        <dd>Play / pause (play again at the end)</dd>
        <dt>
          <kbd>Left / Right</kbd>
        </dt>
        <dd>Back / forward 5 seconds</dd>
        <dt>
          <kbd>Shift+Left / Shift+Right</kbd>
        </dt>
        <dd>Previous / next hit</dd>
        <dt>
          <kbd>, / .</kbd>
        </dt>
        <dd>Previous / next frame</dd>
        <dt>
          <kbd>Down / Up</kbd>
        </dt>
        <dd>Slower / faster</dd>
      </dl>
      <h3>Status effects</h3>
      <dl>
        {conditionKeys.map((key) => (
          <Fragment key={key}>
            <dt>
              {CONDITION_LABELS[key]}
              {isInert(key) && " (inert)"}
            </dt>
            <dd>
              {CONDITION_DESCRIPTIONS[key]}
              {key !== "bleeding" && ` Duration when permanent: ${UNTIL_DEATH_LABEL}.`}
            </dd>
          </Fragment>
        ))}
      </dl>
      <button type="button" autoFocus onClick={onClose}>
        Close
      </button>
    </dialog>
  );
}
