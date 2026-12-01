# Phase 110: Weapon Hit Zone And Damage In The Engine

> Step prompts and execution records for phase 110 of [plan v31](../plan-v31.md), whose general sections stay the authority for how to work; [the implementation plan](../../implementation-plan.md) covers the reusable process. Read only this introduction and the requested step: grep `^### Step 110.` for it.

### Step 110.1 - Promote D04 Narrowly In The Docs

Status: pending. Dependencies: none.

**Implementation prompt**

Edit the out-of-scope line in `AGENTS.md` so "player attacks" reads as allowed only for the weapon hit zone of plan V31, and update D04 in `docs/deferred-work.md` to say that the hit-zone damage shipped under plan V31 while projectiles, fire rate, abilities and stats remain deferred (D-31-1). Move nothing else out of the register.

**Focused checks:** no code test; confirm no other file mentions the old wording by grep.

**Acceptance:** both files describe the same narrow scope; no other file changed.

### Step 110.2 - Weapon Configuration On The Class

Status: pending. Dependencies: 110.1.

**Implementation prompt**

In `app/src/game/config/data.ts` add a typed `weapon` block to the player class config: `type` (string), `lengthTiles`, `dpsHpPerSecond`, validated with the file's existing `reject(path, message)` style. Add the named constant `WEAPON_HIT_ZONE_WIDTH_TILES` with units and a "placeholder, user approval pending tuning" source note. Author the paladin as `type: "sword"` with a placeholder length and `dpsHpPerSecond: 375` (D-31-8 to D-31-10). Do not add a weapon table or other weapon types.

**Focused checks:** a failing-first config test accepts the paladin weapon; rejects a missing block, a non-positive length and a non-positive or non-finite DPS.

**Acceptance:** focused tests and `npx tsc -b` pass.

### Step 110.3 - Hit Zone Geometry And Overlap

Status: pending. Dependencies: 110.2.

**Implementation prompt**

Add pure functions under `app/src/game/simulation/` (extending `geometry.ts` where the oriented-rectangle overlap fits): build the oriented rectangle from the player centre, aim angle, weapon length and the width constant, starting at the centre (D-31-6, D-31-7); test its overlap with an enemy's existing body shape. No React, Phaser or DOM.

**Focused checks:** a failing-first test covers an enemy straight ahead, behind (no hit), beside beyond the width (no hit), touching at the far end, an angle of 90 degrees, and a body-shape circle overlapping only by its edge.

**Acceptance:** focused tests, `npx tsc -b`, `npm run bench` against `main` and the benchmark gate pass; the `verifier` runs `npm run test:mutation:diff` for the changed modules.

### Step 110.4 - Damage Step With Aim Input

Status: pending. Dependencies: 110.3.

**Implementation prompt**

Add `aimRadians: number | null` to the fixed-step input. Each step, when it is not null, every enemy with health that is not invulnerable and not cleared and whose body overlaps the zone loses `dpsHpPerSecond x stepSeconds`; at 0 HP it is cleared exactly as `applyProgression` clears it today (D-31-3 to D-31-5, D-31-11). Run it where `applyProgression` runs, before phase gates. Leave `applyProgression` in place until phase 111.

**Focused checks:** a failing-first simulation test covers damage per step equal to dps x step, no damage with a null aim, no damage while `invulnerableUntilSeconds` is in the future, clearing at 0 HP, two overlapped enemies both damaged, and a replay with the same aim sequence giving identical state.

**Acceptance:** focused tests and `npx tsc -b` pass; the `verifier` runs the mutation diff and bench for `simulation.ts`.
