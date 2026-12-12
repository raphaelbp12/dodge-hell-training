import type { Medal } from "./medals";
import styles from "./Medals.module.css";

// A flat-topped hexagon in a 48 x 48 box: the hive cell every medal is cast in.
const OUTER = "13,3 35,3 46,24 35,45 13,45 2,24";
const INNER = "15,7 33,7 42,24 33,41 15,41 6,24";

/** One hexagonal medal; `lit` false draws the dim locked cast. */
export function MedalToken({ medal, lit }: { medal: Medal; lit: boolean }) {
  return (
    <svg
      className={`${styles.token} ${lit ? styles[medal.tier] : styles.locked}`}
      viewBox="0 0 48 48"
      aria-hidden="true"
    >
      <polygon className={styles.rim} points={OUTER} />
      <polygon className={styles.face} points={INNER} />
      <path className={styles.glyph} d={medal.glyph} transform="translate(12 12)" />
    </svg>
  );
}
