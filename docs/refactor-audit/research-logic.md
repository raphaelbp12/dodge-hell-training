# Refactor audit: app/src/research logic modules

Deferred-register check: `docs/deferred-work.md` has no entry for any finding below (grepped taggingOptions, legacy tag, validator, parity, exportAttack, sort). Its F9 entry (storage load/degrade protocol) overlaps taggerSessions/previewPreference but was left out of scope on purpose.

## RLG-1: Observation/session/study validators copied three times
- Principle: DRY
- Tags: none
- Sites: `app/src/research/study.ts:198-223`, `app/src/research/tagging.ts:232-278`, `app/src/research/taggerSessions.ts:65-83`; inline repeats of the same checks: `study.ts:250-256`, `tagging.ts:546,576,579,586,622`, `tagging.ts:598-600`, `taggerSessions.ts:135`
- Evidence (tagging.ts:232-243 and taggerSessions.ts:65-76, identical but for the prefix):
  ```ts
  function reject(path: string, reason: string): never {
    throw new RangeError(`Observation export ${path} ${reason}`);   // `Session draft ...` in taggerSessions, `Study ...` in study.ts
  }
  function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
  }
  function record(value: unknown, path: string): Record<string, unknown> {
    if (!isRecord(value)) reject(path, "must be an object");
    return value;
  }
  ```
  `nonEmptyString` and `positiveFinite` are byte-identical in tagging.ts and taggerSessions.ts; `nonNegativeFinite`, `array` ("must be an array") are in study.ts and tagging.ts. study.ts:250-256 re-inlines `positiveFinite` (`typeof ... !Number.isFinite ... <= 0`, "must be a positive finite number"); tagging.ts:598-600 re-inlines `nonNegativeFinite` for anchors.
- Fix: new `app/src/research/guards.ts` exporting `createGuards(subject: string)` returning `{ reject, isRecord, record, array, nonEmptyString, string, finite, positiveFinite, nonNegativeFinite, nonNegativeInteger, positiveInteger }`; the message prefix is the only varying part, so error text is preserved. Each of the three modules does `const { reject, record, ... } = createGuards("Study")` (`"Observation export"`, `"Session draft"`). The game's `game/config/validate/primitives.ts` prefixes "Authored data" and has no `nonEmptyString`/`array`, so it cannot be reused as is; do not touch it. Replace the inline repeats with the helpers. About 60 lines removed.
- Tests covering the sites: `study.test.ts`, `study.property.test.ts`, `tagging.test.ts`, `taggerSessions.test.ts`
- Size: M
- Confidence: high

## RLG-2: taggingOptions.ts keeps about 400 lines of schema 5 tag editing nothing in production calls
- Principle: YAGNI
- Tags: NEEDS-DECISION (deleting also deletes their tests in `taggingOptions.test.ts`, 723 lines; confirm the schema 5 tag editor is retired)
- Sites: `app/src/research/taggingOptions.ts:76-108` (`pixelGridCells`, `PixelGrid`), `:139` (`shotsLabel`, zero references anywhere), `:252-300` (`createTag`, `stickyFromTag`, `stickyKey`), `:314-420` (`readoutInterval`, `assignBurst`, `BurstMode`), `:404-650` (`TagChange`, `TypedNumberField`, `EditResult`, `editTag`, `editTagRaw`, `TYPED_FIELD_LABEL`, `sortNewestFirst`, `assembleExport`)
- Evidence: the only importers of the module outside tests are `studyMigrate.ts:22` (`attackFieldsOf`) and `taggerSessions.ts:21` (`appearanceOptions`, `phaseOptions`, `OFFERABLE_PATTERNS`, `TAG_AIMS`, `StickySelection`); `ui/PhaseLadder.tsx` and `ui/PhaseSelector.tsx` use `PhaseOption`. `git grep -w editTag createTag assignBurst assembleExport sortNewestFirst readoutInterval stickyFromTag pixelGridCells` hits only `taggingOptions.ts` and `taggingOptions.test.ts`. `editTag` in the module: `export function editTag(tag: Tag, change: TagChange, durationSeconds: number): EditResult` (line 419); its own name occurs once outside its definition in tests only.
- Fix: delete the unreachable exports and the helpers only they use (`conformAttackFields`, `attackFieldApplies`, `isBombSprite`, `patternTakesAim`, `rotationAllowed`, constants such as `STICKY_OPTIONAL_KEYS`), keeping what the two importers and `attackFieldsOf` need. Let `npx tsc -b` and `noUnusedLocals` list what is left. Delete the matching `describe` blocks in `taggingOptions.test.ts`.
- Tests covering the sites: `app/src/research/taggingOptions.test.ts`
- Size: L
- Confidence: medium (the deletion line set must be confirmed by the compiler after removal)

## RLG-3: Other exports used only by their own tests
- Principle: YAGNI
- Tags: none
- Sites: `exportAttack.ts:34-78` (`projectileVariantOf`), `exportAttack.ts:91-93` (`FRONT_EXPORT_NOTE`), `exportAttack.ts:17-27` (`ExportedAttack`), `monsterDraft.ts:24-32,40-44,53-,99-122` (`DraftBlock`, `blockIdOf`, `BLOCK_SEPARATOR`, `blocksOfMonster`), `studyLoad.ts:64-` (`encounterChangeDecision`)
- Evidence: `projectileVariantOf`, `FRONT_EXPORT_NOTE` and `ExportedAttack` appear only in `exportAttack.ts` and `exportAttack.test.ts`; `blocksOfMonster` only in `monsterDraft.test.ts` (lines 70-83); `blockIdOf` only inside `blocksOfMonster`; `encounterChangeDecision` only in `studyLoad.test.ts:167-171`. `projectileVariantOf` also duplicates `studyMigrate.ts:201-224 withTypedProjectileValues` (same bomb/linear branches):
  ```ts
  if (projectile.type === "bomb") return { ...projectile, rangeTiles: tag.bombRangeTiles ?? projectile.rangeTiles, travelSeconds: tag.bombTravelSeconds ?? projectile.travelSeconds };
  // exportAttack.ts: rangeTiles: rangeTiles ?? authored.rangeTiles, travelSeconds: tag.bombTravelSeconds ?? authored.travelSeconds,
  ```
  `blocksOfMonster` is also a near copy of `study.ts:96-122 segmentsOfMonster` (see RLG-10). The comment at `study.ts:76` mentioning `blockIdOf` goes with them.
- Fix: delete the listed symbols and their test blocks; keep `EXPORT_ATTACK_ID_SUFFIX`, `EXPORT_TUNING_SOURCE`, `slugOf` (used by `studyMigrate.ts`, `monsterDraft.ts`). Update the `study.ts:76` comment.
- Tests covering the sites: `exportAttack.test.ts`, `monsterDraft.test.ts`, `studyLoad.test.ts`
- Size: M
- Confidence: high

## RLG-4: Four copies of the `{ ok, value } | { ok: false, error }` result type and its `fail` helper
- Principle: DRY
- Tags: none
- Sites: `monsterDraft.ts:36-47` (`DraftResult`, `fail`), `studyEdits.ts:17-22` (`EditResult`, `ok`, `fail`), `taggerSessions.ts:279-288` (`SessionResult`, `failure`), `studyExport.ts:45` (`fail`), `taggingOptions.ts:407-413` (variant with `tag` key; goes away with RLG-2)
- Evidence:
  ```ts
  // monsterDraft.ts:36            // studyEdits.ts:17              // taggerSessions.ts:279
  export type DraftResult<T> =     export type EditResult<T> =      export type SessionResult<T> =
    | Readonly<{ ok: true; value: T }>   | Readonly<{ ok: true; value: T }>   | Readonly<{ ok: true; value: T }>
    | Readonly<{ ok: false; error: string }>;  (same)   (same)
  // fail: { ok: false, error } in monsterDraft.ts:46, studyEdits.ts:22, studyExport.ts:45
  ```
  The `cause instanceof Error ? cause.message : String(cause)` conversion also appears at `taggerSessions.ts:283-288` and `studyExport.ts` (`catch (cause) { return fail(cause instanceof Error ? ...`).
- Fix: new `app/src/research/result.ts` with `type Result<T> = ...`, `ok<T>(value: T): Result<T>`, `fail<T = never>(error: string): Result<T>`, `failFrom(cause: unknown): Result<never>`. Keep the three names as aliases (`export type DraftResult<T> = Result<T>`) so UI imports do not change; replace the local helpers.
- Tests covering the sites: `monsterDraft.test.ts`, `studyEdits.test.ts`, `studyExport.test.ts`, `taggerSessions.test.ts`
- Size: S
- Confidence: high

## RLG-5: `sort((a, b) => a.timeSeconds - b.timeSeconds)` written 11 times though `byTime` exists
- Principle: DRY
- Tags: none
- Sites: `studyEdits.ts:30-32` (the helper), `study.ts:151`, `cadenceFit.ts:51`, `studyExport.ts:133`, `studyMigrate.ts:452,532,545,619`, `studyWarnings.ts:44`, `timelineModel.ts:103`, `taggingOptions.ts:636`
- Evidence:
  ```ts
  // studyEdits.ts:30
  function byTime<T extends Readonly<{ timeSeconds: number }>>(list: readonly T[]): T[] {
    return [...list].sort((first, second) => first.timeSeconds - second.timeSeconds);
  }
  // studyExport.ts:133
  const sorted = [...study.boundaries].sort((first, second) => first.timeSeconds - second.timeSeconds);
  // timelineModel.ts:103
  const boundaries = [...study.boundaries].sort((a, b) => a.timeSeconds - b.timeSeconds);
  ```
- Fix: move `byTime` to `study.ts` (exported, same signature, copy-sorting) and call it at the copy-then-sort sites (`study.ts:151`, `cadenceFit.ts:51`, `studyExport.ts:133`, `studyMigrate.ts:545`, `studyWarnings.ts:44`, `timelineModel.ts:103`, `studyEdits.ts`). `studyMigrate.ts:532,619` sort in place; leave them or switch to the copy form only if the aliasing is not relied on.
- Tests covering the sites: `study.test.ts`, `studyEdits.test.ts`, `studyExport.test.ts`, `studyWarnings.test.ts`, `timelineModel.test.ts`, `cadenceFit.test.ts`
- Size: S
- Confidence: high

## RLG-6: Segment-id parsing and the segment owner map rebuilt in several files
- Principle: DRY
- Tags: none
- Sites: `parity.ts:70-96`, `studyExport.ts:42-43,116,200-203,282-286`, `study.ts:165-169`, `studyMigrate.ts:516-518`
- Evidence:
  ```ts
  // parity.ts:94                                  // studyExport.ts:201 (identical)
  const refOf = (id: string): SegmentRef => {       const refOfOwnerId = (id: string): SegmentRef => {
    const [phaseId, subPhaseId] = id.split("/");      const [phaseId, subPhaseId] = id.split("/");
    return { phaseId, subPhaseId: subPhaseId ?? null }; return { phaseId, subPhaseId: subPhaseId ?? null };
  // parity.ts:84-90 ownersOf  == studyExport.ts:281-286 inline loop:
  for (const phase of ...phases) { owners.set(phase.id, phase);
    for (const sub of phase.subPhases ?? []) owners.set(`${phase.id}/${sub.id}`, sub); }
  ```
  `type RawSegment`/`RawPhase` are declared in both `parity.ts:70-75` and `studyExport.ts:42-43`. Phase-of-id is spelled four ways: `study.ts:165 phaseOfSegmentId` (indexOf), `studyExport.ts:116 phaseOfId` (split), `studyMigrate.ts:518` (split), `studyExport.ts:136` (`includes("/")`).
- Fix: in `study.ts` (beside `segmentIdOf`) add `segmentRefOf(id: string): SegmentRef` and export `phaseOfSegmentId`; add `ownersOfRawFile(phases): Map<string, RawSegment>` plus the shared `RawSegment`/`RawPhase` types in a new `rawMonsterFile.ts`. `parity.ts` and `studyExport.ts` import them; `studyExport.ts:116` and `studyMigrate.ts:518` call `phaseOfSegmentId`.
- Tests covering the sites: `parity.test.ts`, `studyExport.test.ts`, `study.test.ts`, `studyMigrate.test.ts`
- Size: S
- Confidence: high

## RLG-7: Flattening a phase's attacks and spawns (phase plus sub-phases) written inline in five places
- Principle: DRY
- Tags: none
- Sites: `studyMigrate.ts:229-234` (`attacksOfPhase`), `studyExport.ts:329`, `monsterDraft.ts:58-66`, `studyExport.ts:232,257` (spawn walks)
- Evidence:
  ```ts
  // studyMigrate.ts:229
  return [...phase.attacks, ...(phase.subPhases ?? []).flatMap((subPhase) => subPhase.attacks)];
  // studyExport.ts:329
  for (const attack of [...phase.attacks, ...(phase.subPhases ?? []).flatMap((sub) => sub.attacks)])
  // monsterDraft.ts:59-62
  ...(phase.spawns ?? []), ...(phase.subPhases ?? []).flatMap((sub) => sub.spawns ?? []),
  ```
- Fix: export `attacksOfPhase(phase: PhaseSpec)` and `spawnsOfPhase(phase: PhaseSpec)` from `study.ts` (or the game config's phase helpers if one exists; none found in `game/config` for these shapes). `studyMigrate.ts`, `studyExport.ts:329`, `monsterDraft.ts` call them. The raw-file walks at `studyExport.ts:232,257` use untyped JSON, so only the typed three are in scope.
- Tests covering the sites: `studyMigrate.test.ts`, `studyExport.test.ts`, `monsterDraft.test.ts`
- Size: S
- Confidence: medium

## RLG-8: The "tracks of each phase and sub-phase" list is built twice in studyMigrate
- Principle: DRY
- Tags: none
- Sites: `studyMigrate.ts:406-419` (`tracksFromMonsterFile`), `studyMigrate.ts:497-509` (`studyV5FromLegacy`)
- Evidence:
  ```ts
  // :408-416
  phases.flatMap((phase) => [
    { location: { phaseId: phase.id, subPhaseId: null }, attacks: phase.attacks },
    ...(phase.subPhases ?? []).map((sub) => ({ location: { phaseId: phase.id, subPhaseId: sub.id }, attacks: sub.attacks })),
  ])
  // :499-507: same shape, with phase.phaseId / sub.subPhaseId from the draft
  ```
- Fix: `listsOfPhases<P>(phases: readonly P[], idOf: (p: P) => string, subsOf: (p: P) => readonly {id: string; attacks: AuthoredAttack[]}[])` local to `studyMigrate.ts`, or normalise the draft to `{id, attacks, subPhases}` first and call one `attackListsOf(phases)`; both sites call it.
- Tests covering the sites: `studyMigrate.test.ts`
- Size: S
- Confidence: medium

## RLG-9: "replace item at index" immutable update repeated in studyEdits
- Principle: DRY
- Tags: none
- Sites: `studyEdits.ts:43-53` (`withTrack`), `:110-114` (`setTelegraphEnd`), `:124-129` (`toggleInvulnerable`), also `:81-94` (`setBoundarySegment`, not re-read in full; verify before editing)
- Evidence:
  ```ts
  // :52
  return ok({ ...study, tracks: study.tracks.map((track, at) => (at === index ? next : track)) });
  // :111
  boundaries: study.boundaries.map((entry, at) => (at === index ? { ...entry, telegraphEndSeconds: timeSeconds } : entry)),
  // :127
  statusSpans: study.statusSpans.map((span, at) => (at === open ? { ...span, outSeconds: timeSeconds } : span)),
  ```
- Fix: `replaceAt<T>(list: readonly T[], index: number, update: (item: T) => T): T[]` in `studyEdits.ts`; the three sites call it. Saves only a few lines, so do it together with RLG-5.
- Tests covering the sites: `studyEdits.test.ts`
- Size: S
- Confidence: medium

## RLG-10: Two builders of `Segment` from a phase/sub-phase list
- Principle: DRY
- Tags: none
- Sites: `study.ts:96-122` (`segmentsOfMonster`), `studyExport.ts:171-190` (`segmentsOfRawFile`)
- Evidence:
  ```ts
  // study.ts:98
  if (phase.subPhases && phase.subPhases.length > 0) return phase.subPhases.map((sub) => { const ref = { phaseId: phase.id, subPhaseId: sub.id }; return { id: segmentIdOf(ref), ref, label: ..., telegraphSeconds: sub.telegraphSeconds, ... } });
  // studyExport.ts:185
  phase.subPhases && phase.subPhases.length > 0
    ? phase.subPhases.map((sub) => segment({ phaseId: phase.id, subPhaseId: sub.id }, sub))
    : [segment({ phaseId: phase.id, subPhaseId: null }, phase)],
  ```
  They differ in `label` (`"phase / sub"` against the id) and in value coercion (`Number(raw.x ?? 0)`, string-or-null duration), so a merge needs a small adapter.
- Fix: one `segmentsOf(phases, read: (owner) => { telegraph, invulnerable, duration })` in `study.ts`, with the label rule passed as a parameter; both callers pass a reader. Skip if the label difference is judged intentional.
- Tests covering the sites: `study.test.ts`, `studyExport.test.ts`
- Size: S
- Confidence: medium
