# Phase 110: Weapon Hit Zone And Damage In The Engine

> Step prompts and execution records for phase 110 of [plan v31](../plan-v31.md), whose general sections stay the authority for how to work; [the implementation plan](../../implementation-plan.md) covers the reusable process. Read only this introduction and the requested step: grep `^### Step 110.` for it.

### Step 110.1 - Promote D04 Narrowly In The Docs

Status: complete. Dependencies: none.

**Implementation prompt**

Edit the out-of-scope line in `AGENTS.md` so "player attacks" reads as allowed only for the weapon hit zone of plan V31, and update D04 in `docs/deferred-work.md` to say that the hit-zone damage shipped under plan V31 while projectiles, fire rate, abilities and stats remain deferred (D-31-1). Move nothing else out of the register.

**Focused checks:** no code test; confirm no other file mentions the old wording by grep.

**Acceptance:** both files describe the same narrow scope; no other file changed.

**Execution and verification**

Changed `AGENTS.md` (out-of-scope line) and `docs/deferred-work.md` (D04 note). Grep for the old wording found only historical plans, `README.md` and `docs/mechanics.md`, which describe past scope and were left unchanged. Both files state the same scope. Evidence: diff of the two files only.

### Step 110.2 - Weapon Configuration On The Class

Status: complete. Dependencies: 110.1.

**Implementation prompt**

In `app/src/game/config/data.ts` add a typed `weapon` block to the player class config: `type` (string), `lengthTiles`, `dpsHpPerSecond`, validated with the file's existing `reject(path, message)` style. Add the named constant `WEAPON_HIT_ZONE_WIDTH_TILES` with units and a "placeholder, user approval pending tuning" source note. Author the paladin as `type: "sword"` with a placeholder length and `dpsHpPerSecond: 375` (D-31-8 to D-31-10). Do not add a weapon table or other weapon types.

**Focused checks:** a failing-first config test accepts the paladin weapon; rejects a missing block, a non-positive length and a non-positive or non-finite DPS.

**Acceptance:** focused tests and `npx tsc -b` pass.

**Execution and verification**

Added `weapon` to `encounter.player` (there is no separate class config), `WEAPON_HIT_ZONE_WIDTH_TILES` (0.5, placeholder) and the sword (1.5 tiles placeholder, 375 HP/s) in `encounter.json`, validated in `data.ts`, exposed as `config.player.weapon`. Failing-first tests in `data.test.ts` were seen failing, then pass; `npx tsc -b` passes. Known: `rules-fingerprint.test.ts` fails until phase 111 bumps `rulesVersion` and the fingerprint together (D-31-13).

### Step 110.3 - Hit Zone Geometry And Overlap

Status: complete. Dependencies: 110.2.

**Implementation prompt**

Add pure functions under `app/src/game/simulation/` (extending `geometry.ts` where the oriented-rectangle overlap fits): build the oriented rectangle from the player centre, aim angle, weapon length and the width constant, starting at the centre (D-31-6, D-31-7); test its overlap with an enemy's existing body shape. No React, Phaser or DOM.

**Focused checks:** a failing-first test covers an enemy straight ahead, behind (no hit), beside beyond the width (no hit), touching at the far end, an angle of 90 degrees, and a body-shape circle overlapping only by its edge.

**Acceptance:** focused tests, `npx tsc -b`, `npm run bench` against `main` and the benchmark gate pass; the `verifier` runs `npm run test:mutation:diff` for the changed modules.

**Execution and verification**

Added `weaponHitZone` and `weaponHitZoneOverlapsBody` to `geometry.ts`, tested in `hit-zone.test.ts` (seen failing first, now 10 pass); `npx tsc -b` passes. Bench gate and mutation diff: see below. Verification at branch level: `npm run verify` passes; bench gate passed (5 rounds vs origin/main, worst +3.2% on queen-densest-phase, threshold 20%); non-soak browser suite passed (52 specs); mutation diff run by the owner (batch1 data/encounter/geometry/phases 95.4%, batch2 simulation 96.2%): survivors on this branch's changed lines were killed with new tests, the remaining survivors are on unchanged lines and `simulation.ts:1187` is equivalent.

### Step 110.4 - Damage Step With Aim Input

Status: complete. Dependencies: 110.3.

**Implementation prompt**

Add `aimRadians: number | null` to the fixed-step input. Each step, when it is not null, every enemy with health that is not invulnerable and not cleared and whose body overlaps the zone loses `dpsHpPerSecond x stepSeconds`; at 0 HP it is cleared exactly as `applyProgression` clears it today (D-31-3 to D-31-5, D-31-11). Run it where `applyProgression` runs, before phase gates. Leave `applyProgression` in place until phase 111.

**Focused checks:** a failing-first simulation test covers damage per step equal to dps x step, no damage with a null aim, no damage while `invulnerableUntilSeconds` is in the future, clearing at 0 HP, two overlapped enemies both damaged, and a replay with the same aim sequence giving identical state.

**Acceptance:** focused tests and `npx tsc -b` pass; the `verifier` runs the mutation diff and bench for `simulation.ts`.

**Execution and verification**

Added optional `aimRadians` to `SimulationInput` and `applyWeaponDamage` in `simulation.ts`, run before `applyProgression`; tested in `weapon-damage.test.ts` (3 of 8 seen failing first, the rest assert absence of damage). Focused tests and `npx tsc -b` pass.  Bench and mutation diff: Verification at branch level: `npm run verify` passes; bench gate passed (5 rounds vs origin/main, worst +3.2% on queen-densest-phase, threshold 20%); non-soak browser suite passed (52 specs); mutation diff run by the owner (batch1 data/encounter/geometry/phases 95.4%, batch2 simulation 96.2%): survivors on this branch's changed lines were killed with new tests, the remaining survivors are on unchanged lines and `simulation.ts:1187` is equivalent.
