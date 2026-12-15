import { Changelog } from "./Changelog";
import { Footer } from "./Footer";
import styles from "./home/Home.module.css";

/** The changelog and the references, at the bottom of every page. */
export function PageFooter() {
  return (
    <div className={styles.quiet}>
      <Changelog />
      <Footer />
    </div>
  );
}
