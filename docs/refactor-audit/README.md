# Refactor audit: DRY, YAGNI and SOLID findings

Audit date: 2026-12-10. Base: `main` at `6056270`. Eight read-only agents audited one area each and wrote the evidence (sites, quoted code, proposed fix) into the per-area files in this folder. This file is the single list: every finding, its decision and the work package that owns it.

Status values: `FIX` (behaviour-preserving, assigned to a work package), `DECISION` (needs the owner's decision, not fixed), `DEFERRED` (already in `docs/deferred-work.md`, not fixed), `SKIP` (not worth the change, reason given).

Not audited: CSS duplication, JSON data, and most of the tooling scripts (only process spawning and argument parsing were checked). No copy-paste detector was run; duplication was found by reading.

## Shared modules created before the fixes

- `app/src/game/math.ts`: `clampUnit`, `wrapDegrees` (XCT-3, XCT-4).
- `app/src/research/formatUnits.ts`: `formatSeconds`, `formatTiles` (XCT-2, RUI-2).

## Simulation (`simulation.md`), work package SIM

Every fix here is on the hot path: floating-point operation order must stay identical, and the change needs the benchmark gate.

| ID | Principle | Title | Size | Status |
| --- | --- | --- | --- | --- |
| SIM-1 | DRY | Float time tolerance `x * EPSILON * 16` written 9+ times, `isDue` private | M | FIX |
| SIM-2 | DRY | `pointOnRing` ignored by 5 inline centre + cos/sin sites | S | FIX |
| SIM-3 | DRY | Inline `Math.hypot(a.x - b.x, a.y - b.y)` at 5 sites | S | FIX |
| SIM-4 | DRY | Hand-built vector difference literals in 8 places | S | FIX |
| SIM-5 | DRY | `degreesToRadians` ignored by 6 inline `* Math.PI / 180` sites | S | FIX |
| SIM-6 | YAGNI | `constrainToArena` is an argument-swapping wrapper of `constrainBodyToArena` | S | FIX |
| SIM-7 | DRY | Seeded `Math.floor(nextUnitRandom * length)` pick written 5 times | S | FIX |
| SIM-8 | DRY | Live-minion count filter duplicated in `phases.ts` and `spawning.ts` | S | FIX |
| SIM-9 | DRY | Cooldown-shorten formula and burst index computed inline in `attacks.ts` | S | FIX |
| SIM-10 | SOLID-S | `advanceSimulation` and `createSimulation` mix honey, arrival check and drill option logic | M | FIX |
| SIM-11 | DRY | Swept SAT loop and edge-normal builder duplicated in `geometry.ts` | M | DECISION |
| SIM-12 | YAGNI | 8 exports with no importer | S | FIX (drop `export` only) |

## Config and validators (`config.md`), work package CFG

Validation error messages must stay character-for-character identical.

| ID | Principle | Title | Size | Status |
| --- | --- | --- | --- | --- |
| CFG-1 | DRY | Optional-field spread written about 20 times; add `optionalField` to `primitives.ts` | M | FIX |
| CFG-2 | DRY | `cooldownRamp` and `cooldownStepRamp` validated by copied blocks | S | FIX |
| CFG-3 | DRY | "Non-empty array, then map with indexed path" repeated about 12 times | M | FIX |
| CFG-4 | DRY | Runtime pattern validator repeats aim/arc/cone checks for spread and scatter | S | FIX |
| CFG-5 | DRY | `validateAim` front-offset logic duplicated in the ring branch | S | FIX |
| CFG-6 | DRY | "Field must not be authored" loops written in 4+ shapes | S | FIX |
| CFG-7 | DRY | `ringRadiusFraction` rule duplicated in `monster.ts` and `encounter-data.ts` | S | FIX |
| CFG-8 | DRY | Phase and sub-phase validators repeat telegraph/invulnerable/attacks/spawns blocks | M | FIX |
| CFG-9 | DRY | "Positive safe integer" check reimplemented inline 3+ times | S | FIX |
| CFG-10 | DRY | Body-fits-arena check written three times in `encounter/validate.ts` | S | FIX |
| CFG-11 | YAGNI | Single-value enum validators lack a shared `oneOf` helper | S | FIX |
| CFG-12 | DRY | `validateSpreadArc`, `validateScatterCone`, `validateScatterForm` repeat the shots read | S | FIX |

## Phaser, session and replay (`phaser.md`), work package PHA

| ID | Principle | Title | Size | Status |
| --- | --- | --- | --- | --- |
| PHA-1 | DRY | Tile-to-pixel conversion and Phaser point lists written inline 12+ times | M | FIX |
| PHA-2 | DRY | Octagon ground computes one row rectangle twice; three shape painters share a skeleton | M | FIX |
| PHA-3 | DRY | Shard and bomb body colour ternary duplicated | S | FIX |
| PHA-4 | DRY | Movement key table written three times, plus four copies of the held-and-not-suppressed gate | S | DEFERRED |
| PHA-5 | DRY | Body bottom/top and X range from vertices recomputed inline | S | FIX |
| PHA-6 | DRY | `SessionController.advance` repeats callback dispatch and the "simulation finished" test | S | FIX |
| PHA-7 | DRY | Three Text objects built with the same font recipe | S | FIX |
| PHA-8 | DRY | Upright anchor placement and the draw/centre/publish triple repeated | S | DEFERRED |
| PHA-9 | DRY | `uprightPlacement` hand-writes the rotation `uprightRotation` already names | S | FIX |
| PHA-10 | YAGNI | Single-use exports and a thin forwarding wrapper | S | SKIP (the audit itself rates it low value; the wrapper removes a repeated argument) |
| PHA-11 | SOLID-S | `shardImagePools` bookkeeping inlined in the renderer | M | DECISION |

## Research logic (`research-logic.md`), work package RLG

| ID | Principle | Title | Size | Status |
| --- | --- | --- | --- | --- |
| RLG-1 | DRY | Validators (`reject`, `record`, `nonEmptyString`, ...) copied in `study.ts`, `tagging.ts`, `taggerSessions.ts` | M | FIX |
| RLG-2 | YAGNI | About 400 lines of schema-5 tag editing in `taggingOptions.ts` used only by its own test | L | DECISION |
| RLG-3 | YAGNI | Test-only exports (`projectileVariantOf`, `FRONT_EXPORT_NOTE`, `blocksOfMonster`, ...) | M | DECISION |
| RLG-4 | DRY | Result type and `fail` helper copied 4 times | S | FIX |
| RLG-5 | DRY | Sort by `timeSeconds` written 11 times though `byTime` exists | S | FIX |
| RLG-6 | DRY | Segment-id parsing and `ownersOf`/`RawSegment` types duplicated in `parity.ts` and `studyExport.ts` | S | FIX |
| RLG-7 | DRY | Phase plus sub-phase attacks/spawns flattening inline in 5 places | S | FIX |
| RLG-8 | DRY | Per-phase/sub-phase track lists built twice in `studyMigrate.ts` | S | FIX |
| RLG-9 | DRY | Replace-at-index immutable update repeated in `studyEdits.ts` | S | FIX |
| RLG-10 | DRY | `segmentsOfMonster` and `segmentsOfRawFile` are near-duplicate builders | S | FIX |

## Research components (`research-ui.md`), work packages RUI-A (panels) and RUI-B (`TaggerRoute.tsx`)

Rendered markup, roles, labels and text must stay identical.

| ID | Principle | Title | Size | Status |
| --- | --- | --- | --- | --- |
| RUI-1 | DRY | Segment dropdown duplicated (`TrackPanel.SegmentSelect` and inline in `StructurePanel`) | S | FIX (RUI-A) |
| RUI-2 | DRY | `seconds` formatter redefined in 4 files, `toFixed(3) s` inlined 8+ times (same as XCT-2) | S | FIX (RUI-A, RUI-B) |
| RUI-3 | DRY | `AttackEditor` number fields and `trim() !== "" && apply` repeated 8 times | M | FIX (RUI-A) |
| RUI-4 | DRY | `AttackEditor` labelled select with `HelpMark` written 5 times | M | FIX (RUI-A) |
| RUI-5 | DRY | `addAttackTrack` and `createFromScratch` have the same body | S | FIX (RUI-B) |
| RUI-6 | DRY | Seek-if-video lambda written 4 times and the "no study" note 3 times | S | FIX (RUI-B) |
| RUI-7 | YAGNI | `AttackEditor` `onDelete`/`confirmingDelete`/`onCancelDelete` passed only by tests | S | DECISION |
| RUI-8 | DRY | Study-load monster check and error-message coercion repeated | S | FIX (RUI-B) |
| RUI-9 | DRY | Autosave write and current-video-source derivation repeated | S | FIX (RUI-B) |
| RUI-10 | SOLID-S | Pure logic in the `TaggerRoute` body belongs in `taggingRoute.ts`/`scale.ts` | M | FIX (RUI-B) |
| RUI-11 | DRY | Transport jump buttons written 4 times; size-toggle list copied from `PreviewPanel` | M | DECISION |
| RUI-12 | SOLID-S | Setup step, sessions table and confirm bar extractable from `TaggerRoute`; `ParityPanel` list ternaries written 4 times | L | FIX (RUI-B; `ParityPanel` part RUI-A) |

## UI, App and storage (`ui.md`), work package UI

| ID | Principle | Title | Size | Status |
| --- | --- | --- | --- | --- |
| UI-1 | DRY | Phase ladder list built in `App.tsx` and `EncounterScreen.tsx` | S | FIX |
| UI-2 | DRY | Boss-health percent `Math.ceil(fraction * 100)` repeated in `SessionRail` and `ResultsPanel` | S | FIX |
| UI-3 | DRY | Seconds formatting `x.toFixed(n) s` inlined in 4 components | S | FIX |
| UI-4 | DRY | Storage adapters repeat the load/parse/degrade/save protocol | M | DEFERRED |
| UI-5 | SOLID-S | `createRuntimeId` pure helper sits inside `EncounterScreen.tsx` | S | FIX |
| UI-6 | SOLID-S | HP percent clamp and zoom formatter inline in `SessionRail` | S | FIX |

## Tests and scripts (`tests-scripts.md`), work package TST (runs after the production fixes)

| ID | Principle | Title | Size | Status |
| --- | --- | --- | --- | --- |
| TST-1 | DRY | `idle` input constant redefined in 37 test files | M | FIX |
| TST-2 | DRY | Step-duration constant redefined in about 30 simulation tests | M | FIX |
| TST-3 | DRY | `start` plus `tick`/`run` simulation drivers repeated in encounter and movement tests | M | FIX |
| TST-4 | DRY | `configWith(...)` builder repeated in 12 simulation tests (bodies not all compared by the audit) | L | FIX (identical bodies only) |
| TST-5 | DRY | `renderPanel` wrappers in 8 React panel tests | S | FIX |
| TST-6 | DRY | "Start encounter from Home" steps copied in 4+ browser specs | S | FIX |
| TST-7 | DRY | Opening-enemy `stepUntil` wait and `1000 / 60` constant repeated in encounter specs | S | FIX |
| TST-8 | YAGNI | Unreferenced one-off refactoring scripts in `app/scripts/split/` | L | DECISION |
| TST-9 | DRY | `process.argv[1] === import.meta.url` entry guard repeated in about 10 scripts | S | FIX |

## Cross-folder utilities (`cross-cutting.md`)

| ID | Principle | Title | Size | Status |
| --- | --- | --- | --- | --- |
| XCT-1 | DRY | `isRecord` guard defined four times (`primitives.ts`, `taggerSessions.ts`, `tagging.ts`, `attempts.ts`) | S | FIX (RLG, UI) |
| XCT-2 | DRY | `seconds`/`tiles` `toFixed(3)` label formatters redefined per research panel | S | FIX (merged into RUI-2) |
| XCT-3 | DRY | Degree wrap `((d % 360) + 360) % 360` inline in `patterns.ts` (2), `sectors.ts` (2), `previewModel.ts` | S | FIX (SIM, RLG) |
| XCT-4 | DRY | 0-to-1 clamp inline in `health-bar.ts`, `TaggerTimeline.tsx`, `timelineModel.ts`, next to a private `clampUnit` in `view.ts` | S | FIX (PHA, RLG, RUI-A) |
| XCT-5 | DRY | `{ x: number; y: number }` written in 8 Phaser signatures next to the existing `Vector2` | S | FIX (PHA, parameters only) |

## Totals

77 findings: 66 `FIX`, 7 `DECISION` (SIM-11, PHA-11, RLG-2, RLG-3, RUI-7, RUI-11, TST-8), 3 `DEFERRED` (PHA-4, PHA-8, UI-4), 1 `SKIP` (PHA-10).

## Outcome of the 66 `FIX` findings

45 done in full, 15 done in part, 6 skipped after the implementer read every site. Every `FIX` finding not listed below was done in full.

### Done in part

| ID | What was done | What stays, and why |
| --- | --- | --- |
| SIM-1 | `roundingToleranceSeconds` in `float-tolerance.ts`, used at 9 sites | `dueBy` in `marks.ts` and `advanceShard` in `projectiles.ts` keep the inline formula: the call made the queen and advance-shard benchmarks about 20 percent slower. `isDue` stays private: inverting its comparison would change the result for a NaN due time |
| SIM-4 | `offsetBetween` in `geometry.ts`, used in `combat.ts` and `geometry.ts` | `projectiles.ts` keeps its two literals (restored with the benchmark fix); two `relativeDisplacementTiles` literals would read backwards |
| SIM-5 | `degreesToRadians` used in `enemies.ts`, `phases.ts`, `patterns.ts` | `projectiles.ts` keeps its two inline conversions (restored with the benchmark fix) |
| SIM-9 | `cooldownShortenSeconds` in `step-ramp.ts` | `burstPosition` would allocate on the hot path |
| CFG-2 | `rejectRampAtOrAbove`, `assertCooldownStaysPositive` | The two ramps' field shapes differ |
| CFG-3 | `frozenList` at the sites whose reasons and check order match | Lists with a minimum of 2, and the scatter list, where the helper would change which error is thrown first |
| CFG-4 | `assertAimFinite` shared by spread and scatter | Arm and top-level messages differ |
| CFG-6 | `rejectAuthoredFields` in `primitives.ts`; `rejectIfAuthored` deleted | The `monster.ts` and `encounter-data.ts` loops test `!== undefined`, not `in` |
| CFG-8 | `validateTelegraphTimes`, `validateScopeAttacks`, `validateTelegraphSpec`, `validateSpawnSpecs` | Phase and sub-phase results have different key orders, so there is no single builder |
| PHA-1 | `tilesToPixels`, `tilesToPixelPoints`, used at 6 sites | Sites where a helper would allocate an object every frame, or where the calculation differs |
| PHA-2 | `staircaseRowBoundsPixels` used by both octagon loops | The three shape painters keep their own skeleton |
| RLG-6 | `segmentRefOf`, `phaseOfSegmentId`, `ownersOfRawFile` | The two `RawSegment`/`RawPhase` type copies differ |
| RLG-7 | `attacksOfPhase` exported from `study.ts` | `spawnsOfPhase` would have one call site |
| RUI-9 | `writeSlot`, `videoSource`, `slotKeyFor` | One source site stays inline: the helper trims, which would change the stored provenance |
| RUI-12 | `TaggerConfirmBar.tsx`, `TaggerSessionsTable.tsx`, `ListSection` in `ParityPanel.tsx` | The setup step would need about 17 props |

### Skipped after inspection

| ID | Reason |
| --- | --- |
| SIM-10 | Not a clean move: the honey block and arrival loop reach across several modules |
| CFG-12 | About 6 lines saved, and only safe together with a CFG-3 change that would reorder errors |
| RLG-8 | The two sites use different id fields; a helper would need accessor adapters |
| RLG-10 | The two builders differ in label and value coercion |
| TST-4 | All 13 `configWith` bodies differ |
| TST-5 | All 8 `renderPanel` bodies differ |

### Added while integrating

- `errorMessage` in `research/result.ts` replaces four copies of `cause instanceof Error ? cause.message : String(cause)`.
- `research/formatUnits.ts` `formatSeconds` calls `ui/format.ts` `formatSeconds` with 3 digits, so the label format has one implementation.
- Sibling tests for the five new modules the test-presence rule requires, and `float-tolerance.ts` added to the `simulation-core` mutation shard.

## Outcome of the 7 `DECISION` findings

The owner asked for the changes the audit lead judged worth making. Three were made, in a commit of their own so each can be reverted; four were declined.

| ID | Outcome | Reason |
| --- | --- | --- |
| RLG-2 | Done | The schema-5 tag editor in `taggingOptions.ts` had no production caller. The module went from 658 to about 205 lines and its test from 723 to 142. |
| RLG-3 | Done | `projectileVariantOf`, `FRONT_EXPORT_NOTE`, `ExportedAttack`, `blocksOfMonster`, `blockIdOf`, `BLOCK_SEPARATOR`, `DraftBlock` and `encounterChangeDecision` were called only by their own tests. |
| RUI-7 | Done | `AttackEditor` lost its three delete props, the button block and the `.editorFoot` style. `TrackPanel` owns the delete button the tagger shows. |
| SIM-11 | Declined | `geometry.ts` is on the hot path, and a shared helper call there already cost two benchmarks 20 percent in this work. |
| PHA-11 | Declined | Moving the shard pool bookkeeping removes no duplication and touches per-frame renderer code. |
| RUI-11 | Declined | Merging the transport jump buttons could change what the tagger shows. |
| TST-8 | Declined | `app/scripts/split/` is a tested, general module-split tool, and `TaggerRoute.tsx` at about 1,640 lines is a likely next use. |
