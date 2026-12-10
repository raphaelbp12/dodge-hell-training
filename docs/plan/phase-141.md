# Phase 141: Probabilistic Attacks And Projectile Choices

> Step prompts and execution records for phase 141 of [plan V47](../plan-v47.md), whose general sections stay the authority for how to work; [the implementation plan](../../implementation-plan.md) covers the reusable process. Read only this introduction and the requested step: grep `^### Step 141.` and read that section. When every step here is complete, move this file to `docs/plan-archive/phase-141.md` and replace the plan's step lines with one-sentence outcomes.

Use [the owned Patience value sheet](../patience-encounter.md) for concrete examples. Build generic capabilities only; do not author Patience in this phase.

### Step 141.1 - Validate Probabilistic Cadence And Independent Choices

Status: complete. Dependencies: none.

**Implementation prompt**

Extend authored/runtime attack configuration for DC-V47-11 and DC-V47-16:

- Add the probabilistic cadence shape from plan V47 with initial delay, attempt interval, success chance and shot delay.
- Add optional attack-level `projectileChoices` and `speedChoicesTilesPerSecond`, preserving the existing single-projectile and projectile-owned-speed forms. Author exactly one of singular `projectile` or plural `projectileChoices`, never both or neither.
- When speed choices are present, the selected speed overrides each chosen projectile's required catalog `speedTilesPerSecond` for that attack; without choices, catalog speed applies. The Patience turret projectiles later author base speed 2 as fallback data, while their attack always selects 2/3/5.
- Add generic `encounter-sheet` to tuning-source validation.
- Require one pending emission to fit before the next attempt: shot delay must be strictly less than attempt interval.
- Validate probability `(0,1)`, positive finite intervals/speeds, nonempty unique projectile choices, known projectile ids and unambiguous combinations. A speed choice list requires compatible non-bomb linear projectiles; do not silently apply it to bombs or boomerangs.
- Extend pattern/attack validation tests without changing any existing fixture's meaning.

No shipped encounter data changes in this step.

**Focused checks:** failing-first validation tests for the exact 26/60 attempt interval, 1/12 chance, 12/60 delay, two colours and speeds 2/3/5. Cover invalid probabilities, both/neither singular/plural projectile forms, empty/duplicate/unknown choices, overlapping pending shots, invalid speeds, catalog-speed fallback versus selected-speed override and incompatible motion types. Run focused tests and `npx tsc -b` after the test changes.

**Acceptance:** all new shapes are typed and validated; existing attacks validate unchanged; no simulation behaviour or shipped data changed.

**Execution and verification**

Changed: `config/validate/attack.ts` (probabilistic cadence, `projectileChoices`, `speedChoicesTilesPerSecond`; `encounter-sheet` was already a valid tuning source), `config/encounter/types.ts`, `authored.ts`, `validate-attack.ts` (runtime shapes and validation), plus type-only narrowing in `build.ts` and `simulation/cadence-step-ramp.test.ts`. Research code touched for type compatibility only, no behaviour change and no file split: `research/studyExport.ts` (one line: the "is the projectile a known variant" check reads `attack.projectile ?? attack.projectileChoices[0]`, since `projectile` is now optional on the union) and `research/studyMigrate.ts` (three lines, file stays at 623 lines: an `"cooldownChoicesSeconds" in attack.cadence` narrowing, because the probabilistic cadence has no such field, and two `as CadencedAuthoredAttack` casts in `cadencedAttack`, because the widened `AuthoredAttack` union no longer assigns to it). Choice made: at runtime `projectileId` stays required and equals the first choice, so existing consumers keep compiling. The linear-bullet rule for speed choices is checked at runtime validation, where projectile motion is known. New tests: `config/probabilistic-attack.test.ts` (28 tests; the 6 runtime ones were seen failing first, the 22 authored ones were confirmed failing against the unmodified validator). Checks: that file, `config/validate`, `config/encounter`, `src/game/config` and `src/research/study*` suites pass; `npx tsc -b` clean.

- All new shapes typed and validated: met by the tests above.
- Existing attacks validate unchanged: met, the existing config and research suites pass without fixture changes.
- No simulation behaviour or shipped data changed: met, no data file touched.

### Step 141.2 - Implement Delayed Probabilistic Emission And Draw Order

Status: complete. Dependencies: 141.1.

**Implementation prompt**

Implement the per-enemy/per-attack probabilistic clock in `simulation/attacks.ts` and `models.ts`:

- First decision at initial delay; advance subsequent decision times by the exact attempt interval, never from a late current tick.
- Each decision consumes one seeded draw with the authored success chance.
- Success stores one pending emission due exactly shot-delay later. No colour or speed draw occurs at decision time.
- At emission, draw projectile choice first and speed choice second, then emit using the existing pattern bearings and projectile creation path.
- Extend shard creation with the selected speed while keeping range-derived lifetime, body, damage, conditions and once-per-shard hit behaviour intact.
- Keep existing deterministic cadences, marked attacks and all current RNG sequences unchanged.
- Keep pending state bounded to one slot and do not allocate a queue.

Use synthetic focused configurations before authoring Patience. Verify the earliest possible emission at step 38 and that a failed decision produces no pending state or further draws.

**Focused checks:** failing-first tests for decision 26, success scheduling, emission 38, repeated no-drift decisions, no colour/speed draws before emission, colour-then-speed order at emission, selected-speed lifetime, one pending slot and exact seeded sequences. Run existing attack/projectile suites to prove unchanged behaviour.

**Acceptance:** probabilistic attacks reproduce the generic decision/delay/emission contract with bounded state and exact seeded draws; all current attacks and projectiles behave unchanged; focused tests and typecheck pass.

**Execution and verification**

Changed: `models.ts` (`pendingEmissionSeconds` and `decisionsMade` on the attack clock), `simulation/attacks.ts` (`fireProbabilistic`, `emitSelected`, shared `isDue`), `simulation/projectiles.ts` (`createShard` and `resolveShardLifetime` take an optional selected speed). Decision n is due at epoch + initial delay + n * interval, so it never drifts. New tests: `simulation/probabilistic-attack.test.ts` (9, all seen failing first). Checks: that file plus the attack, cadence, projectile, marked, pattern, phase, simulation and bomb suites pass; `npx tsc -b` clean.

- Decision 26, emission 38, no drift, no draws at decision time beyond the one, colour then speed at emission, selected-speed lifetime, one pending slot, exact seeded sequence: met by the named tests.
- Existing attacks and projectiles unchanged: met, their suites pass unmodified.
- Not run: benchmark gate against `main` (required for `attacks.ts`), full gate, mutation.

### Step 141.3 - Derive Bounds For Probabilistic Variants

Status: complete. Dependencies: 141.2.

**Implementation prompt**

Extend `config/encounter/bounds.ts` for the new cadence and variant forms:

- Assume every probabilistic attempt succeeds.
- Use the longest lifetime across every projectile choice and every selectable speed.
- Include emitted shots within that lifetime and the bounded pending emission; do not derive a bound from mean probability.
- Preserve existing fixed/list/marked bounds and current conservative primary/minion aggregation.
- Add focused tests proving the longest lifetime comes from speed 2 when turret range is 36 (77 before the 2026-12-10 owner decision) and that every existing encounter's derived bound is unchanged when the new fields are absent.

Do not add a global runtime cap that silently deletes live projectiles. The bound is a testable derived contract, not encounter-specific cleanup logic.

**Focused checks:** failing-first numeric tests for all-success probabilistic fire, longest variant/speed lifetime, pending-shot accounting and existing-bound regressions. Run focused bounds/attack tests and `npx tsc -b`.

**Acceptance:** the new attack forms have conservative finite live-shard/collision-part bounds without silently deleting shots; existing bounds are unchanged. Phase-level `npm run verify`, benchmark and delegated mutation checks are required by plan V47 before completion.

**Execution and verification**

Changed: `config/encounter/bounds.ts` (`longestLifetimeSeconds`; a probabilistic attack bounds to `shotsPerVolley * (ceil(longest lifetime / attempt interval) + 1)`, the `+1` being the pending emission). New tests: `config/probabilistic-bounds.test.ts` (7 new tests seen failing first, plus 4 regression tests pinning each shipped encounter's shard and collision-part bound, which passed before and after). With range 77 and speeds 2/3/5 the bound is 90 per shot of a volley. Checks: that file and the config, encounter and bounds suites pass; `npx tsc -b` clean.

- Finite, conservative bounds without deleting shots: met, no runtime cap added.
- Existing bounds unchanged: met, pinned for all four encounters.
- Not run, still required before the phase counts as complete: `npm run verify`, the benchmark against `main`, and delegated `npm run test:mutation:diff`.
