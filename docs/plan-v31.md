# Plan V31: The Player Inflicts The Damage

Phases 110, 111 and 112. [The implementation plan](../implementation-plan.md) is the reusable process and the authority for how to work. This file is the authority for what phases 110-112 build and why. It is not authorization to implement them by itself.

Multica issue SAFE-28. Today the boss loses HP through an authored simulated DPS rate. This plan replaces it with a weapon hit zone: a fixed-width rectangle in front of the player, rotated about the player centre to follow the mouse, that damages every enemy it overlaps. Enemies also get health bars, drawn by the same code as the player's bar.

## Sources And Decision Authority

- [The implementation plan](../implementation-plan.md): the reusable process.
- [The deferred register](deferred-work.md), D04 "Player Attacks", and the out-of-scope line in `AGENTS.md`: both are narrowly promoted by D-31-1.
- `app/src/game/config/data.ts` (`simulated-dps` progression), `app/src/game/simulation/phases.ts` (`applyProgression`), `app/src/game/config/debug.ts` (`pauseProgression`), `app/src/game/phaser/encounter.ts` and `presentation.ts` (`healthBar`).
- This file: the decisions for phases 110-112. Later explicit user decisions override older statements; record changes here.
- The user's answers of 2026-12-01 to the `/brainstorm` questions 1-20, recorded below as D-31-1 to D-31-20.

## Completed Baseline

| Plan | Phases | Contents |
| ---- | ------ | -------- |
| [V30](plan-v30.md) | 108-109 | Attacks keep firing for the whole phase (drafted when this plan was written) |

## Confirmed Design

Stated as a delta against the current game (no new enemy, projectile or pattern kind):

- Boss HP drains only through `progression.kind = "simulated-dps"` (Queen: 375 HP/s). The player deals no damage.
- The player has one health bar; enemies have none. Enemies already carry `healthHp`, `maxHealthHp` and `invulnerableUntilSeconds`.
- This plan adds a weapon on the player class, a hit-zone damage step in the simulation, an aim angle as a per-step input, mouse aiming and a drawn hit zone in Phaser, and enemy health bars. It removes `simulated-dps` and the `pauseProgression` debug setting.

## Recorded User Decisions - 2026-12-01

- **D-31-1. D04 is promoted narrowly.** Only the weapon hit zone that deals damage per second. No projectiles, fire rate, abilities or stat surface. `AGENTS.md` and D04 are edited to say so. (Question 1a.)
- **D-31-2. `simulated-dps` is removed entirely,** so only the player drains HP. (Question 2a.)
- **D-31-3. Damage is continuous:** each fixed step, every overlapped enemy loses `dps x step`. (Question 3a.)
- **D-31-4. The weapon is always on** while an enemy is inside the zone. No button or input state. (Question 4a.)
- **D-31-5. Every enemy with health can be hurt** and can be hurt by the weapon, but only the primary enemy's death clears the run (a minion at 0 HP stays dead and the fight goes on; fixed 2026-12-03 after the owner saw a minion kill show "boss defeated"). The existing invulnerability rules also block player damage. (Question 5a.)
- **D-31-6. The hit test is the zone rectangle against the enemy's existing body shape.** (Question 6a.)
- **D-31-7. The zone starts at the player centre,** and its length is measured from there. The centre is the rotation pivot. (Question 7a.)
- **D-31-8. Weapon fields (`type`, `length`, `dps`) are inline on the class.** No weapon table. The width is one global constant. (Questions 8a and 10a.)
- **D-31-9. Only the sword is authored.** `type` is a string and length is data, so other weapons are added later as data. (Question 9a.)
- **D-31-10. Values are placeholders.** Width and sword length are named constants marked as placeholders; sword DPS is the current 375 HP/s. (Question 10a.) **Amended 2026-12-03 (owner-requested):** the sword length is now 3.5 tiles, taken from the game documentation (Warrior/Knight/Paladin swords), replacing the 1.5-tile placeholder. Width and DPS are unchanged. Queen rulesVersion advanced to `killer-bee-queen-nest-paladin-v17` and Crystal Worm to `crystal-worm-child-swarm-paladin-v9`. **Superseded by plan V32 (phase 114):** the zone length is now 3.778 tiles (3.5 from the body edge plus half the 0.556-tile body width), with versions `killer-bee-queen-nest-paladin-v18` and `crystal-worm-child-swarm-paladin-v10`.
- **D-31-11. The aim angle is the mouse position converted to world space,** accounting for camera rotation. It is an input to every fixed simulation step, so the simulation stays deterministic and replayable. (Question 11a.)
- **D-31-12. Enemy bars:** every enemy with health shows a bar below it, always visible, hidden while that entity is invulnerable. The player's bar and the enemy bars share one drawing helper. (Question 12a.)
- **D-31-13. The Queen's `rulesVersion` and `rules-fingerprint.json` change together.** (Question 13a.)
- **D-31-14. The hit zone is a translucent filled rectangle** drawn with Phaser graphics, rotated about the player centre. No art. (Question 14a.)
- **D-31-15. TDD at three layers:** simulation, config validation, presentation helper. No new Playwright spec; browser specs that break are fixed to the recorded behaviour. (Question 15a.)
- **D-31-16. Invulnerability for the bar:** monsters while `invulnerableUntilSeconds` is in the future; the player only while the debug immortal setting is on. No new player invulnerability state. (Question 16a.)
- **D-31-17. The `pauseProgression` debug setting is removed.** (Question 17a.)
- **D-31-18. The loader rejects `simulated-dps` strictly.** Fixtures and tests that author it are updated in this plan. No compatibility code. (Question 18a.)
- **D-31-19. Drill mode, the tagger preview and the parity tests are not adapted.** They run with no aim and deal no damage. Tests that relied on the drain damage enemies through the weapon path or set HP directly. No second damage path. (Question 19a.)
- **D-31-20. The Queen's HP, gates and timers are unchanged; her pacing is shortened.** Her HP and HP gates are unchanged. Removing phase 7's 195 HP/s progression override (D-31-2) makes the weapon's 375 HP/s apply in every phase while the zone covers her body, so phase 8's entry moves from about 409.98 s to about 358.92 s and the whole fight from about 449.55 s to about 398.47 s. The owner accepted this shorter pacing. (Question 20a; acceptance recorded 2026-12-03.)

## Architecture

- Pure simulation: a function `weaponHitZone(playerPosition, aimRadians, weapon, width)` returns an oriented rectangle, and an overlap test checks it against an enemy body shape. Both live under `app/src/game/simulation/` and are independent of React and Phaser.
- The damage step replaces `applyProgression` in the fixed step, after movement and before phase gates, skipping invulnerable and cleared enemies.
- Phaser converts the pointer to a world angle (accounting for camera rotation) and passes it as a step input. It also draws the zone.
- One health-bar drawing helper, parameterised by position, size, fill ratio and visibility, serves the player and every enemy.

## Target Data Shapes

- Class: `weapon: { type: string; lengthTiles: number; dpsHpPerSecond: number }` (paladin: `type: "sword"`).
- Constant: `WEAPON_HIT_ZONE_WIDTH_TILES` (placeholder, global).
- Step input: `aimRadians: number | null` (`null` means no weapon this step).
- Removed: `Progression` kind `simulated-dps` and the `pauseProgression` debug key.

## Approved Scope And Review Gates

In scope: D-31-1 to D-31-20 only.

Out of scope: projectiles, fire rate, abilities, other weapon types (DEF in the register), a player invulnerability state, retuning the Queen, a weapon table, a hold-to-attack input, new art, and any new Playwright spec.

Review gates:

- Failing test first for each behaviour; `npx tsc -b` passes.
- `npm run verify` from `app/` passes; the `verifier` runs the full non-soak browser suite before the pull request.
- Changed modules inside the Stryker globs go through `npm run test:mutation:diff` via the `verifier`, in batches of at most four files.
- `simulation.ts` and `geometry.ts` are hot-path modules: run `npm run bench` against `main` and the benchmark gate.
- `rules-fingerprint.json` changes together with the `rulesVersion` bump; any characterization snapshot that must change is regenerated by its script and called out.
- No commit, push or later phase without explicit authorization.

## Phase Index

| Phase | Title | Status | Dependencies |
| ----- | ----- | ------ | ------------ |
| 110 | Weapon Hit Zone And Damage In The Engine | complete | none |
| 111 | Remove Simulated DPS And Ship The Rules Change | complete | Phase 110 |
| 112 | Mouse Aim, Hit Zone Drawing And Shared Health Bars | complete | Phase 110 |

## Phase 110: Weapon Hit Zone And Damage In The Engine

[Step prompts](plan/phase-110.md).

- 110.1 - Promote D04 Narrowly In The Docs: complete. Dependencies: none.
- 110.2 - Weapon Configuration On The Class: complete. Dependencies: 110.1.
- 110.3 - Hit Zone Geometry And Overlap: complete. Dependencies: 110.2.
- 110.4 - Damage Step With Aim Input: complete. Dependencies: 110.3.

## Phase 111: Remove Simulated DPS And Ship The Rules Change

[Step prompts](plan/phase-111.md).

- 111.1 - Remove The Progression Kind And The Debug Setting: complete. Dependencies: phase 110.
- 111.2 - Update Fixtures And Tests, Bump The Rules Identity: complete. Dependencies: 111.1.

## Phase 112: Mouse Aim, Hit Zone Drawing And Shared Health Bars

[Step prompts](plan/phase-112.md).

- 112.1 - Shared Health Bar Helper: complete. Dependencies: phase 110.
- 112.2 - Enemy Health Bars: complete. Dependencies: 112.1.
- 112.3 - Mouse Aim And Hit Zone Drawing: complete. Dependencies: phase 110.
