import { PALADIN_DERIVED_STATS, PALADIN_STATS } from "../../game/config/stats";
import {
  PLAYER_SKIN_IDS,
  PLAYER_SKINS,
  type PlayerSkinId,
} from "../../game/config/skins";
import styles from "./Home.module.css";

/** The Paladin's authored equipment, matching `PALADIN_EQUIPMENT_BONUSES`. */
const PALADIN_EQUIPMENT = [
  ["Weapon", "Archon Sword"],
  ["Armour", "Vengeance Armor"],
  ["Ability", "Seal of the Divine"],
  ["Ring", "Ring of Paramount Health"],
] as const;

type Props = Readonly<{
  skin: PlayerSkinId;
  onSkinChange: (skin: PlayerSkinId) => void;
}>;

export function PaladinCard({ skin, onSkinChange }: Props) {
  const stats = [
    [PALADIN_STATS.healthHp, "HP"],
    [PALADIN_STATS.vitality, "VIT"],
    [PALADIN_STATS.speed, "SPD"],
    [PALADIN_STATS.defense, "DEF"],
    [PALADIN_DERIVED_STATS.speedTilesPerSecond.toFixed(1), "tiles/s"],
    [PALADIN_DERIVED_STATS.regenerationHpPerSecond.toFixed(1), "HP/s regeneration"],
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
      <fieldset className={styles.skins}>
        <legend>Look</legend>
        {PLAYER_SKIN_IDS.map((id) => (
          <label key={id}>
            <input
              type="radio"
              name="skin"
              value={id}
              checked={id === skin}
              onChange={() => onSkinChange(id)}
            />
            {PLAYER_SKINS[id].label}
            <small>{PLAYER_SKINS[id].description}</small>
          </label>
        ))}
      </fieldset>
    </section>
  );
}
