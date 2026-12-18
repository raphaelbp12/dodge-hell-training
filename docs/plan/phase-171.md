# Phase 171: Foundry Acceptance And Handoff

> Part of [plan V60](../plan-v60.md). [The implementation plan](../../implementation-plan.md) is the authority for how to work; plan V60 is the authority for what this phase builds. Decisions cited as `DC-V60-n` are in that file.

### Step 171.1 - Browser Acceptance

Status: implemented; `npm run verify` exits 1 on the development PC. Dependencies: 170.1.

**Implementation prompt**

Add `app/tests/foundry.spec.ts`, modelled on `app/tests/loom.spec.ts`. Run the fight on the paused clock (`launch(page, false)` or `finishCountdown(page, false)`, then `stepUntil` or `page.clock.runFor`), with no fixed sleeps and with `test.setTimeout` set for a CPU-starved runner. Read every version and value from the app's source. Cover:

- Foundry starts from its Training card with its own name and arena.
- A drill of phases 3 and 4 shows three furnaces, and destroying them moves the fight to Last Heat before the phase's time limit.

Fix any other browser spec that states the old number of bosses to the new behaviour; never loosen one.

Run the practice bot once, unchanged, and record how long it survives and how many hits it takes: `BOT_MAX_SECONDS=60 BOT_ENCOUNTER=foundry npx vitest run --project node src/game/bot/bot.lab.test.ts`. This is information for the owner's tuning and not a gate. The bot does not know about the furnaces (DC-V60-13).

**Focused checks:** run the new spec with `--repeat-each=10` once, and once under CPU load as `AGENTS.md` describes. Then follow the verification rules in `AGENTS.md` for `npm run verify`, the mutation diff of `phases.ts` and the validators, and CI.

**Acceptance:** the new spec passes ten repeats and under CPU load, `npm run verify` passes, every changed line that can be mutated is covered by a test, and the bot's result is recorded.

**Execution and verification**

Added `app/tests/foundry.spec.ts` with two tests, on the paused clock, with `test.setTimeout`, no fixed sleeps, and every value read from `encounter.json`, `arena.json` and `foundry-crucible.json`:

- Foundry starts from its Training card: rules version, one Crucible, player spawn, phase 1 id and the running arena shape equal the authored data.
- A drill of phases 3 and 4 (`?phase=2,3`) shows three furnaces. The test leaves each furnace one hit point (a seam like `cutBossHealth`), waits out their 2 s invulnerability, stands the player at each furnace and aims the sword at it, so the sword destroys them. It then asserts that Last Heat starts, that no furnace is left and that the elapsed time is below `exitAfterSeconds` (36 s).

The first draft set furnace health to zero. The simulation removes a minion only when the sword takes it to zero (`applyWeaponDamage`), so that draft failed at the phase 4 assertion; the sword version above replaced it. With the rule broken by hand (`phases.ts` `exitWhenSpawnsDestroyed === true` replaced by `false`, then restored) the second test fails with expected `phase-4-last-heat`, received `phase-3-furnaces`.

Results: `CI=true npx playwright test tests/foundry.spec.ts --retries=0`: 2 passed (10.5 s). `--repeat-each=10`: 20 passed (1.6 min). Under CPU load (16 busy loops, all gone afterwards): 2 passed (30.2 s). `npx tsc -b` passes. A grep found no browser spec that states a number of bosses or the medal name, so no other spec changed. The browser run needs `app/dist` (`npm run build`), which the preview server reads.

Practice bot, `BOT_LAB=1 BOT_PLAYLIST=baseline BOT_MAX_SECONDS=60 BOT_ENCOUNTER=foundry npx vitest run --project node src/game/bot/bot.lab.test.ts` (the lab skips without `BOT_LAB=1`, and Foundry is in no playlist, so it runs under the `baseline` one): seed 1 survives the 60 s limit with 0 hits and 775 of 775 HP; it ends in phase 2 with the Crucible at 16,756 of 36,000 HP (it was in phase 2 at 60 s; the bot does not know the furnaces). Information for the owner's tuning, not a gate.

The mutation diff of `phases.ts`, `npm run verify` and CI are left to the orchestrator.

### Step 171.2 - Documentation Handoff

Status: complete. Dependencies: 171.1.

**Implementation prompt**

- `docs/itch-io/description.html`: name Foundry among the bosses made for this game, raise the number of Training bosses by one, and add one sentence on the furnaces. The Challenge text does not change (DC-V60-4).
- `docs/mechanics.md`: add a Foundry section after Orrery with the shipped values and the rule of `exitWhenSpawnsDestroyed`, stating that every value is trainer-authored and nothing is a ROTMG fidelity claim.
- In the final report, tell the owner to paste the updated description into the itch.io page after merge, and that the values are a first build awaiting their play test.

**Focused checks:** none beyond reading both documents against the shipped data.

**Acceptance:** both documents match the shipped data.

**Execution and verification**

- `docs/itch-io/description.html`: "Training: 7 bosses" became "Training: 8 bosses". The Training home page has 8 cards (`bossCards.ts`: Killer Bee Queen, Oryx 3, Kitsune Umi, Patience, Crystal Worm, Loom, Orrery, Foundry; Oryx 3 is one card for its three fights), so 7 was right before and 8 is right now. "Made for this game" now reads Loom, Orrery and Foundry, and one short paragraph sentence says how Foundry is cleared and what the furnaces do. The Challenge text is unchanged (DC-V60-4).
- `docs/mechanics.md`: added "The Foundry Encounter (Plan V60)" after the Orrery section, with the arena, bullets, the four phases, the furnaces and their two phases, the `exitWhenSpawnsDestroyed` rule and the drill rules. Values were read from `foundry-crucible.json`, `foundry-furnace.json`, `projectiles.json`, `arena.json`, `encounter.json` and `difficulties.json`, and the rule from `phases.ts` and the two validators. It states that every value is trainer-authored and nothing is a ROTMG fidelity claim.
- Not changed: `README.md` (an older build log that lists no bosses past two and was not kept current for Loom or Orrery) and `app/src/ui/Changelog.tsx` (lists changes, not bosses, and has no Loom or Orrery entry); neither is wrong now.
- Screenshots retaken into `app/foundry-shots.local/` under their eight names, with `?effects=full` and a temporary spec that is deleted. They show the three-slot grate furnaces, the Crucible with its gear face and the Foundry home card.
- Owner: paste the updated description into the itch.io page after merge (the deploy does not update it). The values are a first build awaiting their play test.

## Review round 1

- DC-V60-8 rule: both validators (`validate/monster.ts`, `encounter/validate.ts`) now reject `exitWhenSpawnsDestroyed` when the same boss also spawns a phase-spawn archetype from a sub-phase of the same phase, a spawn wave, or an earlier phase with `despawnOnExit: false`. Tests in `spawns-destroyed-phase.test.ts` (one per source, in each validator, plus an accepted `despawnOnExit: true` case). The runtime predicate is unchanged. `docs/mechanics.md` and DC-V60-8 in `docs/plan-v60.md` state the rule.
- `foundry-rivet` colours changed to a pale heat body (`#FFE2B0`) with copper ends (`#B4633A`); size, rows and hitbox unchanged; the rules fingerprint did not change. The Look sentence in `docs/plan-v60.md` is updated.
- `layout.test.ts` gained a foundry test that the gears hold one fixed pose at clock 0, which is what the shared renderer draws under reduced motion.
- Screenshots `3`, `4b`, `5b` and `6` retaken. The unselected phase chips on the home card read normally once the page has settled; the earlier near-black text was a capture during the fade-in. `PhaseSelector` is unchanged.

## Final gates (2026-12-18)

- Critic: approved after one fix round. It could not judge the two "the owner has been shown" criteria of phases 169 and 170.
- `npm run verify` at `bb851c7`: lint and typecheck pass; 5,244 tests pass and 2 are skipped; the command still exits 1, because an existing Killer Bee Queen timeline test used 15.5 s of its 30 s limit, over the slow-test budget. `npm run build`, run separately, passes.
- Mutation diff at `bb851c7`: passes, and `mutation-summary.mjs --changed` exits 0. The first run found three changed lines no test reached, which led to the last test commit. Eight mutants on changed lines survive.
- Full non-soak browser suite at `2624dde`: 105 of 106 pass; `effects.spec.ts` (the Queen's full-effects test) passed only on a second retry, with 8 to 10 player pixels where more than 10 are required. Run six times without retries on this PC it fails 6 of 6 here and 5 of 6 on the base `923616d`, so it is not caused by this plan. After the last code change only `foundry.spec.ts` was repeated: 2 of 2 pass.
- Not run: the `@soak` tests, the benchmark (no hot-path module changed) and CI (nothing was pushed).
