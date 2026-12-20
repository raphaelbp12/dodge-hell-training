import type { CSSProperties } from "react";
import type { AttemptRecord } from "../../storage/attempts";
import { BossArt, PixelArt } from "../art/PixelArt";
import { formatSeconds } from "../format";
import { BOSS_CARDS, BOSS_GROUPS, bestSecondsOf } from "./bossCards";
import styles from "./BossSelect.module.css";

type Props = Readonly<{
  selectedId: string;
  records: readonly AttemptRecord[];
  /** The "Custom bosses" feature flag: without it the Custom group is not shown. */
  customBosses: boolean;
  onSelect: (encounterId: string) => void;
}>;

/** The boss radio group as dungeon portals, RotMG then Custom; each boss stands in front of its portal. */
export function BossSelect({ selectedId, records, customBosses, onSelect }: Props) {
  return (
    <fieldset className={styles.select} aria-label="Encounter">
      {BOSS_GROUPS.filter((group) => customBosses || group !== "Custom").map((group) => {
        const cards = BOSS_CARDS.filter((card) => card.group === group);
        return (
          <div key={group} className={styles.group} style={{ "--cards": cards.length } as CSSProperties}>
            <h2>{group}</h2>
            <div className={styles.row}>
              {cards.map((card) => {
                const selected = card.encounterIds.includes(selectedId);
                const best = bestSecondsOf(card, records);
                return (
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
                      checked={selected}
                      onChange={() => onSelect(card.encounterIds[0])}
                    />
                    <span className={card.encounterIds.length > 1 ? `${styles.art} ${styles.trio}` : styles.art}>
                      {card.portal ? (
                        <>
                          <PixelArt id={card.portal} className={styles.portal} />
                          {card.encounterIds.map((id) => (
                            <BossArt key={id} encounterId={id} className={styles.boss} />
                          ))}
                        </>
                      ) : (
                        <BossArt encounterId={card.encounterIds[0]} className={styles.portal} />
                      )}
                    </span>
                    <span id={`boss-${card.id}`} className={styles.name}>
                      {card.displayName}
                    </span>
                    <span id={`boss-${card.id}-meta`} className={styles.meta}>
                      <span>{card.place}</span>
                      {card.unpolished && <span className={styles.unpolished}>Unpolished</span>}
                      {best !== null && <span className={styles.best}>Best {formatSeconds(best, 1)}</span>}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>
        );
      })}
    </fieldset>
  );
}
