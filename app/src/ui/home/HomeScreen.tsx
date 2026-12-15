import type { CSSProperties, RefObject } from "react";
import type { EncounterConfig } from "../../game/config/encounter";
import { PLAYLISTS, type Playlist } from "../../game/config/playlists";
import type { DrillSelection } from "../../game/models";
import type { HistorySnapshot } from "../../storage/attempts";
import type { EarnedMedal } from "../../storage/achievements";
import { MedalCase } from "../achievements/MedalCase";
import { ArenaPlate } from "../ArenaPlate";
import { Changelog } from "../Changelog";
import { DiscordCard } from "../DiscordCard";
import { Footer } from "../Footer";
import { History } from "../History";
import { PhaseDossier } from "../PhaseDossier";
import { PhasePreview, motionAllowed } from "../PhasePreview";
import { PhaseSelector, type PhaseOption } from "../PhaseSelector";
import { BossSelect } from "./BossSelect";
import { BOSS_ACCENTS } from "./bossCards";
import { PaladinCard } from "./PaladinCard";
import styles from "./Home.module.css";

type Props = Readonly<{
  encounterId: string;
  displayName: string;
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
  onOpenReplays: () => void;
  onStartChallenge: (playlist: Playlist) => void;
}>;

/** The title and boss-select screen shown before an attempt. */
export function HomeScreen(props: Props) {
  const { config, phases, shownPhaseIndex, startButton } = props;
  const accent = BOSS_ACCENTS[props.encounterId];
  return (
    <div
      className={styles.home}
      // The selected boss lends the whole screen its accent.
      style={accent ? ({ "--accent": accent } as CSSProperties) : undefined}
    >
      <div className={styles.quick}>
        <div className={styles.challenge} role="group" aria-label="Challenge run">
          <p className={styles.quickTitle}>
            <strong>Challenge</strong>
            One run, no retries
          </p>
          {PLAYLISTS.map((playlist) => (
            <button
              key={playlist.id}
              type="button"
              data-playlist={playlist.id}
              onClick={() => props.onStartChallenge(playlist)}
            >
              {playlist.displayName}
            </button>
          ))}
        </div>
        <button className={styles.replays} type="button" onClick={props.onOpenReplays}>
          Replays
        </button>
      </div>
      <section className={styles.hero} aria-label="Encounter selection">
        <BossSelect
          selectedId={props.encounterId}
          records={props.historySnapshot.records}
          onSelect={props.onSelectEncounter}
        />
        <div className={styles.briefing}>
          <p className={styles.kicker}>Choose your torment</p>
          <h1 className={styles.bossName}>{props.displayName}</h1>
          <p className={styles.tagline}>
            A fixed Paladin, one arena, and another attempt whenever you are
            ready.
          </p>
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
          <div className={styles.practice}>
            <p className={styles.practiceTitle} aria-hidden="true">
              Practice a phase
            </p>
            <PhaseSelector
              mode="home"
              phases={phases}
              drill={props.drill}
              onChange={props.onDrillChange}
              onPreviewPhase={props.onPreviewPhase}
            />
          </div>
          <DiscordCard />
        </div>
        <div className={styles.stage}>
          <div className={styles.window}>
            <div className={styles.windowView}>
              <ArenaPlate arena={config.arena} />
              <PhasePreview config={config} phaseIndex={shownPhaseIndex} />
            </div>
            <span className={styles.corners} aria-hidden="true" />
            <p className={styles.caption} aria-hidden="true">
              {phases[shownPhaseIndex].label}
            </p>
          </div>
          {motionAllowed() && (
            <p className={styles.previewNote}>
              Live preview. The Paladin stands still here.
            </p>
          )}
          <div className={styles.intel}>
            <p className={styles.panelKicker}>Boss intel</p>
            <PhaseDossier
              config={config}
              phaseIndex={shownPhaseIndex}
              label={phases[shownPhaseIndex].label}
            />
          </div>
        </div>
      </section>
      <div className={styles.lower}>
        <PaladinCard />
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
      <div className={styles.quiet}>
        <Changelog />
        <Footer />
      </div>
    </div>
  );
}
