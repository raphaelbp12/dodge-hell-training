# Phase 163: Accelerating Bullets

> Part of [plan V59](../plan-v59.md). [The implementation plan](../../implementation-plan.md) is the authority for how to work; plan V59 is the authority for what this phase builds. Decisions cited as `DC-V59-n` are in that file.

### Step 163.1 - The `accelerating` Motion Kind

Status: pending. Dependencies: none.

**Implementation prompt**

Add a fifth bullet motion kind, `accelerating` (DC-V59-12), with the shape and the distance formula of plan V59's "Target Data Shapes". The bullet travels a straight line along its spawn orientation. Its `speedTilesPerSecond` is the initial speed. After `delaySeconds` its speed changes by `accelerationTilesPerSecondSquared` per second, up or down, until it equals `finalSpeedTilesPerSecond`, and stays there. Its lifetime is the age at which the distance travelled equals `rangeTiles`.

Compute position in closed form from the shard's spawn position, spawn orientation and age, the way `curvedShardPositionAtAge` does for `turning` and `wavy` in `app/src/game/simulation/projectiles.ts`, so the result does not depend on how many fixed steps one update runs. Do not integrate speed step by step.

Places the change must reach:

- `app/src/game/config/encounter/types.ts`: the runtime `ProjectileMotion` union.
- `app/src/game/config/validate/projectile.ts`: the authored union, `validateProjectileMotion` (the range-derived kinds and the message that lists the allowed kinds) and `validateProjectile`. Validation: `rangeTiles` positive, `delaySeconds` zero or more, `accelerationTilesPerSecondSquared` positive, `finalSpeedTilesPerSecond` positive and not equal to the initial speed. The path is straight, so no chord-deviation check applies.
- `app/src/game/config/encounter/validate-attack.ts`: `validateBulletMotion`. `speedChoicesTilesPerSecond` stays limited to linear bullets.
- `app/src/game/simulation/projectiles.ts`: `resolveShardLifetime`, the move in `moveShard`, and `restampLiveShards`.
- `app/src/game/config/encounter/bounds.ts`: `lifetimeSecondsOf`, which feeds the live-shard bound.
- `app/src/research/previewModel.ts`: `poseAtAge` has its own copy of the linear maths. Make it call the shared closed-form function for the new kind.
- `app/src/game/simulation/test-support.ts`: the helper that derives one variant per motion kind.
- `app/src/game/config/phaseDossier.ts` and `app/src/ui/ProjectileSprite.tsx`: any switch on `motion.kind`.

Keep the per-step cost of the existing kinds unchanged: the comment at `projectiles.ts` near the lifetime clamp records that an earlier helper call made `advanceShard` 20 percent slower.

No shipped projectile uses the new kind in this step, so no rules version or fingerprint changes.

**Focused checks:** write the failing tests first. Cover: the distance at ages before the delay, inside the ramp and after it, for a bullet that speeds up and one that slows down; the lifetime for a range that ends in each of the three segments; the same final position whether one update runs one step or several; a hit detected on the straight chord during the ramp; each validation rule rejecting its bad value; the live-shard bound using the new lifetime; the research preview agreeing with the simulation at sampled ages. While iterating run only `projectiles.test.ts`, the config validation suite, `previewModel.test.ts` and `npx tsc -b`.

**Acceptance:** a bullet authored with `kind: "accelerating"` validates, moves by the plan's formula, expires at its range and is drawn by the research preview at the simulation's positions; every existing motion kind behaves as before; `npm run bench` against `main` passes the benchmark gate.

**Execution and verification**

Changed: `app/src/game/simulation/projectiles.ts` (new `acceleratingDistanceAtAge`, `acceleratingLifetimeSeconds`, `acceleratingShardPositionAtAge`; `resolveShardLifetime` and `moveShard` use them; `restampLiveShards` needed no change because it calls `resolveShardLifetime`), `config/encounter/types.ts`, `config/validate/projectile.ts` (union, kind list, message, final-speed-differs check), `config/encounter/validate-attack.ts`, `config/encounter/bounds.ts` (`lifetimeSecondsOf` calls `resolveShardLifetime` for the new kind), `research/previewModel.ts` (`poseAtAge` uses the shared distance), `simulation/test-support.ts` (derived accelerating variant). `phaseDossier.ts` and `ProjectileSprite.tsx` have no switch on `motion.kind`, so they are unchanged. Existing kinds keep their code path.

Tests added, each seen failing first (missing export / unsupported kind): distance in the three segments for speed-up and slow-down, lifetime per segment, one-update-vs-60-steps position, hit on the chord during the ramp (`projectiles.test.ts`); validation accepts and rejects each bad value (`validate/projectile.test.ts`); preview agrees with the simulation at sampled ages and ends at the lifetime (`previewModel.test.ts`); live-shard bound uses the closed-form lifetime (`arm-pattern.test.ts`; its first red was a test-selection bug, fixed, so it was not seen failing for the intended reason).

Checks: focused vitest on projectiles, `src/game/config`, previewModel: all pass. `npx tsc -b`: no errors from this change; pre-existing errors remain for the missing `fake-indexeddb` module in `storage/replays.test.ts` and `ReplaysScreen.test.tsx`. `npm run bench` not run (out of scope for this run).

Choices: pure maths lives in `projectiles.ts` (no new file, so no Stryker shard change); `bounds.ts` imports `resolveShardLifetime` from the simulation module. Status left `pending`.
