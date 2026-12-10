# Phase 150: Celestial Acceptance And Handoff

> Step prompts and execution records for phase 150 of [plan V50](../plan-v50.md), whose general sections stay the authority for how to work; [the implementation plan](../../implementation-plan.md) covers the reusable process. Read only this introduction and the requested step: grep `^### Step 150.` and read that section. When every step here is complete, move this file to `docs/plan-archive/phase-150.md` and replace the plan's step lines with one-sentence outcomes.

### Step 150.1 - Prove The Fight, Determinism And Bounds

Status: pending. Dependencies: 149.2.

**Implementation prompt**

Add `celestial-encounter.test.ts` against the real validated shipped configuration and fixed-step simulation. Cover the value sheet's acceptance list:

- One prism, four gunners, one spawner and 35-minion capacity in the octagon arena.
- Prism stationary through step 90 and orbiting from step 91 at the authored rate and phase.
- Prism volleys at step 193 then every 24 steps, 24 projectiles per volley, the origin sequence and its wrap, jitter bounds, and the eleven-volley rotation cycle.
- Gunner phases, five correct bearings per volley, 13 volleys at 0.2 s and the 0.6167 s gap.
- Portal waves at step 26 then every 3.2 s, seeded pattern choice, and each hazard's harmless/damaging/fading lifetimes with its 155 HP contact hit at most once.
- All four projectile speeds, ranges and authored damage values, persistent once-per-shard hits, and derived runtime bounds with every wave and burst at its worst case.
- Same seed plus same inputs reproduces the run; existing encounters' RNG streams and behaviour are unchanged.
- The attempt remains endless until death and reports only elapsed seconds.

Add a Celestial runtime-bound soak under the existing `@soak`/CI policy. Do not weaken a failing property or contract test; record and stop for a user decision as required.

**Focused checks:** write assertions from the value sheet before changing data. While iterating run only the new suite and directly affected config/simulation suites, then `npx tsc -b`.

**Acceptance:** the real encounter demonstrates every approved fight-local behaviour, deterministic draw order and runtime bound; no encounter-specific simulation branch exists; all existing encounter suites remain valid.

### Step 150.2 - Browser Acceptance And Documentation Handoff

Status: pending. Dependencies: 150.1.

**Implementation prompt**

Add focused browser coverage following existing helpers and source-import rules:

- Select `O3: Celestial` from Home and verify observable emitter counts and the octagonal arena.
- Verify hazards appear, deal their one contact hit and disappear, and that projectiles/entities stay within derived runtime contracts.
- Verify the result UI remains elapsed-time-only with no goal, exit or score display, without adding debug-only production controls.
- Use observable-state waits, no fixed sleeps outside soak, CPU-starved-runner timeouts for loop-heavy specs, `--repeat-each=10`, and the required CPU-load check before any push.

Update `docs/mechanics.md` with a concise Celestial section from the owned sheet: arena, inventory, orbit phases and start delay, volley origins and jitter, gunner bearings, portal waves and hazard lifetime, projectile profiles, persistent hits and authored placeholders. State that the new fields are data-only with no tagger controls.

**Focused checks:** run only the new/changed browser specs while iterating. At phase end run `npm run verify`, the benchmark and delegated mutation gates, the Celestial soak under its required policy, and delegate the full non-soak browser suite.

**Acceptance:** Celestial is playable from Home with the verified endless fight; documentation matches shipped data and discloses every adaptation; existing encounters remain unchanged; all V50 gates pass. No commit or push is authorized by this phase.
