# Phase 167: Orrery Acceptance And Handoff

> Part of [plan V59](../plan-v59.md). [The implementation plan](../../implementation-plan.md) is the authority for how to work; plan V59 is the authority for what this phase builds. Decisions cited as `DC-V59-n` are in that file.

### Step 167.1 - Bounds, Benchmark And Browser Acceptance

Status: pending. Dependencies: 166.1, 166.2.

**Implementation prompt**

Prove the shipped encounter at its limits and in the browser.

- Add an Orrery runtime-bound soak beside `app/src/game/simulation/celestial-runtime-bounds.soak.test.ts`, under the same `@soak` and CI policy: over a long seeded run at every difficulty, live shards and live minions stay within the derived bounds of `app/src/game/config/encounter/bounds.ts`. The owner set no bullet budget for this encounter (DC-V59-6), so the bound is whatever the data derives; record the derived and the observed peak in the execution record.
- Run `npm run bench` against `main` and the benchmark gate.
- Add `app/tests/orrery.spec.ts`, modelled on `app/tests/loom.spec.ts`. Run the fight on the paused clock (`launch(page, false)` or `finishCountdown(page, false)`, then `stepUntil` or `page.clock.runFor`); no fixed sleeps. Cover: Orrery starts from Training with its name and arena; in a Challenge run of Orrery the HUD's remaining time falls at double speed and shows `x2` once the player has stood in the zone for the charge time, and the fight clears before the elapsed time reaches the goal. Read every version or value from the app's source, never a copied literal. Set `test.setTimeout` for a CPU-starved runner, run the spec with `--repeat-each=10`, and run it once under CPU load as AGENTS.md describes.
- Fix every other browser spec that asserts the old count of six fights or the old playlist order to the recorded behaviour; never loosen one.
- Run the bot once, without changing it: `BOT_MAX_SECONDS=60 BOT_ENCOUNTER=orrery npx vitest run --project node src/game/bot/bot.lab.test.ts`. Record how long it survives and how many hits it takes. This is information for the owner's tuning, not a gate, and no value is tuned in this phase (DC-V59-22).

**Focused checks:** run only the new soak, the new spec and the specs changed for the count. A property, contract or mutation test that fails on current code is a finding: record it and stop for an owner decision.

**Acceptance:** the bounds hold at every difficulty, the benchmark gate passes, the new browser spec passes ten repeats and under CPU load, and the bot's result is recorded.

**Execution and verification**

- Soak: `app/src/game/simulation/orrery-runtime-bounds.soak.test.ts` (`npm run test:soak:sim` project), 300 simulated seconds per difficulty with the survive goal removed, strafing player kept alive. Passed, 3 tests. Derived bound (`liveShardBoundForEncounter`) against observed peak shards: easy 151692 / 223, normal 156192 / 261, hard 162044 / 327. Minions: derived `maxConcurrentMinions` 44, observed peak 43 at all three.
- Benchmark: gate PASS against `origin/main` 489f852, threshold 20 percent; advance-shard-x1000 10.2566 ms base and 10.2548 ms head; minion-encounter 3.2088 and 3.1707; queen-densest-phase 11.8394 and 11.5300; swept-overlap-x1000 41.3927 and 41.3084; run by the verifier agent.
- Browser: `app/tests/orrery.spec.ts` (2 tests, paused clock, values read from `encounter.json`, `difficulties.json` and the Easy playlist, `test.setTimeout`). The Challenge test reaches fight 6 by setting the live phase to `cleared` through the `trackedGames` seam for each earlier fight, then stands on the Lamp. Passed: 20 of 20 with `--repeat-each=10 --workers=4`; passed under one busy loop per core (16 loops), 1.5 min. The final type-only edit to the `orreryEasy` constant was checked with `npx tsc -b` and oxlint, not rerun in the browser.
- Count: no existing browser spec hard-codes six fights or the old order (they read the playlist files), so none changed.
- Bot (`BOT_MAX_SECONDS=60 BOT_ENCOUNTER=orrery`, seed 1, bot unchanged): easy cleared at 30.0 s with 0 hits, normal at 45.0 s with 0 hits, hard at 60.0 s with 0 hits, 775 HP left. Information for tuning only (DC-V59-22).

### Step 167.2 - Documentation Handoff

Status: pending. Dependencies: 167.1.

**Implementation prompt**

- `docs/itch-io/description.html`: the Challenge line names seven boss fights, with Orrery between Shatters: Patience and O3: Celestial. Add one sentence on the zone: standing by the Lamp makes the survive clock run twice as fast.
- `docs/mechanics.md`: add an Orrery section beside the Loom section with the shipped values, the `accelerating` motion and the survive clock and zone rules, stating that every value is trainer-authored and nothing is a ROTMG fidelity claim.
- `docs/deferred-work.md`: no new entry (plan V59, "Recorded Decisions").
- In the final report, tell the owner to paste the updated description into the itch.io page after merge, and that the values are a first build awaiting their play test.

**Focused checks:** none beyond reading the two documents against the shipped data.

**Acceptance:** the documentation matches the shipped data and the description names the new encounter and its zone.

**Execution and verification**

- `docs/itch-io/description.html`: the Challenge line names seven fights with Orrery between Shatters: Patience and O3: Celestial, plus one sentence on the Lamp doubling the survive clock.
- `docs/mechanics.md`: new "The Orrery Encounter (Plan V59)" section before Patience, with the shipped values read from `encounter.json`, the enemy files and `projectiles.json`, the `accelerating` motion, the survive clock and zone rules, and the statement that every value is trainer-authored with no ROTMG fidelity claim.
- `docs/deferred-work.md`: unchanged. Owner: paste the updated description into the itch.io page after merge; the values are a first build awaiting their play test.

### Review round 1

1. Zone archetype: `validateEncounterConfig` now checks `surviveZone.archetype` against the encounter's own spawn graph (primary, timed spawn, phase and sub-phase spawns); test uses Loom's archetype on Orrery.
2. Training clock: the survive clock speeds up only when the configuration has a survive goal (`surviveSeconds`); the zone still charges and lights without one; test added.
3. Lit: one exported `isSurviveZoneLit` in `simulation/survive-zone.ts` is used by the simulation, `surviveView` and the zone ring.
4. Cage attacks renamed `cage-inner` and `cage-outer`; only the `orrery` fingerprint entry refreshed; test added.
5. Medal "Six Crowns" renamed "Seven Crowns" (stored id `clear-every-boss` kept); test added.
6. Backdrop layout test: the brass exemption now applies only to the `orrery` theme.
7. `orrery.spec.ts` asserts the arena id equals the one in `encounter.json`.
8. `accelerating` validation tests assert a message pattern per rule.
9. Lamp halo stays three discs; reason recorded in `phase-166.md` step 166.2.
10. `plan-v59.md` Look table lists the added colours and the three one-step nudges.
11. `phase-166.md` says `BOSS_ACCENTS.orrery` was added by phase 165.
12. Investigated only: the five older encounters' derived bounds rose because `liveShardBoundForEncounter` sums every non-primary archetype of the shared catalogue, which now includes Orrery's eight.
14. Difficulties fingerprint is now per encounter (DC-V59-23): `difficulties.test.ts` problem function and cases reworked, `difficulties-fingerprint.json` holds one hash per encounter, `difficultiesVersion` back to 1, phase 165 and quality-gates text corrected; the six older blocks are identical to `origin/main`.
13. Mutation findings: tests added for `validate-attack.ts`, `attempts.ts`, `encounter-data.ts:197`, `projectiles.ts:33` and `:70`, `authored.ts:428` and the HUD `x2`; judged equivalent: `projectile.ts:309`, `projectiles.ts:26` and `:53`.

## Review round 3

- `orrery.spec.ts` no longer copies `"orrery-circle"` or `11.5` (the arena entry is looked up by the encounter's `arenaId`); zone icons now rise toward screen-up and are drawn upright under any camera rotation (`survive-zone-particles.ts`, `survive-zone-ring.ts`, tests added).

## Review round 2

- A. `survive-zone.ts` added to the `simulation-main` shard in `stryker.config.mjs`; `mutation-shards.test.mjs` expects it.
- B. `orrery.spec.ts` now compares the running game's arena shape with the `orrery-circle` entry of `arena.json` (kind, centre, radius 11.5).
- C. New `validate-zone.test.ts` (phase spawn, sub-phase spawn, chain, cycle, no phases or unknown id, unreachable) and `authored-zone.test.ts` (no `surviveZone` key without a zone, Orrery's five fields); `bounds.ts:25` branch removed because it equalled `resolveShardLifetime` (equivalent mutant).
- C follow-up. The round-1 tests killed nothing: `authored.ts:428` runs only when the module loads (a mutation run counts that as no test's coverage), and the zone fixtures used one archetype for primary and timed spawn and swallowed the walk's TypeError; tests now load `authored` inside each test, use distinct `p`/`t`/`z` archetypes and rethrow TypeErrors, plus a 2 s ramp lifetime case for `projectiles.ts:48`; `?? []` to a non-empty array at `validate.ts:39` and `:40` is an equivalent mutant (a string's `.spawns` and `.archetypeId` are undefined and `seen` is only queried by id).
- D. DC-V59-24 implemented: green disk, edge, rising icons (`survive-zone-particles.ts`), lit player glow, one-circle Lamp, `zoneGreen 0x6fd08c`; plan, phase 164 and phase 166 wording updated.
- E. `orrery.spec.ts` passed 6 of 6 with `--repeat-each=3`; screenshots in `app/orrery-shots.local/` (temporary spec deleted).
- D follow-up. The first shot showed no icons because the Playwright config forces `prefers-reduced-motion` (icons are off by design) and the first sizes were too faint; icons are now 0.35 tiles, alpha 0.9, lighter `zoneGlow 0xb7e7c5`, and the player glow reads at 0.42 centre opacity over 1 tile. Shots retaken with motion enabled, plus `inside-lit-zone-zoom.png`.

## Owner change: own goal

DC-V59-25 (2026-12-15). No status in this phase changed.

- Orrery left all three playlists (restored to `origin/main`); Challenge runs six fights again.
- `surviveSeconds` is now an optional field of the authored encounter entry (validator and `authored.ts`); Orrery's entry carries 90. Its `rules-fingerprint.json` entry was refreshed; the rules version `orrery-paladin-v1` is unchanged.
- The normal fight clears when the survive clock reaches 90 s; the survive bar and `x2` show in it, not only in replays. Seven Crowns still counts a full Orrery clear; a drill counts for nothing, as for every encounter.
- `difficulties.json` keeps an unused `orrery` block, because the validator requires every encounter to have one.
- Tests changed: `orrery-encounter`, `orrery-runtime-bounds.soak`, `survive-zone`, `playlists`, `medals`, `EncounterScreen`, `authored-zone`, and `orrery.spec.ts` (normal-fight test). Playlist-count assertions in `ChallengeScreen.test.tsx` and `App.challenge.test.tsx` returned to six.
- Docs: `docs/itch-io/description.html` (paste it into the itch.io page after merge), `docs/mechanics.md`, `docs/orrery/differences-from-the-reference-fight.md`.
