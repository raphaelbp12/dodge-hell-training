import {
  assertNonnegative,
  calculateDamageHp,
  PALADIN_DERIVED_STATS,
  PALADIN_STATS,
} from "../config/stats";
import type { PlayerState } from "../models";
import { hasCondition } from "./conditions";

export function applyPlayerHit(
  player: PlayerState,
  rawDamageHp: number,
  defense: number,
  cursed: boolean,
): number | null {
  const damageHp = calculateDamageHp(rawDamageHp, defense, cursed);
  if (player.healthHp <= 0) return null;
  player.healthHp = Math.max(0, player.healthHp - damageHp);
  if (damageHp >= PALADIN_DERIVED_STATS.combatTriggerHp)
    player.combatRemainingSeconds = PALADIN_DERIVED_STATS.combatDurationSeconds;
  return damageHp;
}

/** Heals a living player by `hp`, up to the maximum (plan V61 DC-V61-9). */
export function healPlayer(player: PlayerState, hp: number): void {
  if (player.healthHp <= 0) return;
  player.healthHp = Math.min(PALADIN_STATS.healthHp, player.healthHp + hp);
}

export function regeneratePlayer(
  player: PlayerState,
  elapsedSeconds: number,
): void {
  assertNonnegative(elapsedSeconds, "elapsedSeconds");
  if (player.healthHp <= 0) return;
  if (!hasCondition(player, "sick")) {
    const combatSeconds = Math.min(player.combatRemainingSeconds, elapsedSeconds);
    const normalSeconds = elapsedSeconds - combatSeconds;
    healPlayer(
      player,
      combatSeconds * PALADIN_DERIVED_STATS.inCombatRegenerationHpPerSecond +
        normalSeconds * PALADIN_DERIVED_STATS.regenerationHpPerSecond,
    );
  }
  player.combatRemainingSeconds = Math.max(
    0,
    player.combatRemainingSeconds - elapsedSeconds,
  );
}
