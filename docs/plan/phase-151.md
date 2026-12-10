# Phase 151: Celestial Acceptance And Handoff

> Step prompts and execution records for phase 151 of [plan V51](../plan-v51.md), whose general sections stay the authority for how to work; [the implementation plan](../../implementation-plan.md) covers the reusable process. Read only this introduction and the requested step: grep `^### Step 151.` and read that section. When every step here is complete, move this file to `docs/plan-archive/phase-151.md` and replace the plan's step lines with one-sentence outcomes.

### Step 151.1 - Prove The Fight, Determinism And Bounds

Status: pending. Dependencies: 150.1.

**Implementation prompt**

Add `celestial-encounter.test.ts` against the real validated shipped configuration and fixed-step simulation. Cover the value sheet's acceptance list:

- One prism, four gunners, one spawner and 36-minion capacity in the octagon arena.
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

**Execution and verification**

Added `app/src/game/simulation/celestial-encounter.test.ts` (19 tests) against the shipped `celestial` config and the fixed-step simulation: opening inventory and octagon, prism hold through step 90 and orbit from 91, volleys at 193 and every 24 steps with 24 shots, origin sequence, jitter bounds, seeded draw order (six draws per volley, one per wave) and the eleven-volley rotation, gunner ring radius and phases, 13-shot bursts with five bearings and the 37-step pause, portal waves at step 26 and every 192, pattern choice by one seeded draw, portal idle/damaging/fading phases, one 155 HP contact hit and removal at 107 steps, all four projectile speeds, lifetimes and damage, persistent once-per-shard hits, derived bounds (prism 312, gunner 130 live shards, 31 portals, 36 minions), same-seed reproduction, other encounters' opening and seed unchanged, and endless play ending only on death. Added `celestial-runtime-bounds.soak.test.ts` for the `soak` project (five simulated minutes: peak 772 of 832 own shards, 36 of 36 minions, 31 of 31 portals, steady state size); it was run once locally in the simulated soak project and passed. No simulation code changed. Checks: `npx vitest run src/game/simulation/celestial-encounter.test.ts`, `npx tsc -b`, `npx oxlint --deny-warnings` and `lint/test-presence.test.ts` pass. Every test except the `test.fails` one passed on its first run against the existing engine, since the behaviour was built in phases 148-150; no test was seen failing first.

Repair after review (owner decision: take the smaller option): the gunner spawn rounding finding is fixed in data, not in the engine. The four gunner offsets in `celestial-prism.json` are now exact on-ring coordinates, `16 * (cos, sin)` of the sheet phase minus the prism origin `(0, -6.5625)`, instead of the sheet's five-decimal digits (the deviation is under 1e-5 tiles in each coordinate, and `celestial-data.test.ts` asserts both that bound and radius 16 to 1e-12). The former `test.fails` is now a normal passing test. Two engine/test repairs came with it: `advanceOrbitMovement` now keeps an authored phase (instance override or archetype `initialPhaseDegrees`) as the bearing while on the ring, so the phase is honoured wherever the spawn sits (phase-less orbits are unchanged, goldens identical), and the bearing test asserts sheet-derived values (phase minus one step per update, tangent of the step chord at half a step) rather than the engine's deviation. Also fixed: this file said "35-minion capacity"; the sheet and data say 36.

Acceptance: met, including the exact gunner phase. Phase-level `npm run verify`, the benchmark and mutation checks were not run.

### Step 151.2 - Browser Acceptance And Documentation Handoff

Status: pending. Dependencies: 151.1.

**Implementation prompt**

Add focused browser coverage following existing helpers and source-import rules:

- Select `O3: Celestial` from Home and verify observable emitter counts and the octagonal arena.
- Verify hazards appear, deal their one contact hit and disappear, and that projectiles/entities stay within derived runtime contracts.
- Verify the result UI remains elapsed-time-only with no goal, exit or score display, without adding debug-only production controls.
- Use observable-state waits, no fixed sleeps outside soak, CPU-starved-runner timeouts for loop-heavy specs, `--repeat-each=10`, and the required CPU-load check before any push.

Update `docs/mechanics.md` with a concise Celestial section from the owned sheet: arena, inventory, orbit phases and start delay, volley origins and jitter, gunner bearings, portal waves and hazard lifetime, projectile profiles, persistent hits and authored placeholders. State that the new fields are data-only with no tagger controls.

**Focused checks:** run only the new/changed browser specs while iterating. At phase end run `npm run verify`, the benchmark and delegated mutation gates, the Celestial soak under its required policy, and delegate the full non-soak browser suite.

**Acceptance:** Celestial is playable from Home with the verified endless fight; documentation matches shipped data and discloses every adaptation; existing encounters remain unchanged; all V51 gates pass. No commit or push is authorized by this phase.

**Execution and verification**

Added `app/tests/celestial.spec.ts` (four tests, not run): Home selection and opening counts with the octagon arena read from source data, and a stepped fight that checks portals go idle, fading, gone, portal and minion caps, shot speeds and lifetimes, and the elapsed-time-only HUD. The 10-step damaging phase is shorter than one controlled frame, so the browser spec does not sample it; the contact hit is covered in the simulation suite and the browser spec adds no debug control. Added the Celestial section to `docs/mechanics.md`. Left `pending`: the browser spec runs (`--repeat-each=10`, the CPU-load check), `npm run verify`, the benchmark, the delegated mutation gates and the full non-soak browser suite were not run; `npx tsc -b` and `npx oxlint --deny-warnings` pass.

Repair after the owner's play test and the first CI run (2026-12-10, owner request): octagon arenas were drawn as hexagons in every encounter because `arena-staircase.ts` never cut the top and bottom flats; the drawing now matches the collision shape, honeycomb cells stay on the floor, and the Home preview canvas follows its frame. The four placeholder projectile appearances are replaced by the wiki sprites in sheet section 6. By owner decision the placeholder projectile bodies are removed, so each shot hits with exactly its sprite's pixels; this is a gameplay change, and the rules version moves to `celestial-paladin-v2` with its fingerprint. Also in v2, by owner decision, the gunners' two offsets swap signs, which replaces the signs in DC-V51-4: one shot goes inward and the four-shot spread goes outward. The four sprites, and so their hitboxes, use a measured 14.4 pixels per tile through a new optional per-appearance `pixelsPerTile`, because the owner found them too large next to the player at the catalogue's 9. The prism shots take the wiki ranges (27, 21 and 15 tiles), and the portal hazards grow to the measured 2.2-tile circle and are drawn as floor markings that show their strike, through a new presentation-only archetype field `drawAs`, which also hides the spawner. `celestial.spec.ts` now keeps the clock paused after the countdown: the resumed clock ran the fight between page round trips, which failed two of its tests on CI. Tests were added for the runtime-validator lines the mutation gate reported as never run.
