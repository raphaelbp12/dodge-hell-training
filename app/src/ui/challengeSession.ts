import type { ChallengeRunStatus } from "../game/config/challenge-run";
import type { PlaylistEntry } from "../game/config/playlists";
import type { ReplayFile } from "../game/replay/replay";
import type { ChallengeGoal } from "./challenge/goal";

/**
 * What the encounter screen needs to play one challenge entry (plan V54 DC-V54-16 to DC-V54-19, DC-V54-27).
 * The Challenge screen owns the run; the encounter screen only shows its line, goal, countdown and results controls.
 */
export type ChallengeSession = Readonly<{
  /** The HUD line, for example "Fight 3 of 6, Hard". */
  entryLine: string;
  /** What clears this entry; a survive time counts down in the HUD from the published elapsed time. */
  goal: ChallengeGoal;
  /** The entry after this one, for the results panel; null on the last entry. */
  next: Readonly<{ name: string; goal: string }> | null;
  runStatus: ChallengeRunStatus;
  /** One-based, for "Run over at fight 3 of 6". */
  entryNumber: number;
  entryCount: number;
  /** The playlist entry being played; the fight's recording names its difficulty and drill. */
  entry: PlaylistEntry;
  /** `recording` is null when the attempt could not be recorded. */
  onOutcome: (outcome: "cleared" | "death", recording: ReplayFile | null) => void;
  onNext: () => void;
  onNewRun: () => void;
  onPlaylists: () => void;
}>;
