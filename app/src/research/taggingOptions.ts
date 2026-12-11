/**
 * Pure option and attack-field builders for the tagger (plan V8
 * phase 34.3). Everything here reads `game/config/` one way (T13) and stays
 * independent of React, the DOM and the video APIs.
 */
import { phaseLabel } from "../game/config/drill";
import {
  PROJECTILE_APPEARANCES,
  type EncounterConfig,
  type ProjectileAppearanceSpec,
} from "../game/config/encounter";
import {
  TAG_ATTACK_FIELD_KEYS,
  type TagAim,
  type TagArmPattern,
  type TagAttackFields,
  type TagPattern,
} from "./tagging";

export type AppearanceOption = Readonly<{
  id: string;
  isBomb: boolean;
  spec: ProjectileAppearanceSpec;
}>;

/**
 * T20/T21: exactly the catalog's 19 sprite-level entries, in authored order.
 * A bomb is flagged so the picker renders a label plus its `bodyColor` swatch
 * instead of an animation frame.
 */
export function appearanceOptions(): readonly AppearanceOption[] {
  return Object.entries(PROJECTILE_APPEARANCES).map(([id, spec]) => ({
    id,
    isBomb: spec.bomb !== undefined,
    spec,
  }));
}

export type PhaseOption = Readonly<{
  index: number;
  id: string;
  label: string;
}>;

/**
 * T16/T25: the selected encounter's authored top-level phases, labelled from
 * their ids. There is no sub-phase option because phase 3 has none.
 */
export function phaseOptions(
  config: EncounterConfig,
  archetypeId: string,
): readonly PhaseOption[] {
  return config.archetypes[archetypeId].phases.map((phase, index) => ({
    index,
    id: phase.id,
    label: phaseLabel(phase.id, index),
  }));
}

/** Z03/Z04: the patterns a new or edited tag may use; `volley` is load-only. */
export const OFFERABLE_PATTERNS: readonly TagPattern[] = [
  "rotating-arm",
  "fixed-ring",
  "spread",
  "scatter",
];

export const TAG_AIMS: readonly TagAim[] = ["player", "fixed", "front"];

/** Z05: only spread and scatter record where they aim. */
export function patternTakesAim(pattern: TagPattern): boolean {
  return pattern === "spread" || pattern === "scatter";
}

/** N31: only the two ring patterns host arms. */
export function armPatternAllowed(pattern: TagPattern): boolean {
  return pattern === "rotating-arm" || pattern === "fixed-ring";
}

/** N35: a typed rotation rate and phase only describe a rotating arm. */
export function rotationAllowed(pattern: TagPattern): boolean {
  return pattern === "rotating-arm";
}

/** An arm pattern's cone/arc is typed for spread and scatter only (N34). */
export function armPatternTakesArc(
  armPattern: TagArmPattern,
): armPattern is "spread" | "scatter" {
  return armPattern !== "ring";
}

/** The attack fields a sticky selection always holds; every other one is optional. */
type RequiredStickyKeys = "spriteId" | "pattern" | "shots";

/**
 * The optional attack fields a sticky selection may carry (N35, V16 S22-S25).
 * Each is kept even when the pattern ignores it, so the choice survives a
 * switch, and applied to a new tag only where `attackFieldApplies` allows it.
 */
export const STICKY_OPTIONAL_KEYS = TAG_ATTACK_FIELD_KEYS.filter(
  (key): key is Exclude<keyof TagAttackFields, RequiredStickyKeys | "aim"> =>
    key !== "spriteId" && key !== "pattern" && key !== "shots" && key !== "aim",
);

export type StickySelection = Readonly<{
  phaseIndex: number;
  spriteId: string;
  pattern: TagPattern;
  /** Kept even when the pattern ignores it, so the choice survives a switch. */
  aim: TagAim;
  shots: number;
}> &
  Readonly<
    Partial<
      Pick<TagAttackFields, (typeof STICKY_OPTIONAL_KEYS)[number]>
    >
  > &
  Readonly<{
    /** V16 S32: the chosen saved attack; absent means None. */
    savedAttackId?: string;
  }>;

/** T20: whether a sprite is one of the catalog's bombs. */
export function isBombSprite(spriteId: string): boolean {
  return PROJECTILE_APPEARANCES[spriteId]?.bomb !== undefined;
}

/**
 * Whether an attack field means anything for a tag of this shape (N31, N35,
 * V16 S08, S22-S25). Creation, editing and "use these settings" all ask this
 * one question, so a selection can never produce a tag `validateTag` rejects.
 */
export function attackFieldApplies(
  field: keyof TagAttackFields,
  shape: Readonly<{ pattern: TagPattern; aim?: TagAim; shots: number; spriteId: string }>,
): boolean {
  const takesAim = patternTakesAim(shape.pattern);
  switch (field) {
    case "armPattern":
    case "shotsPerArm":
    case "armArcDegrees":
    case "emitterRadiusTiles":
      return armPatternAllowed(shape.pattern);
    case "clockwiseDegreesPerSecond":
    case "initialPhaseDegrees":
      return rotationAllowed(shape.pattern);
    case "coneDegrees":
      return takesAim;
    case "fixedBearingDegrees":
      return takesAim && shape.aim === "fixed";
    case "frontOffsetDegrees":
      return takesAim && shape.aim === "front";
    case "target":
      return (
        isBombSprite(shape.spriteId) &&
        shape.pattern === "spread" &&
        shape.shots === 1 &&
        shape.aim === "player"
      );
    case "bombRangeTiles":
    case "bombTravelSeconds":
      return isBombSprite(shape.spriteId);
    case "bulletSpeedTilesPerSecond":
    case "bulletRangeTiles":
      return !isBombSprite(shape.spriteId);
    default:
      return true;
  }
}

/**
 * Drops every attack field the tag's shape disallows, and a composite whose
 * parts are incomplete (a spread or scatter arm needs its cone, every arm
 * pattern its shots per arm), so no tag is ever produced that `validateTag`
 * rejects. A targeted bomb lands on the player at any distance, so its range
 * goes too (S12).
 */
export function conformAttackFields<T extends TagAttackFields>(tag: T): T {
  const out: Record<string, unknown> = { ...tag };
  for (const key of TAG_ATTACK_FIELD_KEYS)
    if (out[key] !== undefined && !attackFieldApplies(key, tag)) delete out[key];
  if (armPatternAllowed(tag.pattern)) {
    const armPattern = out.armPattern as TagArmPattern | undefined;
    const incomplete =
      armPattern === undefined ||
      out.shotsPerArm === undefined ||
      (armPatternTakesArc(armPattern) && out.armArcDegrees === undefined);
    if (incomplete) {
      delete out.armPattern;
      delete out.shotsPerArm;
      delete out.armArcDegrees;
    } else if (armPattern === "ring") delete out.armArcDegrees;
  }
  if (out.target !== undefined) delete out.bombRangeTiles;
  return out as T;
}

/** Only the attack fields of a tag or saved attack, in a stable shape. */
export function attackFieldsOf(source: TagAttackFields): TagAttackFields {
  const fields: Record<string, unknown> = {};
  for (const key of TAG_ATTACK_FIELD_KEYS)
    if (source[key] !== undefined) fields[key] = source[key];
  return conformAttackFields(fields as unknown as TagAttackFields);
}
