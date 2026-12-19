import type {
  ConditionKey,
  PlayerState,
  SimulationInput,
} from "../models";
import { honeySpeedMultiplier } from "./terrain";
import { roundingToleranceSeconds } from "./float-tolerance";
import {
  derivePlayerStats,
  PALADIN_DERIVED_STATS,
  PALADIN_STATS,
} from "../config/stats";

export type { ConditionKey } from "../models";

export const SLOWED_SPEED_TILES_PER_SECOND = derivePlayerStats({
  ...PALADIN_STATS,
  speed: 0,
}).speedTilesPerSecond;

export const ACTIVE_CONDITIONS = [
  "paralyzed",
  "slowed",
  "confused",
  "armorBroken",
  "exposed",
  "cursed",
  "sick",
  "bleeding",
] as const satisfies readonly ConditionKey[];

export const INERT_CONDITIONS = [
  "dazed",
  "silenced",
  "quiet",
  "weak",
  "unstable",
  "petStasis",
  "drought",
] as const satisfies readonly ConditionKey[];

export const CONDITION_KEYS = [
  ...ACTIVE_CONDITIONS,
  ...INERT_CONDITIONS,
] as const;

export type ConditionApplication = Readonly<{
  key: ConditionKey;
  seconds: number;
  /** Bleeding only: raw damage of each tick, before defence and rounding. */
  tickDamageHp?: number;
}>;

/** Effect updates between Bleeding ticks; the tick lands on the last update of each. */
const BLEEDING_TICK_UPDATES = 60;
/** Residue, in steps, below which an accumulated Bleeding duration counts as expired. */
const BLEEDING_EXPIRY_RESIDUE_STEPS = 1e-6;

// The inert six are deliberately tracked: authored data remains faithful, the
// HUD can report what the live game would inflict, and promoting one later is
// a data change rather than a model change. They never change a trainer rule.
export function createConditionSeconds(): Record<ConditionKey, number> {
  return Object.fromEntries(
    CONDITION_KEYS.map((key) => [key, 0]),
  ) as Record<ConditionKey, number>;
}

export function applyConditions(
  player: PlayerState,
  conditions: readonly ConditionApplication[],
): void {
  for (const condition of conditions) {
    if (
      condition.key === "bleeding" &&
      condition.tickDamageHp !== undefined &&
      !hasTimedCondition(player, "bleeding")
    )
      player.bleeding = {
        updatesProcessed: 0,
        tickDamageHp: condition.tickDamageHp,
      };
    player.conditionSeconds[condition.key] = Math.max(
      player.conditionSeconds[condition.key],
      condition.seconds,
    );
  }
}

function hasTimedCondition(player: PlayerState, key: ConditionKey): boolean {
  return player.conditionSeconds[key] > 0;
}

/** Plan V61 DC-V61-9: ends Bleeding at once, clearing its seconds and its tick state. */
export function cureBleeding(player: PlayerState): void {
  player.conditionSeconds.bleeding = 0;
  player.bleeding = null;
}

/**
 * One fixed effect update. Returns the raw damage of a Bleeding tick that
 * falls due on this update (to be applied through the shared damage rules), or
 * null. Expiry follows `conditionSeconds.bleeding` alone.
 */
export function tickConditions(
  player: PlayerState,
  stepSeconds: number,
): number | null {
  const bleeding = player.bleeding;
  let bleedingTickHp: number | null = null;
  if (bleeding && hasTimedCondition(player, "bleeding")) {
    bleeding.updatesProcessed++;
    if (bleeding.updatesProcessed % BLEEDING_TICK_UPDATES === BLEEDING_TICK_UPDATES - 1)
      bleedingTickHp = bleeding.tickDamageHp;
  }
  for (const key of CONDITION_KEYS) {
    const remaining = player.conditionSeconds[key];
    const next = remaining - stepSeconds;
    // Treat only machine-precision residue as the exact expiry boundary; a
    // zero-second tick still leaves every positive duration untouched.
    // Bleeding's 3 s is 180 repeated subtractions, which accumulate more
    // rounding than one step's machine epsilon: its expiry boundary is the
    // 180th update, so it uses a fraction of a step as the residue bound.
    const tolerance =
      key === "bleeding"
        ? stepSeconds * BLEEDING_EXPIRY_RESIDUE_STEPS
        : roundingToleranceSeconds(Math.max(remaining, stepSeconds));
    player.conditionSeconds[key] = next <= tolerance ? 0 : next;
  }
  if (!hasTimedCondition(player, "bleeding")) player.bleeding = null;
  return player.bleeding ? bleedingTickHp : null;
}

export function hasCondition(player: PlayerState, key: ConditionKey): boolean {
  return (
    player.conditionSeconds[key] > 0 ||
    player.permanentConditions.includes(key) ||
    player.phaseConditions.includes(key)
  );
}

export type VisibleCondition = Readonly<{
  key: ConditionKey;
  remainingSeconds: number;
  inert: boolean;
  /** Present on a condition that lasts until death; its timed seconds are not shown. */
  permanent?: true;
  /** Present on a condition that only the primary enemy's current phase gives and that is not permanent. */
  phase?: true;
}>;

export const UNTIL_DEATH_LABEL = "Until death";
export const THIS_PHASE_LABEL = "This phase";

const INERT_CONDITION_SET = new Set<ConditionKey>(INERT_CONDITIONS);

/** Active-then-inert declaration order, so the HUD never jitters as durations change. */
export function visibleConditions(player: PlayerState): readonly VisibleCondition[] {
  return CONDITION_KEYS.filter((key) => hasCondition(player, key)).map((key) =>
    player.permanentConditions.includes(key)
      ? {
          key,
          remainingSeconds: 0,
          inert: INERT_CONDITION_SET.has(key),
          permanent: true as const,
        }
      : {
          key,
          remainingSeconds: player.conditionSeconds[key],
          inert: INERT_CONDITION_SET.has(key),
          ...(player.phaseConditions.includes(key) ? { phase: true as const } : {}),
        },
  );
}

/** The HUD chip text: label, remaining seconds or Until death, and an inert marker. */
export function conditionChipLabel(condition: VisibleCondition): string {
  const time = condition.permanent
    ? UNTIL_DEATH_LABEL
    : condition.phase
      ? THIS_PHASE_LABEL
      : condition.remainingSeconds.toFixed(1);
  return `${CONDITION_LABELS[condition.key]} ${time}${condition.inert ? " (inert)" : ""}`;
}

/** Short chip labels, shared by the HUD chip and the Controls dialog. */
export const CONDITION_LABELS: Record<ConditionKey, string> = {
  paralyzed: "Paralyzed",
  slowed: "Slowed",
  confused: "Confused",
  armorBroken: "Armor Broken",
  exposed: "Exposed",
  cursed: "Cursed",
  sick: "Sick",
  dazed: "Dazed",
  silenced: "Silenced",
  quiet: "Quiet",
  weak: "Weak",
  unstable: "Unstable",
  petStasis: "Pet Stasis",
  drought: "Drought",
  bleeding: "Bleeding",
};

/**
 * Published wording for the seven active conditions (realmeye.com/wiki/status-effects,
 * retrieved 2026-10-27); the inert six get a trainer note since they inflict no rule here.
 */
export const CONDITION_DESCRIPTIONS: Record<ConditionKey, string> = {
  paralyzed: "Renders entity completely immobile.",
  slowed:
    "Reduces player SPD to 0 during movement speed calculation, resulting in a base speed of 4 tiles/second.",
  confused:
    "Changes controls by swapping directional controls. Left > Down, Down > Left, Right > Up, Up > Right.",
  armorBroken:
    "Reduces affected entity's DEF stat to 0 during damage calculations.",
  exposed: "Reduces affected entity's DEF by 20 during damage calculations.",
  cursed:
    "Affected targets receive 25% more damage, calculated after defense and defense modifiers.",
  sick: "Stops natural HP regeneration and causes all forms of HP recovery to stop functioning.",
  dazed: "No effect in this trainer, because the player does not attack.",
  silenced: "No effect in this trainer, because the player does not attack.",
  quiet: "No effect in this trainer, because the player does not attack.",
  weak: "No effect in this trainer, because the player does not attack.",
  unstable: "No effect in this trainer, because the player does not attack.",
  petStasis: "No effect in this trainer, because the player does not attack.",
  drought: "Prevents potion use; potions are not present in this trainer.",
  bleeding:
    "Deals its authored damage once per 60 effect updates; does not stack.",
};

/** Sourced from the status-effects wiki page (Exposed: "+20 damage taken per hit"). */
const EXPOSED_DEFENSE_PENALTY = 20;

export function effectiveDefenseFor(
  player: PlayerState,
  armorPiercing: boolean,
): number {
  let defense =
    armorPiercing || hasCondition(player, "armorBroken")
      ? 0
      : PALADIN_STATS.defense;
  if (hasCondition(player, "exposed")) defense -= EXPOSED_DEFENSE_PENALTY;
  return defense;
}

export function effectiveInput(
  player: PlayerState,
  input: SimulationInput,
): SimulationInput {
  if (!hasCondition(player, "confused")) return input;
  const swapped = {
    north: input.east,
    east: input.north,
    south: input.west,
    west: input.south,
  };
  // An analogue `moveVector` is a final world vector and is NOT swapped here:
  // the input layer (`cameraRelativeInput`) swaps in screen space before the
  // camera rotation, so the swap reflects about the screen diagonal.
  return { ...input, ...swapped };
}

export function playerTravelTiles(
  player: PlayerState,
  stepSeconds: number,
): number {
  const speedTilesPerSecond = hasCondition(player, "paralyzed")
    ? 0
    : hasCondition(player, "slowed")
      ? SLOWED_SPEED_TILES_PER_SECOND
      : PALADIN_DERIVED_STATS.speedTilesPerSecond;
  // Honey is a pure multiplier stacked on top of whatever the condition
  // system already decided (paralyzed stays 0; slowed's reduced speed is
  // further reduced) - it never sets a condition of its own.
  const honeyMultiplier =
    player.honeyContactSeconds > 0
      ? honeySpeedMultiplier(player.honeyContactSeconds)
      : 1;
  return speedTilesPerSecond * honeyMultiplier * stepSeconds;
}
