# Phase 179: Switchyard Acceptance And Handoff

> Part of [plan V61](../plan-v61.md). [The implementation plan](../../implementation-plan.md) is the authority for how to work; plan V61 is the authority for what this phase builds. Decisions cited as `DC-V61-n` are in that file.

### Step 179.1 - Browser Acceptance

Status: complete. Dependencies: 178.1.

**Implementation prompt**

Add `app/tests/switchyard.spec.ts`, modelled on `app/tests/foundry.spec.ts`. Run the fight on the paused clock (`launch(page, false)` or `finishCountdown(page, false)`, then `stepUntil` or `page.clock.runFor`), with no fixed sleeps and with `test.setTimeout` set for a CPU-starved runner. Read every version and value from the app's source. Cover:

- Switchyard starts from its Training card with its own name and arena.
- In a fight, striking the Shunter in phase 1 shows the clock's multiplier in the HUD, and moving out of reach removes it.
- A drill of phase 2 shows Sick with "This phase", and standing at the lamp raises the player's health.

Fix any other browser spec that states the old number of bosses or the old medal name to the new behaviour; never loosen one.

Run the practice bot once, unchanged, and record how long it survives and how many hits it takes: `BOT_LAB=1 BOT_PLAYLIST=baseline BOT_MAX_SECONDS=60 BOT_ENCOUNTER=switchyard npx vitest run --project node src/game/bot/bot.lab.test.ts`. This is information for the owner's tuning and not a gate.

**Focused checks:** run the new spec with `--repeat-each=10` once, and once under CPU load as `AGENTS.md` describes. Then follow the verification rules in `AGENTS.md` for `npm run verify`, the mutation diff of the changed simulation and configuration modules, and the browser suite or CI. Repeat the benchmark only if a hot-path module changed after step 176.2.

**Acceptance:** the new spec passes ten repeats and under CPU load, `npm run verify` passes, every changed line that can be mutated is covered by a test, and the bot's result is recorded. A failure that also happens on the base commit is recorded with that evidence and does not block the step.

**Execution and verification**

Added `app/tests/switchyard.spec.ts` with three tests, on the paused clock, with `test.setTimeout`, no fixed sleeps, and every value read from `encounter.json`, `arena.json` and `switchyard-shunter.json`:

- Switchyard starts from its Training card: rules version, one Shunter, player spawn, phase 1 id and the running arena shape equal the authored data.
- Striking in phase 1: each frame the player is put 2 tiles south of the Shunter, which walks between platforms, with the sword aimed north. The phase counter in the playfield shows `x2` (`strikeClockMultiplier`) and, with the player 8 tiles away, no longer shows it. Before the first strike it shows none.
- A drill of phase 2 (`?phase=1`): the conditions list shows Sick with "This phase", and after the player's health is halved, standing on the lamp raises it above that value.

The first draft opened the card from `./?seed=` and timed out on the radio; `seededUrl()` (as `orrery.spec.ts` uses) fixes it. No other browser spec states a number of bosses, the medal name or a closed list of encounters (a grep of `app/tests` for them, as in phase 171), so none changed.

Results: `CI=true npx playwright test tests/switchyard.spec.ts --retries=0`: 3 passed. `--repeat-each=10`: 30 passed (2.8 min). Under CPU load (16 busy loops, all gone afterwards): 3 passed (47 s). `npx tsc -b` and `npx oxlint tests/switchyard.spec.ts` report nothing.

Practice bot, `BOT_LAB=1 BOT_PLAYLIST=baseline BOT_MAX_SECONDS=60 BOT_ENCOUNTER=switchyard npx vitest run --project node src/game/bot/bot.lab.test.ts`: seed 1 survives the 60 s limit with 0 hits and 775 of 775 HP, and ends in phase 1 (the Shunter has no health, so there is no boss HP to report). Information for the owner's tuning, not a gate.

Final gates of the plan, run on 2026-12-19 at `5b1f36c` on the Windows development PC:

- Critic (Opus, high effort): approved after one fix round. It found that every `edge-burst` came from the first corner and two places with assertions that could not fail. After the approval came an explicit `"cycle"` selection counting as ordered (its own note, test first) and `path-motion.ts` joining the `simulation-rules` mutation shard, which the first `npm run verify` found missing.
- `npm run verify`: lint and typecheck pass; 5,613 tests pass and 2 are skipped; the command exits 1, because an existing Killer Bee Queen timeline test used 15.75 s of its 30 s limit, over the slow-test budget. On the base `d3cf229`, the same day and PC, it used 16.2 s and the command exits 1 the same way. `npm run build`, run separately, passes.
- Full non-soak browser suite: 109 of 110 pass at once; `effects.spec.ts` (the Queen's full-effects test) passed on its first retry, with 10 player pixels where more than 10 are required, so the command exits 1. Without retries on the base `d3cf229` it fails 6 of 6, with 8 to 10 pixels.
- Mutation diff, in a clone with LF line endings: 796 mutants in 29 files, 87.2 percent detected, and `mutation-summary.mjs --changed` exits 0: a test reaches every changed line. A first run was cut off at `DIFF_BUDGET_MINUTES` (24) with 793 of 796 tested and wrote no report, so the recorded run used 90 minutes in that clone only and took 25. The pull-request job keeps 24 and can be cut off the same way.
- Five mutants on changed lines survive: `validate-attack.ts:321` (the check of each projectile choice, which had no test before this plan either; only an argument was added), `validate/projectile.ts:125` and `:150` (`>` against `>=` exactly on a tolerance), `simulation.ts:251` (the content of the shared empty condition list) and `simulation.ts:262` (no test lists another enemy before the boss).
- The benchmark was not repeated: no module on the hot-path list changed after step 176.2.
- Not run: the `@soak` tests and CI, because nothing was pushed.

### Step 179.2 - Documentation Handoff

Status: complete. Dependencies: 179.1.

**Implementation prompt**

- `docs/itch-io/description.html`: name Switchyard among the bosses made for this game, raise the number of Training bosses by one, and add one sentence on striking the boss and staying with the lamp. The Challenge text does not change.
- `docs/mechanics.md`: add a Switchyard section after Foundry with the shipped values, the `path` motion and the four new fields or forms, stating that every value is trainer-authored and nothing is a ROTMG fidelity claim.
- `docs/moonlight-village/mechanics-study.md`: mark Switchyard as built in the roadmap table and C1 to C5 as available.
- In the final report, tell the owner to paste the updated description into the itch.io page after merge, and that the values are a first build awaiting their play test.

**Focused checks:** none beyond reading the three documents against the shipped data.

**Acceptance:** the three documents match the shipped data.

**Execution and verification**

- `docs/itch-io/description.html`: "Training: 8 bosses" became "Training: 9 bosses" (nine cards in `bossCards.ts`, Switchyard last), "Made for this game" now reads Loom, Orrery, Foundry and Switchyard, and one sentence says how Switchyard is cleared: survive 240 seconds in four phases of 60, strike the Shunter with the sword to run the clock twice as fast, and stay with the lamp to heal and speed it too. The Challenge text is unchanged.
- `docs/mechanics.md`: added "The Switchyard Encounter (Plan V61)" after Foundry: encounter and arena, the lamp, `path`, `move-to-point` to any point, `strikeClockMultiplier`, `healHpPerSecond` and `curesBleeding`, `playerConditions`, the four phases with their attacks, the minions, and every projectile. Values were read from `encounter.json`, `arena.json`, `difficulties.json`, `projectiles.json` and the four `switchyard-*.json` enemy files. It states that every value is trainer-authored and nothing is a ROTMG fidelity claim.
- `docs/moonlight-village/mechanics-study.md`: the roadmap row for Switchyard says "built", and a line under the group C table says C1 to C5 are available.
- Owner: paste the updated description into the itch.io page after merge (the deploy does not update it). The values are a first build awaiting their play test.
