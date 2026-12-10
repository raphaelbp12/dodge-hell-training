# Phase 144: Patience Encounter Data And Acceptance

> Step prompts and execution records for phase 144 of [plan V47](../plan-v47.md), whose general sections stay the authority for how to work; [the implementation plan](../../implementation-plan.md) covers the reusable process. Read only this introduction and the requested step: grep `^### Step 144.` and read that section. When every step here is complete, move this file to `docs/plan-archive/phase-144.md` and replace the plan's step lines with one-sentence outcomes.

Every value comes from [the owned Patience value sheet](../patience-encounter.md). Do not consult another source or add encounter-external behaviour.

### Step 144.1 - Author Patience Data And Rules Identity

Status: complete. Dependencies: 141.3, 142.2, 143.2.

**Implementation prompt**

Add the complete encounter using phases 141-143 and existing generic primitives:

- Add `patience-king`, `patience-turret` and `patience-shade`; one archetype per role and no per-position/per-speed clones.
- Add the 30 x 30 square arena, player spawn `(0.5,8.25)`, central King and exact 116-turret/4-Shade offsets/headings from the value sheet.
- Configure 120 opening minions and permanent Sick/Silenced/Drought. King has no attack or health.
- Author probabilistic turret fire with two projectile choices and speeds 2/3/5; use one front single-shot pattern per turret.
- Author two 16-arm Shade rings: blue at step 110 and red at 290, each repeating every 360 steps with `shotsPerBurst: 1` and the immaterial one-volley `shotIntervalSeconds: 0.1`. Add the chase/return/stop movement without attack resets.
- Add the four projectile entries with real damage values (blue 45, red 20), selected/constant speeds, range 36, red turret and red Shade Bleeding (the Shade no longer Curses) and every projectile armour-piercing, as amended by the owner decisions of 2026-12-10 (rules version `patience-paladin-v3`). All use persistent once-per-shard hits.
- Use simple project-owned appearances and the disclosed authored body placeholders.
- Register id `patience`, display name `Shatters: Patience`, rules version `patience-paladin-v3`, existing session/countdown model and endless elapsed-time results.
- Use `tuningSource: "encounter-sheet"` and projectile source `docs/patience-encounter.md v1`. Add only the Patience fingerprint.

Do not add orbiters, tile collision, destroy-on-hit, a 30-second clear, following King attacks, Exposed, difficulty presets, tagger controls or external presentation systems.

**Focused checks:** failing-first data/config tests for exact counts/positions/headings, 120-minion capacity, permanent conditions, every cadence/ring/projectile value, armour-piercing rules, no health/contact damage, encounter enumeration and fingerprint. Existing data/fingerprint assertions remain unchanged except additive catalog counts.

**Acceptance:** all fight behaviour is authored in typed data using shared generic mechanics; every value matches the owned sheet; existing encounters and identities are unchanged; focused tests and `npx tsc -b` pass.

**Execution and verification**

Added `patience-king`, `patience-turret` and `patience-shade` (`app/src/game/data/enemies/`), four projectiles and four appearances (appearance count 27 to 31), the `patience-square` arena (`halfWidthTiles` 15), the `patience` encounter entry (rules version `patience-paladin-v3`, 120 minions, permanent Sick/Silenced/Drought, player spawn (0.5, 8.25)) and its fingerprint entry. The enemy files are in canonical JSON text, as the data tests require. Raw damage is normalized to `raw * 775 / 900` with the sheet's rounding left to the Paladin formula; the red turret's Bleeding `tickDamageHp` equals its direct damage. New test `config/patience-data.test.ts` derives all 116 turret and 4 Shade offsets from the sheet's RAW pixel coordinates and pins every cadence, ring, movement, projectile, identity and enumeration value. Existing catalog tests changed only additively: the appearance count (27 to 31), the tagger appearance list, the monster-file count (18 to 21), the encounter list, and the archetype-cap helpers in `data-contract`, `data.test`, `export-contract` and `bomb-split-characterization`, which now treat the Patience files as their own family under their own cap, as Miasma already was. Existing encounters' fingerprints and data are untouched. `probabilistic-bounds.test.ts` records new derived shard and collision-part bounds for Loom, Miasma and the Queen (62470/3623260, 162444/9421752, 7626/442308): the bound sums every non-primary archetype of the shared catalog, so adding the turret and Shade raised these conservative caps; Patience records 380520/22070160 and the Worm's 66 is unchanged. No existing runtime behaviour or data changed.

The data test was written after the data (the shapes were fixed by the sheet). Its power was checked by mutating the shipped data and seeing it fail: success chance, shot delay, speed list, chase threshold, red ring delay, blue Shade armour-piercing, blue turret damage, red turret range, Bleeding duration, arena size and a Shade position each failed at least one test, and each mutation was reverted. `npx tsc -b`, `npm run lint` and the full unit suite (206 files, 3241 tests plus the one documented expected failure) pass.

Owner decisions of 2026-12-10 (second round), applied here: `patience-shade-red` applies Bleeding 3 s with `tickDamageHp` 20 instead of Cursed; the turret body is a 3e-13 x 3e-13-tile rectangle (see the finding below); the four appearances use one new `patience-chevron` 8 x 7 template (templates 10 to 11, `expectedAppearanceTemplateCount` raised) with palettes sampled from the owner's table image, no image shipped; rules version bumped to `patience-paladin-v3` and the Patience fingerprint refreshed. Projectile collision bodies are unchanged.

Acceptance: all fight behaviour is typed data on shared generic mechanics (no simulation branch); every value matches the sheet; existing identities are unchanged. The phase-level `npm run verify`, benchmark and delegated mutation checks are pending-orchestrator.

### Step 144.2 - Prove Fight Behaviour, Damage And Bounds

Status: complete. Dependencies: 144.1.

**Implementation prompt**

Add `patience-encounter.test.ts` using the real validated shipped configuration and fixed-step simulation:

- Opening census: one King, 116 turrets, four Shades and 120 minions in the 30 x 30 arena.
- Turret decisions at step 26 every 26, success probability and emission 12 steps later, with colour then speed drawn at emission and all headings inward.
- Shade blue/red 16-arm rings at steps 110/290 and combined 180-step alternation, including armour-piercing blue and Cursing red.
- Shade hold/chase/return/stop at 360/660/854/964, strict 11.375 chase threshold, player-only pursuit, exact home return and uninterrupted ring clocks.
- Permanent Sick/Silenced/Drought until death, Sick regeneration suppression and no initial Exposed.
- Authored normalized `damageHp` before defence/rounding, applied HP loss through the existing Paladin formula, complete Bleeding ticks/duration-governed refresh/no-stack/death behaviour and persistent once-per-shard projectiles.
- Turret and Shade range 36 (owner decision 2026-12-10), selected-speed lifetimes and derived runtime bounds under worst-case all-success fire.
- Same seed plus same inputs reproduces the run; existing encounters' RNG streams and behaviour do not change.
- The attempt remains endless until death and reports only elapsed seconds.

Add a Patience-specific runtime-bound soak under the existing `@soak`/CI policy. Do not weaken a failing property/contract test; record and stop for a user decision as required.

**Focused checks:** write assertions from the value sheet before changing data. While iterating run only the new suite and directly affected config/simulation/condition suites, then `npx tsc -b`.

**Acceptance:** the real encounter demonstrates every approved fight-local behaviour, deterministic draw order and runtime bound; no encounter-specific simulation branch exists; all existing encounter suites remain valid.

**Execution and verification**

Added `simulation/patience-encounter.test.ts` (real validated shipped config, fixed-step simulation) and `simulation/patience-runtime-bounds.soak.test.ts` (the `soak` project). Covered: the opening census at time zero (121 enemies, 116 turrets in sheet order with headings, 4 Shades, 120 minions, healthless); the turret decision at step 26 (exactly 116 draws, none before), emission at 26k + 12 with the earliest at step 38, and 40 decision rounds (hundreds of emissions) compared with an independent replay of the sheet's draw order (one draw per turret per decision in spawn order; colour then speed per success) including the exact final seed, inward headings, range-derived lifetimes `77 / speed`, and one pending emission per turret; the Shade rings (64 shards per volley, blue at 110/470/830, red at 290/650/1010, 180-step alternation, 16 arms 22.5 degrees apart, lifetimes 5 s and 4.25 s, exact expiry at steps 410 and 545); Shade hold/chase/return/stop at 360/660/854/964 with the strict 11.375 threshold (11.375 and 11.376 hold, 11.374 chases), pursuit along the home-to-player line only, exact home return and the 10-tile chase distance, and ring origins at the moving Shade's position with no clock reset; uneven frame times (0.7, 2.6, 0.5, 1.3, 3.1 and 0.9 steps) matching the whole-step run through every boundary; permanent conditions (no regeneration while Sick, regeneration without it, no Exposed, `Until death` chips); the four projectiles through the real hit path (losses 2, 7, 12 and 61, the blue Shade ignoring defence), Curse raising a later hit to 9, persistent once-per-shard hits, Bleeding ticks at +59/+119/+179 with expiry, a refresh giving a fourth tick at 239, and a lethal tick with one hit counted; an endless 40-second run with only elapsed seconds in the result; derived bounds (90 per turret, 16 per ring, 32 per Shade, King 0); same-seed reproducibility; and recorded RNG streams for the four existing encounters, identical on the commit before this phase. The soak (all-success fire for 90 simulated seconds: peak 7341 shards, 75 per turret of 90; shipped fire for five minutes: peak 772) passed under `npx vitest run --project soak`. Mutations of the shipped data were caught (see 144.1).

The damage and Bleeding tests run on the shipped projectiles with every emitter switched off (`SILENT`), because the perimeter fire otherwise hits an idle player at random; the fire, ring and movement tests use the unmodified shipped config.

FINDING (resolved by owner decision 2026-12-10): arena containment pulled every body inside the arena, and a 1 x 1 turret centred on the sheet's 15-tile perimeter stuck out by half its body, so the 89 turrets on a |15| coordinate sat 0.5 tiles inward after the first step. Resolution: the `patience-turret` body is now a 3e-13 x 3e-13-tile rectangle, inside the containment roundoff tolerance (a beveled octagon of 1e-12 still shifted; 3e-13 passed). A beveled octagon cannot be used: the browser renderer's `transformBodyVertices` rejects edges at or below 64 epsilon times the largest world coordinate (about 2.1e-13 at 15), and the octagon's diagonal edges (0.283 of its size) fall below that at any size that also survives containment (found by the Patience browser spec; a new unit test guards it). The rectangle's 3e-13 edges and 1.5e-13 half-body fit both limits. So only the shot position, exactly as the sheet says, matters. The former `test.fails` is now the passing test "every one of the 116 turrets keeps its exact sheet offset after stepping" asserting all 116 offsets are unchanged after a step.

Decisions taken: the recorded derived shard and collision-part bounds of Loom, Miasma and Queen were raised in `probabilistic-bounds.test.ts` (62470/3623260, 162444/9421752, 7626/442308). `liveShardBoundForEncounter` conservatively sums the whole shared catalog, so adding the Patience turret and Shade raises every encounter that has minions; the raised values remain valid upper bounds and no existing encounter data or behaviour changed. Scoping the bound per encounter was tried and rejected because it would also drop the old totals (unrelated bees) and rewrite every recorded value.

Acceptance: met per the tests above, the finding resolved; no encounter-specific simulation branch exists. The phase-level `npm run verify`, benchmark, delegated mutation checks and the full non-soak browser suite are pending-orchestrator.

### Step 144.3 - Browser Acceptance And Documentation Handoff

Status: complete. Dependencies: 144.2.

**Implementation prompt**

Add focused browser coverage following existing helpers and source-import rules:

- Select `Shatters: Patience` from Home and verify observable King/turret/Shade counts and the 30 x 30 square arena.
- Verify permanent condition chips render as `Until death`, including Drought, without adding a debug-only production injection path.
- Verify projectiles/entities remain within derived runtime contracts and the result UI remains elapsed-time-only with no phase/goal/exit/score display.
- Use observable-state waits, no fixed sleeps outside soak, CPU-starved-runner timeouts for loop-heavy specs, `--repeat-each=10`, and the required CPU-load check before any push.

Update `docs/mechanics.md` with a concise Patience section from the owned sheet: scope, arena/inventory, probabilistic draw order, Shade rings/movement, permanent conditions, Bleeding, normalized projectiles, persistent hits, range/terrain adaptations and authored placeholders. State that new probabilistic/movement/permanent-condition fields have no new tagger controls. Do not change other encounters' mechanics sections.

**Focused checks:** run only new/changed browser specs while iterating. At phase end run `npm run verify`, benchmark and delegated mutation gates, the Patience soak under its required policy, and delegate the full non-soak browser suite.

**Acceptance:** Patience is playable from Home with the verified endless fight and condition presentation; documentation matches shipped data and discloses all adaptations/placeholders; existing encounters remain unchanged; all V47 gates pass. No commit or push is authorized by this phase.

**Execution and verification**

Added `app/tests/patience.spec.ts` (three specs, values read from the source JSON and the dev-server `encounterConfigOf`): selecting `Shatters: Patience` from Home shows 1 King, 116 turrets, 4 Shades, the rules version, the player spawn and a square arena of the authored half width 15 (30 x 30); the condition list shows Sick, Silenced (inert) and Drought (inert) as `Until death`, no Exposed, still unchanged a second later; and over stepped frames shards stay within the derived bound, enemies within 1 + the minion cap, turret shot speeds are a selected 2/3/5 with lifetime `77 / speed`, Shade shots run at 4 tiles/s, the result (if the player dies) is a death with elapsed seconds, and the HUD shows no score, goal, exit, milestone, phase counter or phase transition. No fixed sleeps, `test.setTimeout` on each spec, observable-state waits only; no production debug injection. The app-wide "Phases" button is chrome every encounter shows, so only a phase counter or transition is refused. `docs/mechanics.md` gained "The Patience Encounter (Plan V47)", including the containment finding and the no-tagger-controls statement; other sections are untouched. Ran only the new specs with `CI=true npm run test:e2e -- --grep "Patience"` (3 passed).

Acceptance: Patience is playable from Home with the endless fight and condition presentation, and documentation matches the data. Pending-orchestrator (not run here): `--repeat-each=10`, the CPU-load run, `npm run verify`, benchmark, delegated mutation gates, the full non-soak browser suite and the browser soak. No commit or push was made.
