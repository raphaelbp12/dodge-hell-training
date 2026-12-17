import { BossArt } from "../art/PixelArt";
import styles from "../PhaseSelector.module.css";
import { fightName } from "./bossCards";

type Props = Readonly<{
  encounterIds: readonly string[];
  selectedId: string;
  onSelect: (encounterId: string) => void;
}>;

/** The phases of a boss whose phases are encounters of their own (Oryx 3): exactly one is played. */
export function FightPicker({ encounterIds, selectedId, onSelect }: Props) {
  return (
    <div className={`${styles.panel} ${styles.inline}`}>
      <div className={styles.heading}>
        <h2>Phases</h2>
      </div>
      <fieldset className={styles.options}>
        <legend>Phase selection</legend>
        {encounterIds.map((id) => (
          <label key={id} className={styles.choice}>
            <input type="radio" name="fight" value={id} checked={id === selectedId} onChange={() => onSelect(id)} />
            <BossArt encounterId={id} className={styles.choiceArt} />
            {fightName(id)}
          </label>
        ))}
      </fieldset>
    </div>
  );
}
