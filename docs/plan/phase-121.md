# Phase 121: Entities Pass Through Each Other

> Step prompts for phase 121 of [plan v39](../plan-v39.md), whose general sections stay the authority for how to work; [the implementation plan](../../implementation-plan.md) covers the reusable process. Read only this introduction and the requested step: grep `^### Step 121.` for it.

### Step 121.1 - Find What Blocks Movement

Status: pending. Dependencies: none.

**Implementation prompt**

Find what makes the owner's player, or any enemy, unable to move through another entity (D-39-1, D-39-2, D-39-7). Query the graphify graph for the player-movement and enemy-movement code in `simulation.ts`, `geometry.ts` (`pursueBody`, `constrainBodyToArena`) and the Phaser movement code, and look for any rule that holds or moves an entity because of another entity's body, for the player with an enemy, an enemy with an enemy and the boss with a minion. Write one failing-first test per blocked pair found, using the existing simulation test helpers, that reproduces the block. If no block exists in the simulation, check whether the block comes from the presentation layer or from how the boss and minions are authored, and write the failing test there. Do not fix anything in this step. If nothing reproduces, stop and report the exact pairs and phases checked, so the owner can supply reproduction steps.

**Focused checks:** each reproducing test fails for the stated reason and names the pair it covers. A pair with no block gets a passing guard test, which step 121.2 keeps.

**Acceptance:** the cause is named in the execution record with a file and line; every blocked pair has a failing test; no product code changed.

### Step 121.2 - One Pass-Through Rule For Every Pair

Status: pending. Dependencies: 121.1.

**Implementation prompt**

Remove the cause found in 121.1 so no entity body blocks another's movement (D-39-1 to D-39-5). Express it as one shared rule in the existing movement code, not a branch per entity kind (D-39-3). Keep the pursuit stop at silhouette contact (D-39-5), contact damage (D-39-4) and the arena constraint exactly as they are. Do not add push-away, separation or any toggle.

**Focused checks:** the failing tests from 121.1 pass; with overlapping bodies the player moves by its input and an enemy by its pursuit alone, for player with enemy, enemy with enemy, and boss with minion; the pursuit stop still halts an enemy at contact; contact damage tests pass unchanged.

**Acceptance:** focused tests and `npx tsc -b` pass; no duplicated rule across entity kinds; no new option or field.

### Step 121.3 - Rules Version, Documentation And Final Verification

Status: pending. Dependencies: 121.2.

**Implementation prompt**

Bump `rulesVersion` and regenerate `rules-fingerprint.json` with the project's own script (D-39-6); update the determinism and fingerprint tests that pin the old value. Rewrite the "Body contact" row in `docs/mechanics.md` so it states that no entity body blocks another, for every pair (D-39-8). Add or adjust one browser spec only if an existing spec asserted blocking; read app-defined values from source, never copied literals. Then run `npm run verify` from `app/` and the full non-soak browser suite (`CI=true npm run test:e2e -- --grep-invert @soak`, delegated to the `verifier`), and record both results in this phase's Execution and verification.

**Focused checks:** the fingerprint and determinism tests pass on the new version; a spec failing on deliberately changed behaviour is fixed to the recorded behaviour, never loosened.

**Acceptance:** `npm run verify` and the full non-soak browser suite pass after the last change and are recorded; the version is bumped; the mechanics row is updated.
