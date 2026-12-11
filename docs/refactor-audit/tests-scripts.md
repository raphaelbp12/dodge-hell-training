# Tests and scripts audit

## TST-1: `idle` input constant redefined in 37 test files
- Principle: DRY
- Tags: none
- Sites: `app/src/game/simulation/{honey,timed-hazards,square-orbit,front-aim,spawn-waves,drill,damage-events,simulation,conditions,composite,chase-return,cadence-variable,probabilistic-attack,cadence-step-ramp,phases,bomb-split-characterization,permanent-conditions,patience-encounter,celestial-encounter,owner-derived,owner-aim,bleeding,orbit-start,one-of,movement,miasma-encounter,marked-attack,loom-encounter,weapon-damage,volley-origins}.test.ts`, `app/src/game/session/session.test.ts`, `app/src/game/replay/replay.test.ts`, `app/src/game/phaser/ground-hazard.test.ts`, `app/src/research/{draftPreview,study-game-parity,study-game-shot-parity}.test.ts` (one top-level `const idle`/`IDLE` each; `git grep -n -E "^(const|function) (idle|IDLE|NO_INPUT)\b" -- app/src`). Production copies also exist at `app/src/game/phaser/phase-preview.ts:16` and `app/src/game/replay/replay.ts`.
- Evidence:
  - `app/src/game/simulation/loom-encounter.test.ts:6`: `const idle = { north: false, south: false, east: false, west: false };`
  - `app/src/game/simulation/bleeding.test.ts:16`: `const idle = { north: false, south: false, east: false, west: false } as const;`
- Fix: add `export const IDLE_INPUT = { north: false, south: false, east: false, west: false } as const;` to the existing `app/src/game/simulation/test-support.ts` (or reuse the one in `replay.ts` if it is exported and typed as the input type). Each test does `import { IDLE_INPUT as idle } from "./test-support"`. Keep `as const` out if a site mutates it (none seen).
- Size: M
- Confidence: high

## TST-2: `stepSeconds` / `step` / `STEP` constant redefined in about 30 test files
- Principle: DRY
- Tags: none
- Sites: `app/src/game/simulation/{bleeding,composite,drill,front-aim,honey,marked-attack,movement,permanent-conditions,phases,crystal-worm-respawn,crystal-worm-solo,celestial-encounter,miasma-encounter,patience-encounter,orbit-start,owner-derived,cadence-step-ramp,cadence-variable,chase-return,one-of,probabilistic-attack,square-orbit}.test.ts`, `app/src/game/session/session.test.ts:18`
- Evidence:
  - `bleeding.test.ts:17`: `const stepSeconds = ENCOUNTER_CONFIG.simulation.fixedStepSeconds;`
  - `chase-return.test.ts:17`: `const step = SWARM_CONFIG.simulation.fixedStepSeconds;`
  - `celestial-encounter.test.ts:24`: `const STEP = CONFIG.simulation.fixedStepSeconds;`
- Fix: only worthwhile where the config is one of the shared test configs; export `STEP_SECONDS` from `test-support.ts` computed from the same config the tests already import, and replace per-file lines. Sites that read a custom config (celestial, miasma, patience, crystal-worm) keep theirs. Do together with TST-1 and TST-3.
- Size: M
- Confidence: medium (the config differs per file; verify the step value is equal before swapping)

## TST-3: `start` + `tick`/`run` simulation drivers repeated across encounter and movement tests
- Principle: DRY
- Tags: none
- Sites: `app/src/game/simulation/celestial-encounter.test.ts:49-56`, `miasma-encounter.test.ts:21-28`, `patience-encounter.test.ts:45-52`; `chase-return.test.ts:54-59`, `orbit-start.test.ts:79-81`, `owner-derived.test.ts:87-89`, `square-orbit.test.ts:39-41`, `probabilistic-attack.test.ts:65`, `loom-encounter.test.ts:27`
- Evidence:
  - `celestial-encounter.test.ts:49-56`:
    ```
    function start(seed = 1, godMode = true, config = CONFIG): Sim {
      const state = createSimulation(config, seed);
      state.debugSettings = { ...state.debugSettings, godMode };
      return state;
    }
    const tick = (state: Sim, count = 1) => {
      for (let i = 0; i < count; i++) advanceSimulation(state, STEP, idle);
    };
    ```
  - `miasma-encounter.test.ts:21-28` is the same body with `CONFIG` fixed.
  - `owner-derived.test.ts:87-89`: `const run = (state, ticks) => { for (let i = 0; i < ticks; i++) advanceSimulation(state, STEP, idle); };` (same as `orbit-start.test.ts:79-81` and `square-orbit.test.ts:39-41`).
- Fix: in `simulation/test-support.ts` add `startGodMode(config, seed = 1, godMode = true): SimulationState` and `advanceIdle(state, stepSeconds, count = 1): void` (loop of `advanceSimulation(state, stepSeconds, IDLE_INPUT)`). The three encounter tests and the four `run` sites import them. `chase-return` also copies `positionTiles` per step; leave that one local.
- Size: M
- Confidence: high

## TST-4: `configWith(...)` config-builder repeated in 12 simulation tests
- Principle: DRY
- Tags: none
- Sites: `app/src/game/simulation/{cadence-step-ramp:44,cadence-variable:23,chase-return:32,marked-attack:43,one-of:36,orbit-start:44,owner-aim:26,owner-derived:42,probabilistic-attack:27,spawn-waves:24,timed-hazards:21,volley-origins:37}.test.ts`, `app/src/game/config/front-aim.test.ts:70`
- Evidence: each takes one varying argument and returns an `EncounterConfig` cloned from a base (`SWARM_CONFIG`) with one phase/attack replaced, for example `one-of.test.ts:36 function configWith(pattern: AttackPattern): EncounterConfig` and `cadence-variable.test.ts:23 function configWith(cadence: Cadence): EncounterConfig`.
- Fix: the bodies differ in what they override, so a single helper does not fit. Extract only the shared skeleton: `withPrimaryPhase(base: EncounterConfig, patch: (phase: PhaseSpec) => PhaseSpec): EncounterConfig` in `test-support.ts`; each `configWith` becomes a one-line call. Read all 12 bodies before extracting; if the skeleton is not common, drop this finding.
- Size: L
- Confidence: medium (bodies not all compared line by line)

## TST-5: `renderPanel` wrappers in 8 React panel tests
- Principle: DRY
- Tags: none
- Sites: `app/src/research/{PreviewPanel:34,ReconcilePanel:35,ScalePanel:7,StructurePanel:35,TimingPanel:16,TrackPanel:62}.test.tsx`, `app/src/ui/{DebugPanel:15,ResultsPanel:32}.test.tsx`
- Evidence: each is `function renderPanel(props: Partial<Parameters<typeof X>[0]> = {}) { return render(<X {...defaults} {...props} />); }`, e.g. `PreviewPanel.test.tsx:34` and `ScalePanel.test.tsx:7` share that exact signature shape.
- Fix: a generic `renderWith<P>(Component: ComponentType<P>, defaults: P)` returning `(props?: Partial<P>) => RenderResult` in a new `app/src/testing/render.tsx`; each file keeps its own defaults. Gain is small per file (3 to 5 lines); only do it if TST-1 to TST-3 are done.
- Size: S
- Confidence: medium

## TST-6: "start encounter from Home" steps copied in four browser specs
- Principle: DRY
- Tags: none
- Sites: `app/tests/celestial.spec.ts:21-27`, `app/tests/miasma.spec.ts:20-25`, `app/tests/patience.spec.ts:28-33`, `app/tests/overlay-visibility.spec.ts:60,78` (and `killer-bee-queen.spec.ts:177`, `soak.spec.ts:223`, `home.spec.ts:251` with the literal name)
- Evidence:
  - `miasma.spec.ts:20-25`: `await page.goto(seededUrl()); await page.getByRole("radio", { name: miasma.displayName }).check(); await page.getByRole("button", { name: "Start", exact: true }).click(); await finishCountdown(page);`
  - `patience.spec.ts:28-33`: identical with `patience.displayName`. `celestial.spec.ts:21-27` differs only by `finishCountdown(page, false)`.
- Fix: add `export async function startFromHome(page: Page, displayName: string, resumeClock = true)` to `app/tests/helpers.ts` (goto `seededUrl()`, check radio, click Start, `finishCountdown(page, resumeClock)`). The three `start*FromHome` functions become one-line wrappers or are deleted. Also replaces the `import("@playwright/test").Page` inline type with the shared import. No sleeps involved.
- Size: S
- Confidence: high

## TST-7: Opening-enemy wait repeated in the encounter browser specs
- Principle: DRY
- Tags: none
- Sites: `app/tests/celestial.spec.ts:36-38`, `app/tests/miasma.spec.ts:33`, `app/tests/patience.spec.ts:40-42`
- Evidence:
  - `patience.spec.ts:42`: `const opening = await stepUntil(page, () => inspect(page), (view) => view.enemies.length >= TOTAL, 20);` then `const count = (archetype: string) => opening.enemies.filter((enemy) => enemy.archetypeId === archetype).length;`
  - `celestial.spec.ts:38-39` repeats both lines with `OPENING`.
- Fix: in `helpers.ts` add `openingView(page, expectedEnemies)` (the `stepUntil` call with the 20-frame floor) and `countOf(view, archetype)`; also `ONE_STEP_MILLISECONDS = 1000 / 60` (`celestial.spec.ts:124`, `overlay-visibility.spec.ts:163`) as an exported constant. Keep the per-spec timing comment beside the call.
- Size: S
- Confidence: medium

## TST-8: Unreferenced one-off refactoring scripts in `app/scripts/split/`
- Principle: YAGNI
- Tags: none
- Sites: `app/scripts/split/compare-lines.mjs`, `mutant-multiset.mjs`, `retarget-imports.mjs`, `split-module.mjs`, `split-lib.mjs`, `test-map.mjs`, `compare-test-reports.mjs`, `checks.test.mjs`, `split-module.test.mjs`
- Evidence: `git grep` over package.json, `.github/workflows/`, `docs/quality-gates.md`, `AGENTS.md` and `.claude/` finds no reference; the only mentions outside `app/scripts/split` are in `docs/plan/phase-126.md` to `phase-129.md` (the module-split phases).
- Fix: if no further module splits are planned, delete `app/scripts/split/` (and `manifests/`) in one commit; the history keeps them. Keeping them is a user decision since the split phases may recur.
- Size: L
- Confidence: medium

## TST-9: Entry-point guard and argument slicing repeated in about 9 scripts
- Principle: DRY
- Tags: none
- Sites: `app/scripts/{bench-gate:184,dev-worktree:118,mutation-diff:208,mutation-summary:153}.mjs`, `app/scripts/split/{compare-lines:54,compare-test-reports:30,mutant-multiset:44,retarget-imports:25,split-module:10,test-map:84}.mjs`
- Evidence: all contain `if (process.argv[1] === fileURLToPath(import.meta.url)) { ... process.argv.slice(2) ... }`, e.g. `mutation-diff.mjs:208` and `split/test-map.mjs:84`.
- Fix: optional `app/scripts/is-main.mjs` exporting `isMain(metaUrl)`; each script calls `isMain(import.meta.url)`. One line saved per script, so do it only if TST-8 is declined and the files are touched anyway; otherwise skip.
- Size: S
- Confidence: medium
