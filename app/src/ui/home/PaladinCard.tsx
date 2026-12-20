import { derivePlayerStats, PALADIN_STATS } from "../../game/config/stats";
import { useOptions } from "../options/OptionsContext";
import styles from "./Home.module.css";

/** The Paladin's authored equipment, matching `PALADIN_EQUIPMENT_BONUSES`. */
const PALADIN_EQUIPMENT = [
  ["Weapon", "Archon Sword"],
  ["Armour", "Vengeance Armor"],
  ["Ability", "Seal of the Divine"],
  ["Ring", "Ring of Paramount Health"],
] as const;

export function PaladinCard() {
  const speed = useOptions().options.playerSpeedStat;
  const derived = derivePlayerStats({ ...PALADIN_STATS, speed });
  const stats = [
    [PALADIN_STATS.healthHp, "HP"],
    [PALADIN_STATS.vitality, "VIT"],
    [speed, "SPD"],
    [PALADIN_STATS.defense, "DEF"],
    [derived.speedTilesPerSecond.toFixed(1), "tiles/s"],
    [derived.regenerationHpPerSecond.toFixed(1), "HP/s regeneration"],
  ] as const;
  return (
    <section className={`${styles.panel} ${styles.paladin}`} aria-labelledby="preset-title">
      <p className={styles.panelKicker}>Your character</p>
      <h2 id="preset-title">Paladin</h2>
      <ul className={styles.stats} aria-label="Paladin stats">
        {stats.map(([value, unit]) => (
          <li key={unit}>
            <strong>{value}</strong> <span>{unit}</span>
          </li>
        ))}
      </ul>
      <ul className={styles.slots} aria-label="Equipment">
        {PALADIN_EQUIPMENT.map(([slot, item]) => (
          <li key={item}>
            <span aria-hidden="true">{slot}</span>
            {item}
          </li>
        ))}
      </ul>
    </section>
  );
}
