import { DiscordLink } from "./DiscordLink";
import styles from "./DiscordCard.module.css";

export function DiscordCard() {
  return (
    <aside className={styles.card}>
      <p>Found a bug or have a suggestion? Tell us on Discord.</p>
      <DiscordLink />
    </aside>
  );
}
