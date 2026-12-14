import { useEffect, type CSSProperties } from "react";
import { PLAYBACK_SPEEDS, type PlaybackView } from "../../game/replay/playback";
import {
  fasterSpeed,
  markHeightFraction,
  nextHitTarget,
  positionFraction,
  previousHitTarget,
  slowerSpeed,
  stepsOf,
  SKIP_SECONDS,
  timeLabel,
} from "./transportModel";
import styles from "./ReplayTransport.module.css";

/** One reel turn at 1x, in seconds; faster speeds divide it. Presentation only. */
const REEL_TURN_SECONDS = 3;

type Props = {
  playback: PlaybackView;
  paused: boolean;
  onPlay: () => void;
  onPause: () => void;
  onSeek: (step: number) => void;
  onSeekBy: (deltaSteps: number) => void;
  onSpeed: (speed: number) => void;
  onRestart: () => void;
  keysEnabled?: boolean;
};

const TYPING_TARGET = "input, textarea, select, [contenteditable]";
const ARROW_CODES = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"];

/** True when the focused element handles this key itself, so the shortcut must stand aside. */
function targetOwnsKey(target: EventTarget | null, code: string): boolean {
  if (!(target instanceof Element)) return false;
  const field = target.closest(TYPING_TARGET);
  if (field instanceof HTMLInputElement && field.type === "range") return ARROW_CODES.includes(code);
  if (field) return true;
  return code === "Space" && target.closest("button") !== null;
}

const seekableSteps = (view: PlaybackView) => Math.min(view.totalSteps, view.scannedSteps);

function toggle({ playback, paused, onPlay, onPause, onRestart }: Props) {
  if (playback.atEnd) onRestart();
  else if (paused) onPlay();
  else onPause();
}

function frame({ playback, paused, onPause, onSeekBy }: Props, delta: number) {
  if (!paused && !playback.atEnd) onPause();
  onSeekBy(delta);
}

// Relative to the live step in the scene: the step in `playback` is up to one HUD interval old.
const skip = ({ playback, onSeekBy }: Props, seconds: number) => onSeekBy(stepsOf(seconds, playback));

function jump({ onSeek }: Props, target: number | null) {
  if (target !== null) onSeek(target);
}

const changeSpeed = ({ playback, onSpeed }: Props, next: (speed: number) => number) =>
  onSpeed(next(playback.speed));

export function ReplayTransport(props: Props) {
  const { playback, paused, onSeek, onSeekBy, onSpeed, keysEnabled = true } = props;
  const clampStep = (step: number) => Math.max(0, Math.min(seekableSteps(playback), step));
  const playing = !paused && !playback.atEnd;
  const { onPlay, onPause, onRestart } = props;

  useEffect(() => {
    if (!keysEnabled) return;
    const handlerProps: Props = { playback, paused, onPlay, onPause, onSeek, onSeekBy, onSpeed, onRestart };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (targetOwnsKey(event.target, event.code)) return;
      const handlers: Record<string, () => void> = {
        Space: () => toggle(handlerProps),
        KeyK: () => toggle(handlerProps),
        ArrowLeft: event.shiftKey
          ? () => jump(handlerProps, previousHitTarget(playback))
          : () => skip(handlerProps, -SKIP_SECONDS),
        ArrowRight: event.shiftKey
          ? () => jump(handlerProps, nextHitTarget(playback))
          : () => skip(handlerProps, SKIP_SECONDS),
        Comma: () => frame(handlerProps, -1),
        Period: () => frame(handlerProps, 1),
        ArrowDown: () => changeSpeed(handlerProps, slowerSpeed),
        ArrowUp: () => changeSpeed(handlerProps, fasterSpeed),
      };
      const handler = handlers[event.code];
      if (!handler) return;
      event.preventDefault();
      if ((event.code === "Space" || event.code === "KeyK") && event.repeat) return;
      handler();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [keysEnabled, playback, paused, onPlay, onPause, onSeek, onSeekBy, onSpeed, onRestart]);

  const hits = playback.marks.filter((mark) => mark.kind === "hit").length;
  const previous = previousHitTarget(playback);
  const next = nextHitTarget(playback);
  const total = timeLabel(playback.totalSteps, playback);
  const now = timeLabel(playback.step, playback);
  const scannedPercent = positionFraction(playback.scannedSteps, playback.totalSteps) * 100;
  return (
    <div role="group" aria-label="Replay controls" className={styles.deck}>
      <div
        className={styles.reels}
        aria-hidden="true"
        data-turning={playing}
        style={{ "--reel-seconds": `${REEL_TURN_SECONDS / playback.speed}s` } as CSSProperties}
      >
        <span className={styles.reel} />
        <span className={styles.reel} />
      </div>
      <div className={styles.buttons}>
        <button type="button" onClick={props.onRestart}>Restart</button>
        <button type="button" onClick={() => skip(props, -SKIP_SECONDS)}>Back 5 seconds</button>
        <button type="button" onClick={() => skip(props, SKIP_SECONDS)}>Forward 5 seconds</button>
        <button type="button" onClick={() => frame(props, -1)}>Previous frame</button>
        <button type="button" onClick={() => frame(props, 1)}>Next frame</button>
        <button type="button" className={styles.toggle} onClick={() => toggle(props)}>
          {playing ? "Pause" : "Play"}
        </button>
        <button type="button" disabled={previous === null} onClick={() => jump(props, previous)}>
          Previous hit
        </button>
        <button type="button" disabled={next === null} onClick={() => jump(props, next)}>
          Next hit
        </button>
      </div>
      <div role="radiogroup" aria-label="Playback speed" className={styles.speeds}>
        {PLAYBACK_SPEEDS.map((speed) => (
          <button
            key={speed}
            type="button"
            role="radio"
            aria-checked={playback.speed === speed}
            onClick={() => onSpeed(speed)}
          >
            {speed}x
          </button>
        ))}
      </div>
      <span className={styles.time} aria-label="Replay time">
        {now} / {total}
      </span>
      <div className={styles.timeline}>
        <div className={styles.track} aria-hidden="true">
          {scannedPercent < 100 && (
            <span className={styles.unread} style={{ left: `${scannedPercent}%` }} />
          )}
          {playback.marks.map((mark, index) => {
            const left = `${positionFraction(mark.step, playback.totalSteps) * 100}%`;
            return mark.kind === "hit" ? (
              <span
                key={`h${index}`}
                className={styles.hit}
                style={{ left, height: `${markHeightFraction(mark.damageHp, playback.marks) * 100}%` }}
                title={`${timeLabel(mark.step, playback)}, ${mark.damageHp} damage`}
              />
            ) : (
              <span
                key={`p${mark.step}`}
                className={styles.phase}
                style={{ left }}
                title={`Phase ${mark.phaseIndex + 1}`}
              >
                {mark.phaseIndex + 1}
              </span>
            );
          })}
        </div>
        <input
          type="range"
          className={styles.range}
          aria-label="Replay position"
          aria-valuetext={`${now} of ${total}`}
          min={0}
          max={playback.totalSteps}
          step={1}
          value={playback.step}
          onChange={(event) => onSeek(clampStep(Number(event.target.value)))}
        />
      </div>
      <span className={styles.hidden}>
        {hits} {hits === 1 ? "hit" : "hits"} marked
      </span>
      {playback.verified === null && (
        <span role="status" className={styles.note}>Reading replay...</span>
      )}
      {playback.verified === false && (
        <span role="status" className={styles.note}>
          This playback differs from the recording (hits or length).
        </span>
      )}
    </div>
  );
}
