import { MAX_VOLUME_PERCENT, MIN_VOLUME_PERCENT, type SoundOptions } from "../../game/config/options";
import { useOptions } from "./OptionsContext";
import styles from "./OptionsDialog.module.css";

type Switch = Exclude<keyof SoundOptions, "volumePercent">;

/** The effects under "All sound effects", which overrides them without changing them (DC-V63-21). */
const EFFECTS: readonly (readonly [Switch, string])[] = [
  ["almostHit", "Almost hit"],
  ["hitOnEnemy", "Hit on enemy"],
  ["hitOnPlayer", "Hit on you"],
  ["enemyShots", "Enemy shots"],
  ["lowHealthHeartbeat", "Low-health heartbeat"],
];

export function SoundsTab() {
  const { options, update } = useOptions();
  const { sounds } = options;
  const set = (change: Partial<SoundOptions>) =>
    update((now) => ({ ...now, sounds: { ...now.sounds, ...change } }));
  const toggle = (key: Switch, label: string) => (
    <label key={key} className={styles.switch}>
      <input type="checkbox" checked={sounds[key]} onChange={(event) => set({ [key]: event.target.checked })} />
      {label}
    </label>
  );
  return (
    <>
      <div className={styles.slider}>
        <label htmlFor="options-volume">Volume</label>
        <input
          id="options-volume"
          type="range"
          min={MIN_VOLUME_PERCENT}
          max={MAX_VOLUME_PERCENT}
          value={sounds.volumePercent}
          onChange={(event) => set({ volumePercent: Number(event.target.value) })}
        />
        <output htmlFor="options-volume">{sounds.volumePercent}%</output>
      </div>
      {toggle("muted", "Mute")}
      {toggle("music", "Music")}
      {toggle("allEffects", "All sound effects")}
      <fieldset className={styles.nested} disabled={!sounds.allEffects} aria-label="Sound effects">
        {EFFECTS.map(([key, label]) => toggle(key, label))}
      </fieldset>
    </>
  );
}
