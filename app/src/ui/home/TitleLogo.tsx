import styles from "./Home.module.css";

/** The game logo; its text still reads "Dodge Hell Training" as one phrase. */
export function TitleLogo() {
  return (
    <span className={styles.logo}>
      <span className={styles.logoWord}>Dodge Hell</span>{" "}
      <span className={styles.logoKicker}>Training</span>
    </span>
  );
}
