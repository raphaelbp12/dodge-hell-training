import type { EarnedMedal } from "../../storage/achievements";
import { MEDALS } from "./medals";
import { MedalToken } from "./MedalToken";
import styles from "./Medals.module.css";

const DATE = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });

/** Every medal, earned ones lit with their date, locked ones dim but described. */
export function MedalCase({ earned }: { earned: readonly EarnedMedal[] }) {
  const when = new Map(earned.map(({ id, earnedAt }) => [id, earnedAt]));
  const count = MEDALS.filter(({ id }) => when.has(id)).length;
  return (
    <>
      <p className={styles.count}>
        {count} of {MEDALS.length} earned
      </p>
      <ul className={styles.case}>
        {MEDALS.map((medal) => {
          const earnedAt = when.get(medal.id);
          return (
            <li
              key={medal.id}
              className={`${styles.entry} ${earnedAt === undefined ? styles.dim : ""}`}
            >
              <MedalToken medal={medal} lit={earnedAt !== undefined} />
              <div>
                <p className={styles.name}>
                  {medal.name}
                  {earnedAt === undefined && (
                    <span className={styles.lockNote}> (locked)</span>
                  )}
                </p>
                <p className={styles.description}>{medal.description}</p>
                {earnedAt !== undefined && (
                  <p className={styles.date}>{DATE.format(earnedAt)}</p>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}
