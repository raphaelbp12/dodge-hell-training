import type { CSSProperties, RefObject } from "react";
import type { EncounterConfig } from "../../game/config/encounter";
import type { PlayerSkinId } from "../../game/config/skins";
import type { DrillSelection } from "../../game/models";
import type { HistorySnapshot } from "../../storage/attempts";
import type { EarnedMedal } from "../../storage/achievements";
import { MedalCase } from "../achievements/MedalCase";
import { History } from "../History";
import { PageFooter } from "../PageFooter";
import { PhaseDossier } from "../PhaseDossier";
import { PhaseSelector, type PhaseOption } from "../PhaseSelector";
import { BossSelect } from "./BossSelect";
import { cardOf } from "./bossCards";
import { FightPicker } from "./FightPicker";
import { PaladinCard } from "./PaladinCard";
import { PreviewWindow } from "./PreviewWindow";
import styles from "./Home.module.css";

type Props = Readonly<{
  encounterId: string;
  config: EncounterConfig;
  phases: readonly PhaseOption[];
  shownPhaseIndex: number;
  drill: DrillSelection | null;
  historySnapshot: HistorySnapshot;
  earnedMedals: readonly EarnedMedal[];
  rulesVersion: string;
  startButton: RefObject<HTMLButtonElement | null>;
  onSelectEncounter: (id: string) => void;
  onDrillChange: (drill: DrillSelection | null) => void;
  onPreviewPhase: (index: number | null) => void;
  onStart: () => void;
  skin: PlayerSkinId;
  onSkinChange: (skin: PlayerSkinId) => void;
}>;

/** The Training page: the arena stage with Start and the phases on it, the boss portals, then intel and records. */
export function HomeScreen(props: Props) {
  const { config, phases, shownPhaseIndex, startButton } = props;
  const card = cardOf(props.encounterId);
  return (
    <div
      className={styles.home}
      // The selected boss lends the whole screen its accent.
      style={{ "--accent": card.accent } as CSSProperties}
    >
      <section className={styles.hero} aria-label="Encounter selection">
        <div className={styles.stage}>
          <PreviewWindow config={config} phaseIndex={shownPhaseIndex} />
          <div className={styles.stageLead}>
            <h1 className={styles.bossName}>{card.displayName}</h1>
            {card.unpolished && (
              <p className={styles.note}>
                <span className={styles.tag}>Unpolished</span> This fight still needs tuning.
              </p>
            )}
            <div className={styles.cta}>
              <button
                ref={startButton}
                className={styles.start}
                type="button"
                onClick={props.onStart}
              >
                Start
              </button>
              <span className={styles.keyHint} aria-hidden="true">
                <kbd>Enter</kbd>
              </span>
            </div>
          </div>
          <div className={styles.stagePicks}>
            {card.encounterIds.length > 1 ? (
              <FightPicker
                encounterIds={card.encounterIds}
                selectedId={props.encounterId}
                onSelect={props.onSelectEncounter}
              />
            ) : (
              <PhaseSelector
                mode="home"
                phases={phases}
                drill={props.drill}
                onChange={props.onDrillChange}
                onPreviewPhase={props.onPreviewPhase}
              />
            )}
          </div>
        </div>
        <BossSelect
          selectedId={props.encounterId}
          records={props.historySnapshot.records}
          onSelect={props.onSelectEncounter}
        />
        <div className={styles.intel}>
          <p className={styles.panelKicker}>Boss intel</p>
          <PhaseDossier
            config={config}
            phaseIndex={shownPhaseIndex}
            label={phases[shownPhaseIndex].label}
          />
        </div>
      </section>
      <div className={styles.lower}>
        <PaladinCard skin={props.skin} onSkinChange={props.onSkinChange} />
        <section
          className={`${styles.panel} ${styles.record}`}
          aria-labelledby="record-title"
        >
          <p className={styles.panelKicker}>Hall of records</p>
          <h2 id="record-title">Practice record</h2>
          <History snapshot={props.historySnapshot} rulesVersion={props.rulesVersion} />
        </section>
        <section
          className={`${styles.panel} ${styles.medalPanel}`}
          aria-labelledby="medal-title"
        >
          <p className={styles.panelKicker}>Trophies of the hive</p>
          <h2 id="medal-title">Medal case</h2>
          <MedalCase earned={props.earnedMedals} />
        </section>
      </div>
      <PageFooter />
    </div>
  );
}
