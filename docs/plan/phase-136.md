# Phase 136: Miasma Encounter Data And Acceptance

> Step prompts and execution records for phase 136 of [plan V45](../plan-v45.md), whose general sections stay the authority for how to work; [the implementation plan](../../implementation-plan.md) covers the reusable process. Read only this introduction and the requested step: grep `^### Step 136.` and read that section. When every step here is complete, move this file to `docs/plan-archive/phase-136.md` and replace the plan's step lines with one-sentence outcomes.

Every value in this phase comes from [the owned Miasma value sheet](../miasma-encounter.md). Do not look for another source and do not add encounter-external behaviour.

### Step 136.1 - Author Miasma Data And Its Rules Identity

Status: complete. Dependencies: 135.3.

**Implementation prompt**

Add Miasma as a fourth encounter using the generic capabilities from phases 134 and 135:

- Add `miasma-cube.json`, `miasma-portal.json` and `miasma-gun.json`; one archetype per role, no per-radius or per-delay clones.
- Add the 60 x 60 square arena, exact player spawn, cube opening offset, 24 portal offsets and 9 gun offsets/headings/delays from the value sheet.
- Author cube rings, green `one-of`/stepped cadence, the spawn-gated blue front ring and the gun spread with the exact values in the sheet.
- Add grey, green, blue and laser projectile entries with normalized damage, motion/range/lifetime, persistent `once-per-shard` hits and existing body outlines. Add simple project-owned appearance entries without image assets.
- Register encounter id `miasma`, display name `Miasma`, rules version `miasma-paladin-v1`, capacity at least 33 and the existing session/countdown model. It is endless and reports elapsed seconds only.
- Use `tuningSource: "encounter-sheet"` and projectile source `docs/miasma-encounter.md v1`.
- Add the Miasma rules fingerprint in the same edit. Do not change an existing encounter entry, rules version or fingerprint.

Do not add a start line, exit, timed clear, survival milestone, score, zoom event, difficulty preset, destroy-on-hit policy or tagger editor. Reuse the plain square renderer and current result/HUD paths.

**Focused checks:** failing data/config tests first for exact entity counts, all positions/headings/delays, 12 blue-eligible portals, normalized damages, projectile motion/expiration, no health/contact damage, capacity and the encounter enumeration/fingerprint addition. Existing Queen, Worm and Loom data/fingerprint assertions must remain unchanged except additive catalog counts.

**Acceptance:** the complete encounter is expressed only in typed data and shared generic mechanics; all values match the owned sheet; Miasma has a new isolated rules identity; all existing encounter identities remain unchanged; focused tests and `npx tsc -b` pass.

**Execution and verification**

What changed: `miasma-cube.json`, `miasma-portal.json` and `miasma-gun.json` (one archetype per role); the `miasma-square` arena; the `miasma` encounter entry (`miasma-paladin-v1`, capacity 33, `arena-offset` opening); four `miasma-*` projectiles and four appearances (Loom templates, new palettes); the `miasma` rules fingerprint. `config/data.ts` registers the three files. Additive catalog edits: the appearance count constant in `validate/appearance.ts` (22 to 26), and `research/studyExport.ts` now validates the shared catalog under the largest shipped encounter capacity (an unchanged export of a Queen file failed once Miasma's 24-minion spawn exceeded the Queen config's 12). Existing tests changed only for additive counts or that shared cap: `data.test.ts`, `data-contract.test.ts`, `config.test.ts`, `export-contract.test.ts`, `studyExport.test.ts`, `taggingOptions.test.ts`. No existing encounter entry, rules version or fingerprint changed.

Checks: new `config/miasma-data.test.ts` was seen failing first (`Unknown encounter: miasma`), then passed (13 tests). `npx vitest run src/game/config src/research src/game/phaser`: all pass. `npm run typecheck` and `npm run lint`: clean.

- Complete encounter in typed data and shared mechanics: no simulation, Phaser or UI source was edited in this step.
- Values match the sheet: `miasma-data.test.ts` asserts offsets, headings, delays, cadences, patterns, projectile values and bodies.
- New rules identity, existing identities unchanged: fingerprint test passes for all four encounters; `miasma-data.test.ts` pins the other three versions.
- Focused tests and typecheck pass.

### Step 136.2 - Prove Fight Timing, Determinism And Existing-Encounter Isolation

Status: complete. Dependencies: 136.1.

**Implementation prompt**

Add a focused `miasma-encounter.test.ts` by following the structure of existing encounter integration suites. Exercise the real validated shipped configuration and fixed-step simulation, not duplicate fixture constants scattered through tests.

Cover the value sheet's acceptance values:

- Opening counts: one cube, 24 portals and 9 guns, with 33 minions and no boss health bar requirement.
- Exact portal stationary/start/turn times, derived speeds/headings, partial first leg and loop repeat.
- Cube grey volleys at steps 1, 25, 131 and 155, six arms each, -30-degree initial offset and -10-degree per-cycle advance.
- Green player/owner alternatives, discrete owner offsets, random cooldown choices, ramp cap and pending-rearm preservation.
- Exactly 12 blue attacks enabled, three arms at current heading +90, boomerang reversal at 0.75 seconds and expiry at 1.5 seconds.
- Eight guns starting at step 1 and one at step 5, pairs every 40 steps on heading -90 and heading.
- Grey/green/laser range expiry and every projectile's once-only persistent hit behaviour under existing Paladin damage rules.
- Same seed plus same inputs gives the same run; a different seed can change only gameplay-random choices. No new RNG draws occur in existing encounters.
- The attempt remains endless until player death and reports elapsed seconds without milestone/score state.

Retain all existing Loom tests unchanged. Do not weaken a failing property or contract test; stop and report any counterexample under the repository rule.

**Focused checks:** write each integration assertion against the value sheet before changing data. Run only the new focused suite and directly affected config/simulation suites while iterating, then `npx tsc -b`.

**Acceptance:** real Miasma data demonstrates every fight-local behaviour and deterministic bound in the owned sheet; no encounter-specific simulation branch exists; existing encounter suites remain valid; focused tests and typecheck pass.

**Execution and verification**

What changed: new `simulation/miasma-encounter.test.ts` (22 tests) over the real shipped config. No simulation source changed. The data was authored in 136.1 before this suite, so these tests were not seen failing first; they were written against the sheet and the one expectation set that did not match first run was a test fault (arrival-order assumptions and expiry off-by-one), each corrected to the sheet's values, never loosened.

Checks: `npx vitest run src/game/simulation/miasma-encounter.test.ts`: 22 pass. `npm run typecheck`, `npm run lint`: clean.

- Opening counts and no health: first test (1 cube, 24 portals, 9 guns, 33 minions, `healthHp` null).
- Portal timing, speeds, headings, half first leg, +90 turns, 800-step repeat: portal tests.
- Cube volleys at steps 1, 25, 131, 155 (and 261, 285) with the -30 and -10 progression: grey test.
- Green alternatives, discrete offsets over seeds, draw order and count, ramp cap and rearm at fire time: green, draw and cooldown tests.
- 12 blue portals, three arms at heading + 90, reversal at 0.75 s and expiry at 1.5 s: blue tests.
- Guns at step 1 (eight) and step 5 (one), pairs every 40 steps: gun test.
- Expiry of grey, green and laser, and once-only persistent hits for all four: expiry and hit tests.
- Determinism and seed isolation; existing encounters' generator cursors pinned (characterized from unchanged simulation code, not from a pre-change run): determinism tests.
- Endless until death, no score/milestone state, no Miasma branch in simulation/Phaser/UI sources: last three tests.

### Step 136.3 - Browser Acceptance And Documentation Handoff

Status: complete. Dependencies: 136.2.

**Implementation prompt**

Add focused browser coverage following the existing encounter spec philosophy and helpers:

- Select Miasma from Home and verify the real opening entity counts and square arena through observable state.
- Verify visible projectile/entity bounds remain within the runtime contract, using values imported/read from application sources rather than copied literals where required.
- Verify the fight remains elapsed-time-only with no goal/exit/score UI. Do not add debug-only production controls for the test.
- Keep the new spec free of fixed sleeps, give loop-heavy tests a CPU-starved-runner timeout, run it with `--repeat-each=10`, and perform the required CPU-load check before any push.

Update `docs/mechanics.md` with a concise Miasma section generated from the owned value sheet: inventory, arena, derived square loops, attack tables, stepped cadence, projectile profiles, persistent hit policy, endless result and authored body placeholders. State that the new owner/square-loop/discrete/stepped fields are data-only for now and have no new tagger controls; do not implement those controls.

Do not modify historical plans or the existing Loom mechanics section. Put all additive shared-schema notes in the new Miasma section. No external source references are needed in the mechanics handoff.

**Focused checks:** run only the new/changed browser spec while iterating. At phase end run `npm run verify`, the required benchmark/mutation gates and delegate the full non-soak browser suite plus final mutation coverage as plan V45 requires.

**Acceptance:** Miasma is playable from Home with the verified fight and simple existing presentation; documentation matches shipped data and discloses placeholders/tagger limits; Loom remains playable and unchanged; all V45 verification gates pass. No commit or push is authorized by this phase.

**Execution and verification**

What changed: new `tests/miasma.spec.ts` (two tests: Miasma chosen from Home with 34 entities and a square 60 x 60 arena; shot and entity counts within `liveShardBoundForEncounter` and the minion cap, elapsed time advancing, no score/goal/exit/milestone text, and a death result reporting elapsed seconds). Bounds and the display name are read from application sources. No fixed sleeps; a 120 s and a 180 s timeout for CPU-starved runners. New "The Miasma Encounter (Plan V45)" section in `docs/mechanics.md`; the Loom section and historical plans are untouched.

Checks run: `npm run test:e2e -- --grep "Miasma"` (3 repeats each): 6 pass. `npm run typecheck` and `npm run lint`: clean.

Gates run by the orchestrator afterwards: `npm run verify` (lint, typecheck pass; all 190 test files and 2975 tests pass; the `test` gate still exits non-zero only because the slow-test reporter flags two Killer Bee Queen tests that use more than 50% of their timeout on this host, which fails identically on the unchanged base branch; `npm run build` passes separately); `CI=true npm run test:e2e -- --grep-invert @soak`: 57 passed; the Miasma spec with `--repeat-each=10`: 20 passed; the Miasma spec with every core busy (CPU load), 2 repeats: 4 passed; `npm run bench` alternating base and head, 3 rounds: largest change +9.1% (queen-densest-phase), under the 20% threshold; `npm run test:mutation:diff`: completed, exit 0, 98 survivors across 910 mutants.

**Review repairs**

- The green-cooldown test now asserts the value sheet's schedule from independent literals (not the production ramp helper), checks each rearm drew from the choices in force at fire time, and a new test checks that a ramp event never moves a pending shot's time.
- The pinned seed cursors for Loom, Queen and Crystal Worm were re-recorded on an unchanged `origin/main` worktree (since removed); the values were identical.
- Config validation now rejects a square-loop movement or an owner-distance gate on an archetype no owner spawns (like the owner-aimed rule), with tests. A derived heading already requires an owner-placement.
- The "more spawned minions than allowed" tests are back to 13 against the Queen's cap of 12; the Miasma files are validated under their own cap instead of raising everyone's.
- Study export validates the edited monster under the cap of the encounter that fields it, with only the files it can spawn, instead of the largest cap for all.
- A phase or sub-phase change now keeps the spawn-time distance gate and instance initial delay, and resolves a square loop's speed on entry (the spawn-time owner distance is kept on the enemy for this).
