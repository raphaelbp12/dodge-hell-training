import type {
  AcceptedHit,
  BombState,
  EnemyState,
  ShardState,
  SimulationEvent,
  Vector2,
} from "../models";
import { applyConditions, effectiveDefenseFor, hasCondition } from "./conditions";
import type { ConditionApplication } from "./conditions";
import { currentPhase, pushSimulationEvent } from "./state";
import type { DetonationEvent, SimulationState } from "./state";
import { WEAPON_HIT_ZONE_WIDTH_TILES } from "../config/validate/encounter-data";
import { advanceBomb } from "./bombs";
import { advanceShard } from "./projectiles";
import { applyPlayerHit } from "./health";
import { archetypeOf, bombOf, projectileOf } from "../config/encounter/lookup";
import { bodyCenterOf } from "./enemies";
import { spawnEnemy } from "./spawning";
import { currentPhaseOf, isResting } from "./phase-queries";
import type { EnemyArchetype } from "../config/encounter/types";
import {
  offsetBetween,
  sweptConvexOverlap,
  transformBodyVertices,
  weaponHitZone,
  weaponHitZoneOverlapsBody,
} from "./geometry";

/**
 * Shared player-damage rules for every source (hits, honey, Bleeding ticks):
 * current defence, Exposed/Cursed, in-combat timing and death. Returns the HP
 * lost, or null when god mode or an already-dead player takes none.
 */
export function applyPlayerDamage(
  state: SimulationState,
  rawDamageHp: number,
  armorPiercing: boolean,
): number | null {
  if (state.debugSettings.godMode) return null;
  const defense = effectiveDefenseFor(state.player, armorPiercing);
  const cursed = hasCondition(state.player, "cursed");
  const damageHp = applyPlayerHit(state.player, rawDamageHp, defense, cursed);
  if (damageHp !== null && state.player.healthHp === 0) state.phase = "ended";
  return damageHp;
}

/**
 * Shared hit path for both a shard and an enemy contact: resolves the
 * condition-aware defense formula, applies damage and conditions, and records
 * the hit. Returns whether the hit was accepted, so a shard caller can mark
 * itself as having hit (once-only) while a contact caller never does.
 */
export function applyAcceptedHit(
  state: SimulationState,
  shardId: number,
  rawDamageHp: number,
  armorPiercing: boolean,
  conditions: readonly ConditionApplication[],
  acceptedHits: AcceptedHit[],
): boolean {
  const damageHp = applyPlayerDamage(state, rawDamageHp, armorPiercing);
  if (damageHp === null) return false;
  applyConditions(state.player, conditions);
  state.hitsTaken++;
  acceptedHits.push({
    shardId,
    damageHp,
    positionTiles: { ...state.player.positionTiles },
  });
  return true;
}

export function registerShardHit(
  state: SimulationState,
  shard: ShardState | BombState,
  acceptedHits: AcceptedHit[],
): void {
  const projectile = projectileOf(state.config, shard.projectileId);
  if (
    applyAcceptedHit(
      state,
      shard.id,
      shard.damageHp,
      projectile.armorPiercing,
      projectile.conditions,
      acceptedHits,
    )
  )
    shard.hasHitPlayer = true;
}

/**
 * Advances every live shard and bomb, merged by ascending id (N23). Shards and
 * bombs share one id sequence, so resolving them in id order keeps hit and
 * detonation order identical to when both lived in one list. Everything is kept
 * untouched once the run is no longer playing, as before the split.
 */
export function advanceProjectiles(
  state: SimulationState,
  stepSeconds: number,
  playerStart: Vector2,
  acceptedHits: AcceptedHit[],
  detonations: DetonationEvent[],
): void {
  const { shards, bombs } = state;
  const survivingShards: ShardState[] = [];
  const survivingBombs: BombState[] = [];
  let shardIndex = 0;
  let bombIndex = 0;
  while (shardIndex < shards.length || bombIndex < bombs.length) {
    const takeShard =
      bombIndex >= bombs.length ||
      (shardIndex < shards.length && shards[shardIndex].id < bombs[bombIndex].id);
    if (takeShard) {
      const shard = shards[shardIndex++];
      if (currentPhase(state) !== "playing") {
        survivingShards.push(shard);
        continue;
      }
      const result = advanceShard(
        state.config,
        shard,
        stepSeconds,
        playerStart,
        state.player.positionTiles,
      );
      if (result.hitPlayer) registerShardHit(state, shard, acceptedHits);
      if (result.alive) survivingShards.push(shard);
    } else {
      const bomb = bombs[bombIndex++];
      if (currentPhase(state) !== "playing") {
        survivingBombs.push(bomb);
        continue;
      }
      const result = advanceBomb(
        state.config,
        bomb,
        stepSeconds,
        playerStart,
        state.player.positionTiles,
      );
      if (result.hitPlayer) registerShardHit(state, bomb, acceptedHits);
      if (result.detonated)
        detonations.push(
          Object.freeze({
            projectileId: bomb.projectileId,
            positionTiles: { ...bomb.detonationTargetTiles },
            radiusTiles: bombOf(state.config, bomb.projectileId)
              .detonationRadiusTiles,
          }),
        );
      if (result.alive) survivingBombs.push(bomb);
    }
  }
  state.shards = survivingShards;
  state.bombs = survivingBombs;
}

/**
 * Plan V61 DC-V61-6: whether the sword's hit zone for this aim overlaps the enemy's body. False without a
 * finite aim and while the enemy is invulnerable. Needs no health: weapon damage and the strike clock share it.
 */
export function weaponTouchesEnemy(
  state: SimulationState,
  enemy: EnemyState,
  aimRadians: number | null | undefined,
): boolean {
  if (aimRadians === null || aimRadians === undefined) return false;
  if (!Number.isFinite(aimRadians)) return false;
  if (state.elapsedSeconds < enemy.invulnerableUntilSeconds) return false;
  const zone = weaponHitZone(
    state.player.positionTiles,
    aimRadians,
    state.config.player.weapon.lengthTiles,
    WEAPON_HIT_ZONE_WIDTH_TILES,
  );
  return weaponHitZoneOverlapsBody(
    zone,
    transformBodyVertices(archetypeOf(state.config, enemy.archetypeId).verticesTiles, bodyCenterOf(state.config, enemy)),
  );
}

/**
 * Plan V31 D-31-3 to D-31-5: while the aim is a finite angle, every enemy with
 * health that is not invulnerable and whose body overlaps the weapon hit zone
 * loses `dps x step`. At zero HP the primary enemy clears the run, as the former progression drain did;
 * a minion at zero HP is removed from play (it stops moving, firing and touching) and the run goes on.
 */
export function applyWeaponDamage(
  state: SimulationState,
  aimRadians: number | null | undefined,
  stepSeconds: number,
  events: SimulationEvent[],
): void {
  if (aimRadians === null || aimRadians === undefined) return;
  if (!Number.isFinite(aimRadians)) return;
  const { weapon } = state.config.player;
  for (const enemy of state.enemies) {
    if (enemy.healthHp === null || enemy.healthHp === 0) continue;
    if (!weaponTouchesEnemy(state, enemy, aimRadians)) continue;
    const archetype = archetypeOf(state.config, enemy.archetypeId);
    const healthBeforeHp = enemy.healthHp;
    enemy.healthHp = Math.max(0, enemy.healthHp - weapon.dpsHpPerSecond * stepSeconds);
    // Emitted before any removal or replacement below, so a killing blow always emits.
    pushSimulationEvent(events, {
      kind: "enemy-damaged",
      enemyId: enemy.id,
      archetypeId: enemy.archetypeId,
      amountHp: healthBeforeHp - enemy.healthHp,
      source: "weapon",
      positionTiles: { ...bodyCenterOf(state.config, enemy) },
      killed: enemy.healthHp === 0,
      elapsedSeconds: state.elapsedSeconds,
    });
    if (enemy.healthHp === 0 && enemy.archetypeId === state.config.primaryArchetypeId) {
      if (archetype.health?.respawnOnDeath === true) {
        // DC-V35-4, DC-V35-6: replaced on the same step; shards are untouched.
        state.enemies.splice(state.enemies.indexOf(enemy), 1);
        spawnEnemy(state);
        break;
      }
      state.phase = "cleared";
    }
  }
  // A dead primary has already cleared the run or been replaced; a dead minion leaves play.
  state.enemies = state.enemies.filter(
    (enemy) => enemy.healthHp !== 0 || enemy.archetypeId === state.config.primaryArchetypeId,
  );
}

/**
 * The contact damage and cooldown in force for an enemy: its current phase's
 * override when authored, else the archetype's value (plan V51 DC-V51-5).
 */
function resolveContact(
  archetype: EnemyArchetype,
  enemy: EnemyState,
): Readonly<{ contactDamageHp: number; contactCooldownSeconds: number }> {
  const phase = currentPhaseOf(archetype, enemy);
  return {
    contactDamageHp: phase.contactDamageHp ?? archetype.contactDamageHp,
    contactCooldownSeconds:
      phase.contactCooldownSeconds ?? archetype.contactCooldownSeconds,
  };
}

/** Whether touching this enemy does anything now: a phase or a condition hurts, and the enemy does not rest. */
export function contactHurts(archetype: EnemyArchetype, enemy: EnemyState): boolean {
  if (isResting(enemy)) return false;
  return resolveContact(archetype, enemy).contactDamageHp !== 0 || archetype.contactConditions.length > 0;
}

/**
 * Resolves enemy contact damage (K17), once per fixed step, after enemy
 * movement and before shard advance. Unlike a shard's once-per-shard rule,
 * contact repeats on its cooldown for as long as the bodies overlap - that is
 * deliberate, not a bug to "fix" into once-only: it is the pressure a
 * charging minion applies. Uses the same swept-convex-overlap test as shards
 * so a fast enemy cannot tunnel through the player within one step.
 */
export function resolveEnemyContact(
  state: SimulationState,
  enemyStarts: ReadonlyMap<number, Vector2>,
  playerStart: Vector2,
  playerEnd: Vector2,
  acceptedHits: AcceptedHit[],
): void {
  for (const enemy of state.enemies) {
    if (state.player.healthHp === 0) break;
    const archetype = archetypeOf(state.config, enemy.archetypeId);
    if (!contactHurts(archetype, enemy)) continue;
    const { contactDamageHp, contactCooldownSeconds } = resolveContact(archetype, enemy);
    if (state.elapsedSeconds < enemy.nextContactEligibleSeconds) continue;
    const enemyStart = enemyStarts.get(enemy.id) ?? enemy.positionTiles;
    const enemyEnd = enemy.positionTiles;
    const overlaps = sweptConvexOverlap(
      transformBodyVertices(archetype.verticesTiles, bodyCenterOf(state.config, enemy, enemyStart)),
      offsetBetween(enemyStart, enemyEnd),
      transformBodyVertices(state.config.player.verticesTiles, playerStart),
      offsetBetween(playerStart, playerEnd),
    );
    if (!overlaps) continue;
    // Stable synthetic shard identity derived from the enemy id, not a
    // minted fake shard, since the shared hit path only needs an id to tag.
    const accepted = applyAcceptedHit(
      state,
      -enemy.id,
      contactDamageHp,
      archetype.contactArmorPiercing,
      archetype.contactConditions,
      acceptedHits,
    );
    if (accepted)
      enemy.nextContactEligibleSeconds =
        state.elapsedSeconds + contactCooldownSeconds;
  }
}
