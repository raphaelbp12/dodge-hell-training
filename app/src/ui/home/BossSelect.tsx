import type { CSSProperties } from "react";
import type { AttemptRecord } from "../../storage/attempts";
import { formatSeconds } from "../format";
import { BossEmblem } from "./BossEmblem";
import { bossCardsOf } from "./bossCards";
import styles from "./BossSelect.module.css";

type Props = Readonly<{
  selectedId: string;
  records: readonly AttemptRecord[];
  onSelect: (id: string) => void;
}>;

/** The encounter radio group as boss cards; each radio is named by the boss alone. */
export function BossSelect({ selectedId, records, onSelect }: Props) {
  return (
    <fieldset className={styles.select} aria-label="Encounter">
      {bossCardsOf(records).map((card) => (
        <label
          key={card.id}
          className={styles.card}
          style={{ "--card-accent": card.accent } as CSSProperties}
        >
          <input
            type="radio"
            name="encounter"
            value={card.id}
            aria-labelledby={`boss-${card.id}`}
            aria-describedby={`boss-${card.id}-meta`}
            checked={selectedId === card.id}
            onChange={() => onSelect(card.id)}
          />
          <span className={styles.emblem}>
            <BossEmblem id={card.id} />
          </span>
          <span id={`boss-${card.id}`} className={styles.name}>
            {card.displayName}
          </span>
          <span id={`boss-${card.id}-meta`} className={styles.meta}>
            <span>
              {card.phaseCount} {card.phaseCount === 1 ? "phase" : "phases"}
            </span>
            {card.bestSeconds !== null && (
              <span className={styles.best}>
                Best {formatSeconds(card.bestSeconds, 1)}
              </span>
            )}
          </span>
        </label>
      ))}
    </fieldset>
  );
}
