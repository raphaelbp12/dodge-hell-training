import type { GraphicsOptions } from "../../game/config/options";
import { prefersReducedMotion } from "../../game/reduced-motion";
import { useOptions } from "./OptionsContext";
import styles from "./OptionsDialog.module.css";

type Switch = keyof GraphicsOptions;

/** The switches under "All effects", which overrides them without changing them (DC-V63-21), with a line where the name does not say it. */
const EFFECTS: readonly (readonly [Switch, string, string?])[] = [
  ["screenShake", "Screen shake"],
  ["weaponBeam", "Weapon beam", "The circle at the tip stays."],
  ["particles", "Particles"],
  ["projectileGlow", "Projectile glow"],
  ["playerStatuses", "Player statuses"],
  ["screenFlashes", "Screen flashes"],
  ["animatedBackground", "Animated background"],
  ["phaseBanner", "Phase banner"],
];

export function GraphicsTab() {
  const { options, update } = useOptions();
  const { graphics } = options;
  const toggle = (key: Switch, label: string, note?: string) => (
    <div key={key}>
      <label className={styles.switch}>
        <input
          type="checkbox"
          checked={graphics[key]}
          aria-describedby={note ? `options-${key}-note` : undefined}
          onChange={(event) => {
            const checked = event.target.checked;
            update((now) => ({ ...now, graphics: { ...now.graphics, [key]: checked } }));
          }}
        />
        {label}
      </label>
      {note && (
        <p id={`options-${key}-note`} className={styles.note}>
          {note}
        </p>
      )}
    </div>
  );
  return (
    <>
      {prefersReducedMotion() && (
        <p className={styles.note}>Some effects are off because your system asks for reduced motion.</p>
      )}
      {toggle("allEffects", "All effects", "Attack warnings always stay.")}
      <fieldset className={styles.nested} disabled={!graphics.allEffects} aria-label="Effects">
        {EFFECTS.map(([key, label, note]) => toggle(key, label, note))}
      </fieldset>
      <h3>Numbers and bars</h3>
      {toggle("damageNumbers", "Damage numbers")}
      {toggle("healthBars", "Health bars")}
    </>
  );
}
