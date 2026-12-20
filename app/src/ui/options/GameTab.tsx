import { MAX_PLAYER_SPEED_STAT, MIN_PLAYER_SPEED_STAT, ROTATION_SPEEDS } from "../../game/config/options";
import { derivePlayerStats, PALADIN_STATS } from "../../game/config/stats";
import { useOptions } from "./OptionsContext";
import styles from "./OptionsDialog.module.css";

const ROTATION_LABELS = { slow: "Slow", normal: "Normal", fast: "Fast" } as const;

export function GameTab() {
  const { options, update } = useOptions();
  const speed = options.playerSpeedStat;
  const travel = derivePlayerStats({ ...PALADIN_STATS, speed }).speedTilesPerSecond;
  const speedText = `${speed} SPD (${travel.toFixed(1)} tiles/s)`;
  return (
    <>
      <div>
        <label className={styles.switch}>
          Player speed
          <input
            type="range"
            min={MIN_PLAYER_SPEED_STAT}
            max={MAX_PLAYER_SPEED_STAT}
            step={1}
            value={speed}
            list="options-speed-marks"
            aria-valuetext={speedText}
            aria-describedby="options-speed-note"
            onChange={(event) => {
              const playerSpeedStat = Number(event.target.value);
              update((now) => ({ ...now, playerSpeedStat }));
            }}
          />
        </label>
        <datalist id="options-speed-marks">
          <option value={PALADIN_STATS.speed} />
        </datalist>
        <output>{speedText}</output>
        <p className={styles.note}>The Paladin's own speed is {PALADIN_STATS.speed} SPD.</p>
        <p id="options-speed-note" className={styles.note}>
          Applies from your next start or retry. Training only.
        </p>
      </div>
      <fieldset className={styles.nested}>
        <legend>Camera rotation</legend>
        {ROTATION_SPEEDS.map((speed) => (
          <label key={speed} className={styles.switch}>
            <input
              type="radio"
              name="options-camera-rotation"
              checked={options.cameraRotationSpeed === speed}
              onChange={() => update((now) => ({ ...now, cameraRotationSpeed: speed }))}
            />
            {ROTATION_LABELS[speed]}
          </label>
        ))}
      </fieldset>
      <label className={styles.switch}>
        <input
          type="checkbox"
          checked={options.startCountdown}
          onChange={(event) => {
            const startCountdown = event.target.checked;
            update((now) => ({ ...now, startCountdown }));
          }}
        />
        Start countdown
      </label>
    </>
  );
}
