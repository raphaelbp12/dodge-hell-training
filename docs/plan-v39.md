# Plan V39: Entities Do Not Block Each Other

Phase 121. [The implementation plan](../implementation-plan.md) is the reusable process and the authority for how to work. This file is the authority for what phase 121 builds and why. It is not authorization to implement it by itself.

Multica issue SAFE-48. The owner reports that entities block each other's movement and wants the player to pass through enemies, as a survival tactic. The owner treats this as a feature request, not a bug. The recorded rules already say there is no entity body blocking (`docs/mechanics.md`, row "Body contact"; `app/src/game/config/encounter.ts` rejects `blocksPlayer: true`), and a code read found no player-versus-enemy blocking, so the cause of what the owner sees is not yet known. This plan makes "no entity blocks another" one explicit, tested rule for every entity pair, and starts by finding the cause.

## Sources And Decision Authority

- [The implementation plan](../implementation-plan.md): the reusable process.
- `docs/mechanics.md` (row "Body contact", the pursuit and arena-constraint rules), `app/src/game/simulation/simulation.ts` (player movement, enemy pursuit, arena constraint), `app/src/game/simulation/geometry.ts` (`pursueBody`, `convexContactDistance`, `constrainBodyToArena`), `app/src/game/config/encounter.ts` (the `blocksPlayer` guard).
- This file: the decisions for phase 121. Later explicit user decisions override older statements; record changes here.
- The user's answers of 2026-12-05 to the `/brainstorm` questions 1-7 and the owner's closing instruction (always follow SOLID, YAGNI and DRY), recorded below as D-39-1 to D-39-8.

## Completed Baseline

| Plan | Phases | Contents |
| ---- | ------ | -------- |
| [V38](plan-v38.md) | 119-120 | Simulation damage events and enemy numbers built on them |

## Confirmed Design

Stated as a delta against the current game:

- Today the rules say there is no body blocking and enemies stop their pursuit at silhouette contact with the player. The owner still sees entities block each other.
- This plan makes passing through other bodies a stated rule for the player and every enemy, finds and removes whatever blocks now, and locks the rule with tests. Contact damage, the pursuit stop distance, arena limits, health, weapon and projectile rules do not change.

## Recorded User Decisions - 2026-12-05

- **D-39-1. The player passes through every enemy body.** Boss and minions. The owner treats this as a feature request: passing through is a survival tactic. (Question 1a.)
- **D-39-2. Enemies pass through each other.** Enemy with enemy, boss with minions included, no exceptions. (Questions 2b, 7a.)
- **D-39-3. One shared rule.** Entity bodies never block movement, for any pair. The code is one shared rule, not a flag or branch per entity kind, and it reuses the existing geometry and movement code. SOLID, YAGNI and DRY apply: no new framework, no speculative option. (The owner's closing instruction.)
- **D-39-4. Contact damage is unchanged.** Only monsters that already have contact damage keep it. (Question 3a.)
- **D-39-5. The pursuit stop distance stays.** An enemy still halts at silhouette contact with the player (`pursueBody`). That stop is not a block: the player can walk through the enemy and the enemy follows. (Question 4a.)
- **D-39-6. Rules version bump.** `rulesVersion` is bumped and `rules-fingerprint.json` is regenerated, so old bests are not compared with new runs. (Question 5a.)
- **D-39-7. Find the cause first.** The phase starts with a failing test that reproduces what blocks the owner, and the fix follows that cause. No fix is written before the cause is shown. (Question 6a.)
- **D-39-8. Documentation follows the rule.** The "Body contact" row in `docs/mechanics.md` states the rule for all pairs. No other document changes.

## Architecture

No new module. The movement code in `simulation.ts` and the helpers in `geometry.ts` are inspected for any rule that moves or holds an entity because of another entity's body. The only allowed body-aware movement is the arena constraint and the pursuit stop (D-39-5). Models, configuration and simulation stay independent of Phaser and React.

## Target Data Shapes

No shape changes. If step 121.1 shows a data field causes the blocking, that field is removed, not extended. The `blocksPlayer` field stays as it is unless 121.1 shows it is the cause.

## Approved Scope And Review Gates

In scope: D-39-1 to D-39-8 only.

Out of scope: new contact damage, a change to pursuit speed or stop distance, push-away or separation behaviour, a toggle or option for blocking, player attacks beyond the existing weapon zone, and any Phaser-only visual change.

Review gates:

- A failing test first for each blocked pair found (player with enemy, enemy with enemy, boss with minion), then passing.
- Tests that fix the rule: with overlapping bodies, positions follow the intended motion only, for every pair kind.
- `npx tsc -b` passes.
- `npm run verify` from `app/` and the full non-soak browser suite (`CI=true npm run test:e2e -- --grep-invert @soak`, delegated to the `verifier`) run after the final change and are recorded in the phase file.
- `rulesVersion` bumped and the fingerprint regenerated by the project's own script.
- No commit, push or later phase without explicit authorization.

## Phase Index

| Phase | Title | Status | Dependencies |
| ----- | ----- | ------ | ------------ |
| 121 | Entities Pass Through Each Other | pending | none |

## Phase 121: Entities Pass Through Each Other

Steps live in [phase 121](plan/phase-121.md).

- Step 121.1 - Find What Blocks Movement: pending. Dependencies: none.
- Step 121.2 - One Pass-Through Rule For Every Pair: pending. Dependencies: 121.1.
- Step 121.3 - Rules Version, Documentation And Final Verification: pending. Dependencies: 121.2.
