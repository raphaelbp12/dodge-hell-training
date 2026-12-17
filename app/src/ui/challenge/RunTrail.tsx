import type { CSSProperties } from "react";
import type { Playlist, PlaylistEntry } from "../../game/config/playlists";
import { BossArt, PixelArt } from "../art/PixelArt";
import { cardOf, fightName } from "../home/bossCards";
import { splitPhaseLabel } from "../phaseLadderModel";
import { challengeGoalOf } from "./goal";
import styles from "./Challenge.module.css";

type Stop = { first: number; fights: PlaylistEntry[] };

/** Consecutive fights in the same dungeon share a stop; `first` is the index of a stop's first fight. */
function stopsOf({ entries }: Playlist): Stop[] {
  const stops: Stop[] = [];
  entries.forEach((entry, index) => {
    const last = stops.at(-1);
    if (last && cardOf(last.fights[0].encounterId).place === cardOf(entry.encounterId).place)
      last.fights.push(entry);
    else stops.push({ first: index, fights: [entry] });
  });
  return stops;
}

/** The run as dungeons on a line, with each fight's goal, filled as far as the best run got. */
export function RunTrail({
  playlist,
  cleared,
  showcaseId,
}: {
  playlist: Playlist;
  /** How many fights the best run cleared. */
  cleared: number;
  /** The encounter in the live preview. */
  showcaseId: string;
}) {
  return (
    <div className={styles.trail} role="group" aria-label="Fights">
      {stopsOf(playlist).map(({ first, fights }) => {
        const { place, portal } = cardOf(fights[0].encounterId);
        return (
          <div
            key={first}
            className={styles.stop}
            // A stop with two fights needs more room, though not twice as much.
            style={{ "--fights": 0.2 + 0.8 * fights.length } as CSSProperties}
            data-reached={(first > 0 && cleared >= first) || undefined}
            data-cleared={cleared >= first + fights.length || undefined}
          >
            <div className={styles.gate}>
              {portal && <PixelArt id={portal} className={styles.portal} />}
              {fights.map((fight, index) => (
                <span
                  key={index}
                  className={styles.boss}
                  data-showcase={fight.encounterId === showcaseId || undefined}
                >
                  <BossArt encounterId={fight.encounterId} />
                </span>
              ))}
            </div>
            <h2>{place}</h2>
            <ol className={styles.fights} start={first + 1}>
              {fights.map((fight, index) => {
                const goal = challengeGoalOf(fight);
                const name = fightName(fight.encounterId);
                const phase = goal.detail && splitPhaseLabel(goal.detail).name;
                return (
                  <li
                    key={index}
                    data-cleared={cleared > first + index || undefined}
                    data-showcase={fight.encounterId === showcaseId || undefined}
                  >
                    <span className={styles.number}>{first + index + 1}</span>
                    <span>
                      <strong>{phase ? `${name}: ${phase}` : name}</strong>
                      <span className={styles.goal}>{goal.title.replace("the boss ", "")}</span>
                    </span>
                  </li>
                );
              })}
            </ol>
          </div>
        );
      })}
    </div>
  );
}
