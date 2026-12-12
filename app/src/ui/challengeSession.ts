import type { ChallengeRunStatus } from "../game/config/challenge-run";

/**
 * What the encounter screen needs to play one challenge entry (plan V54 DC-V54-16 to DC-V54-19, DC-V54-27).
 * The Challenge screen owns the run; the encounter screen only shows its line, countdown and results controls.
 */
export type ChallengeSession = Readonly<{
  /** The HUD line, for example "Entry 3 of 6, Hard". */
  entryLine: string;
  /** Counts down in the HUD from the published elapsed time; null on a defeat entry. */
  surviveSeconds: number | null;
  runStatus: ChallengeRunStatus;
  /** One-based, for "Run over at entry 3 of 6". */
  entryNumber: number;
  entryCount: number;
  onOutcome: (outcome: "cleared" | "death") => void;
  onNext: () => void;
  onNewRun: () => void;
  onPlaylists: () => void;
}>;
