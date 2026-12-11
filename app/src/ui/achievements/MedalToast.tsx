import { useEffect } from "react";
import { MEDALS } from "./medals";
import { MedalToken } from "./MedalToken";
import styles from "./Medals.module.css";

export const MEDAL_TOAST_SECONDS = 4;

/**
 * Announces one newly earned medal. It never takes focus and lets the mouse
 * through, since the weapon aims with the mouse and focus loss pauses the game.
 */
export function MedalToast({ id, onDone }: { id: string | null; onDone: () => void }) {
  useEffect(() => {
    if (id === null) return;
    const timer = window.setTimeout(onDone, MEDAL_TOAST_SECONDS * 1000);
    return () => window.clearTimeout(timer);
  }, [id, onDone]);
  const medal = MEDALS.find((entry) => entry.id === id);
  return (
    <div className={styles.toastRegion} role="status">
      {medal && (
        <div key={medal.id} className={`${styles.toast} ${styles[medal.tier]}`}>
          <MedalToken medal={medal} lit />
          <div>
            <p className={styles.toastKicker}>Medal earned</p>
            <p className={styles.name}>{medal.name}</p>
            <p className={styles.description}>{medal.description}</p>
          </div>
        </div>
      )}
    </div>
  );
}
