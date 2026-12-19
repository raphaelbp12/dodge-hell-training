import {
  CONDITION_DESCRIPTIONS,
  CONDITION_KEYS,
  CONDITION_LABELS,
  INERT_CONDITIONS,
  UNTIL_DEATH_LABEL,
} from "../game/simulation/conditions";
import styles from "../App.module.css";
import { KeyList } from "./KeyHints";

function isInert(key: string) {
  return (INERT_CONDITIONS as readonly string[]).includes(key);
}

type Props = Readonly<{
  customBosses: boolean;
  onCustomBossesChange: (shown: boolean) => void;
}>;

/** The Help page: every key and the feature flags, then what each status effect does in this trainer. */
export function HelpScreen({ customBosses, onCustomBossesChange }: Props) {
  // The effects that change play come first.
  const conditionKeys = [...CONDITION_KEYS.filter((key) => !isInert(key)), ...CONDITION_KEYS.filter(isInert)];
  return (
    <div className={styles.help}>
      <h2>Help</h2>
      <div className={styles.helpColumns}>
        <div>
          <KeyList />
          <section>
            <h3>Feature Flags</h3>
            <label className={styles.mute}>
              <input
                type="checkbox"
                aria-describedby="custom-bosses-note"
                checked={customBosses}
                onChange={(event) => onCustomBossesChange(event.target.checked)}
              />
              Custom bosses
            </label>
            <p id="custom-bosses-note" className={styles.flagNote}>
              Shows the Custom section on the Training page: bosses made for this game.
            </p>
          </section>
        </div>
        <section>
          <h3>Status effects</h3>
          <dl className={styles.defs}>
            {conditionKeys.map((key) => (
              <div key={key}>
                <dt>
                  {CONDITION_LABELS[key]}
                  {isInert(key) && " (inert)"}
                </dt>
                <dd>
                  {CONDITION_DESCRIPTIONS[key]}
                  {key !== "bleeding" && ` Duration when permanent: ${UNTIL_DEATH_LABEL}.`}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
    </div>
  );
}
