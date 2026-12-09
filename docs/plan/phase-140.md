# Phase 140: Patience Encounter Data And Acceptance

> Step prompts and execution records for phase 140 of [plan V46](../plan-v46.md), whose general sections stay the authority for how to work; [the implementation plan](../../implementation-plan.md) covers the reusable process. Read only this introduction and the requested step: grep `^### Step 140.` and read that section. When every step here is complete, move this file to `docs/plan-archive/phase-140.md` and replace the plan's step lines with one-sentence outcomes.

Every value comes from [the owned Patience value sheet](../patience-encounter.md). Do not consult another source or add encounter-external behaviour.

### Step 140.1 - Author Patience Data And Rules Identity

Status: pending. Dependencies: 137.3, 138.2, 139.2.

**Implementation prompt**

Add the complete encounter using phases 137-139 and existing generic primitives:

- Add `patience-king`, `patience-turret` and `patience-shade`; one archetype per role and no per-position/per-speed clones.
- Add the 30 x 30 square arena, player spawn `(0.5,8.25)`, central King and exact 116-turret/4-Shade offsets/headings from the value sheet.
- Configure 120 opening minions and permanent Sick/Silenced/Drought. King has no attack or health.
- Author probabilistic turret fire with two projectile choices and speeds 2/3/5; use one front single-shot pattern per turret.
- Author two 16-arm Shade rings: blue at step 110 and red at 290, each repeating every 360 steps with `shotsPerBurst: 1` and the immaterial one-volley `shotIntervalSeconds: 0.1`. Add the chase/return/stop movement without attack resets.
- Add the four projectile entries with 775/900-normalized damage, selected/constant speeds, ranges, red Bleeding/Cursed and blue Shade armour-piercing exactly as tabled. All use persistent once-per-shard hits.
- Use simple project-owned appearances and the disclosed authored body placeholders.
- Register id `patience`, display name `Shatters: Patience`, rules version `patience-paladin-v1`, existing session/countdown model and endless elapsed-time results.
- Use `tuningSource: "encounter-sheet"` and projectile source `docs/patience-encounter.md v1`. Add only the Patience fingerprint.

Do not add orbiters, tile collision, destroy-on-hit, a 30-second clear, following King attacks, Exposed, difficulty presets, tagger controls or external presentation systems.

**Focused checks:** failing-first data/config tests for exact counts/positions/headings, 120-minion capacity, permanent conditions, every cadence/ring/projectile value, armour-piercing rules, no health/contact damage, encounter enumeration and fingerprint. Existing data/fingerprint assertions remain unchanged except additive catalog counts.

**Acceptance:** all fight behaviour is authored in typed data using shared generic mechanics; every value matches the owned sheet; existing encounters and identities are unchanged; focused tests and `npx tsc -b` pass.

### Step 140.2 - Prove Fight Behaviour, Damage And Bounds

Status: pending. Dependencies: 140.1.

**Implementation prompt**

Add `patience-encounter.test.ts` using the real validated shipped configuration and fixed-step simulation:

- Opening census: one King, 116 turrets, four Shades and 120 minions in the 30 x 30 arena.
- Turret decisions at step 26 every 26, success probability and emission 12 steps later, with colour then speed drawn at emission and all headings inward.
- Shade blue/red 16-arm rings at steps 110/290 and combined 180-step alternation, including armour-piercing blue and Cursing red.
- Shade hold/chase/return/stop at 360/660/854/964, strict 11.375 chase threshold, player-only pursuit, exact home return and uninterrupted ring clocks.
- Permanent Sick/Silenced/Drought until death, Sick regeneration suppression and no initial Exposed.
- Authored normalized `damageHp` before defence/rounding, applied HP loss through the existing Paladin formula, complete Bleeding ticks/duration-governed refresh/no-stack/death behaviour and persistent once-per-shard projectiles.
- Turret range 77, selected-speed lifetimes, Shade ranges 17/20 and derived runtime bounds under worst-case all-success fire.
- Same seed plus same inputs reproduces the run; existing encounters' RNG streams and behaviour do not change.
- The attempt remains endless until death and reports only elapsed seconds.

Add a Patience-specific runtime-bound soak under the existing `@soak`/CI policy. Do not weaken a failing property/contract test; record and stop for a user decision as required.

**Focused checks:** write assertions from the value sheet before changing data. While iterating run only the new suite and directly affected config/simulation/condition suites, then `npx tsc -b`.

**Acceptance:** the real encounter demonstrates every approved fight-local behaviour, deterministic draw order and runtime bound; no encounter-specific simulation branch exists; all existing encounter suites remain valid.

### Step 140.3 - Browser Acceptance And Documentation Handoff

Status: pending. Dependencies: 140.2.

**Implementation prompt**

Add focused browser coverage following existing helpers and source-import rules:

- Select `Shatters: Patience` from Home and verify observable King/turret/Shade counts and the 30 x 30 square arena.
- Verify permanent condition chips render as `Until death`, including Drought, without adding a debug-only production injection path.
- Verify projectiles/entities remain within derived runtime contracts and the result UI remains elapsed-time-only with no phase/goal/exit/score display.
- Use observable-state waits, no fixed sleeps outside soak, CPU-starved-runner timeouts for loop-heavy specs, `--repeat-each=10`, and the required CPU-load check before any push.

Update `docs/mechanics.md` with a concise Patience section from the owned sheet: scope, arena/inventory, probabilistic draw order, Shade rings/movement, permanent conditions, Bleeding, normalized projectiles, persistent hits, range/terrain adaptations and authored placeholders. State that new probabilistic/movement/permanent-condition fields have no new tagger controls. Do not change other encounters' mechanics sections.

**Focused checks:** run only new/changed browser specs while iterating. At phase end run `npm run verify`, benchmark and delegated mutation gates, the Patience soak under its required policy, and delegate the full non-soak browser suite.

**Acceptance:** Patience is playable from Home with the verified endless fight and condition presentation; documentation matches shipped data and discloses all adaptations/placeholders; existing encounters remain unchanged; all V46 gates pass. No commit or push is authorized by this phase.
