import type { EncounterConfig } from "../../game/config/encounter";
import { ArenaPlate } from "../ArenaPlate";
import { PhasePreview } from "../PhasePreview";
import styles from "./Home.module.css";

type Props = Readonly<{ config: EncounterConfig; phaseIndex: number; caption?: string }>;

/** The framed arena window with the live phase preview, on Training and on the Challenge landing. */
export function PreviewWindow({ config, phaseIndex, caption }: Props) {
  return (
    <div className={styles.window}>
      <div className={styles.windowView}>
        <ArenaPlate arena={config.arena} />
        <PhasePreview config={config} phaseIndex={phaseIndex} />
      </div>
      <span className={styles.corners} aria-hidden="true" />
      {caption && (
        <p className={styles.caption} aria-hidden="true">
          {caption}
        </p>
      )}
    </div>
  );
}
