import type { Fight } from "./moonlight-fight-test-support";

// What the whole-fight checks of Sage Genji and Drummer Kaguya read from a recorded fight (`moonlight-fight-test-support.ts`).

/** The damaging shots that first appear (or change into a hit) on the step each phase's rest begins, by phase. */
export function lastVolleys(fight: Fight): number[] {
  const counts: number[] = [];
  let wasResting = false;
  for (const step of fight.steps) {
    if (step.boss.resting && !wasResting) counts.push(step.fresh.filter(([, damage]) => damage > 0).length);
    wasResting = step.boss.resting;
  }
  return counts;
}

/** The damaging shots first seen after the first step of a rest, and the helpers of a phase that are still there when the next phase starts. */
export function restOutcome(fight: Fight): { restShots: number; leftOver: string[] } {
  let previous = new Set<number>();
  let phaseSeen = -1;
  let restShots = 0;
  let wasResting = false;
  const leftOver: string[] = [];
  for (const step of fight.steps) {
    const { boss } = step;
    // The volley due on the step a phase ends still leaves (the sheet's "due at 60.0 s"); after that step nothing does.
    // Harmless warnings (damage 0) may still end in a rest; a shot that can hurt may not.
    if (boss.resting && wasResting) restShots += step.fresh.filter(([, damage]) => damage > 0).length;
    wasResting = boss.resting;
    if (boss.resting) previous = new Set(step.others.map(([id]) => id));
    else if (boss.phaseIndex !== phaseSeen) {
      phaseSeen = boss.phaseIndex;
      for (const [id, archetypeId] of step.others) if (previous.has(id)) leftOver.push(`${archetypeId} at phase ${phaseSeen + 1}`);
    }
  }
  return { restShots, leftOver };
}

/** The damaging shots that appear while the boss rests, after the first step of the rest, as "time projectile". */
export function damagingShotsInRests(fight: Fight): string[] {
  const bad: string[] = [];
  let wasResting = false;
  for (const step of fight.steps) {
    // The first step of a rest still fires the volley due on the step the phase ends.
    if (step.boss.resting && wasResting) for (const [projectile, damage] of step.fresh) if (damage > 0) bad.push(`${step.elapsed.toFixed(2)} ${projectile}`);
    wasResting = step.boss.resting;
  }
  return bad;
}

/** On the step the phase ends: the strikes that landed and those still waiting; and the hits that appear in the rest after it. */
export function strikesAtEnd(fight: Fight, phaseIndex: number, hit: string, waiting: string): { landed: number; waitingLeft: number; later: number } {
  const seen = new Set<number>();
  let landed = -1;
  let waitingLeft = -1;
  let later = 0;
  for (const step of fight.steps) {
    const hits = step.watched[hit] ?? [];
    if (landed < 0 && step.boss.phaseIndex === phaseIndex && step.boss.resting) {
      landed = hits.length;
      waitingLeft = (step.watched[waiting] ?? []).length;
      hits.forEach((id) => seen.add(id));
    } else if (landed >= 0 && step.boss.phaseIndex === phaseIndex) later += hits.filter((id) => !seen.has(id)).length;
    else if (landed >= 0) break;
  }
  return { landed, waitingLeft, later };
}
