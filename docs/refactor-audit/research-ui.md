# Research UI audit (app/src/research/*.tsx)

Scope: React components only. TaggerRoute.tsx is 1731 lines. Baseline: no finding is in docs/deferred-work.md (grepped tagger, god component, SegmentSelect, AttackEditor).
Test files named below are in `app/src/research/` unless a path is given. Browser spec: `app/tests/tagger.spec.ts`.

## RUI-1: Segment dropdown written twice (TrackPanel.SegmentSelect vs inline in StructurePanel)
- Principle: DRY
- Tags: none
- Sites: `app/src/research/TrackPanel.tsx:16-44`, `app/src/research/StructurePanel.tsx:103-117`
- Evidence:
  TrackPanel.tsx:28-41
  ```
  <select className={styles.cellSelect} aria-label={label} value={value}
    onChange={(event) => onChange(event.target.value)}>
    {!segments.some((segment) => segment.id === value) && (
      <option value={value}>{value} (unknown)</option>
    )}
    {segments.map((segment) => (<option key={segment.id} value={segment.id}>{segment.label}</option>))}
  ```
  StructurePanel.tsx:103-116
  ```
  <select className={styles.cellSelect}
    aria-label={`Segment of boundary at ${seconds(boundary.timeSeconds)}`}
    value={boundary.segmentId}
    onChange={(event) => onSetBoundarySegment(index, event.target.value)}>
    {!segments.some((segment) => segment.id === boundary.segmentId) && (
      <option value={boundary.segmentId}>{boundary.segmentId} (unknown)</option>
  ```
- Fix: move `SegmentSelect` out of TrackPanel.tsx into new `app/src/research/SegmentSelect.tsx` (same props: `label, segments, value, onChange(segmentId)`). TrackPanel (3 uses) and StructurePanel line 103-117 call it. Markup is identical.
- Tests covering the sites: TrackPanel.test.tsx, StructurePanel.test.tsx, app/tests/tagger.spec.ts
- Size: S
- Confidence: high

## RUI-2: The `seconds` formatter is redefined in 4 files, and `toFixed(3) s` is inlined 8+ more times
- Principle: DRY
- Tags: none
- Sites: `ParityPanel.tsx:6`, `ReconcilePanel.tsx:15`, `StructurePanel.tsx:6`, `TrackPanel.tsx:14` (all four are the same line); inline: `TimingPanel.tsx:60,62,89`, `TaggerRoute.tsx:1304,1503,1506`, `TaggerTimeline.tsx:194-195,221`; tiles variant `TimingPanel.tsx:15`, `ReconcilePanel.tsx:174`
- Evidence:
  ParityPanel.tsx:6 `const seconds = (value: number) => \`${value.toFixed(3)} s\`;`
  StructurePanel.tsx:6 `const seconds = (value: number) => \`${value.toFixed(3)} s\`;`
  TimingPanel.tsx:62 `<td>{bomb.travelSeconds.toFixed(3)} s</td>`
  TaggerRoute.tsx:1506 `of {duration > 0 ? \`${duration.toFixed(3)} s\` : "unknown"}`
- Fix: new `app/src/research/formatUnits.ts` exporting `formatSeconds(value: number): string` (`${value.toFixed(3)} s`) and `formatTiles(value: number, digits = 3): string`. Replace the four local consts and the inline uses where the output string is identical (`{x.toFixed(3)} s` becomes `{formatSeconds(x)}`; text nodes in a template must keep identical text). Leave `toFixed(3)` without the unit (TrackPanel.tsx:252, StructurePanel.tsx:99, TaggerTimeline placeholder) alone, or add `formatSecondsBare`.
- Tests covering the sites: all *Panel.test.tsx files above, TaggerTimeline.test.tsx, TaggerRoute.flows.test.tsx. Add a 3-line unit test for the new module.
- Size: S
- Confidence: high

## RUI-3: AttackEditor: labelled number fields and `text.trim() !== "" && apply(...)` repeated 8 times
- Principle: DRY
- Tags: none
- Sites: `AttackEditor.tsx:57-74`, `77-93`, `287-297`, `316-330`, `348-358`, `369-380`
- Evidence:
  AttackEditor.tsx:294-296
  ```
  onCommit={(text) =>
    text.trim() !== "" && apply({ field: "cadence", key, value: Number(text) })
  }
  ```
  AttackEditor.tsx:376-379
  ```
  onCommit={(text) =>
    text.trim() !== "" &&
    apply({ field: "cooldownRamp", value: { ...ramp, [key]: Number(text) } })
  }
  ```
  also 84-91 (armKey), 323-329 (cooldown choices), 354-357 (cooldown after last shot). Each also repeats `label={\`${label} of ${attack.id}\`} caption={label} help={<HelpMark text=.../>} step="any"`.
- Fix: in AttackEditor.tsx add a local component `NumberField({ label, suffix, helpText, value, blankAllowed?, onNumber })` that renders `CommitInput` with `step="any"`, `caption={label}`, `label={label+suffix}`, `help={<HelpMark text={helpText}/>}`, and `onCommit` that returns false on blank (unless `blankAllowed`) and otherwise calls `onNumber(Number(text) | undefined)`. The `number` and `armKey` closures at 57-93 and the five CommitInput blocks become one-line `NumberField` calls. Behaviour of blank handling must stay per site (pattern `number` allows blank only when optional).
- Tests covering the sites: AttackEditor.test.tsx, TrackPanel.test.tsx, app/tests/tagger.spec.ts
- Size: M
- Confidence: high

## RUI-4: AttackEditor: labelled select with HelpMark written 5 times
- Principle: DRY
- Tags: none
- Sites: `AttackEditor.tsx:97-113`, `119-140`, `151-167`, `212-226`, `299-312`
- Evidence:
  AttackEditor.tsx:97-107
  ```
  <label>
    <span>Pattern kind</span>
    <HelpMark text={help.HELP_ATTACK_KIND} />
    <select aria-label={`Pattern kind${suffix}`} value={kind} onChange={...}>
      {kinds.map((option) => (<option key={option} value={option}>{option}</option>))}
  ```
  AttackEditor.tsx:151-165
  ```
  <label>
    <span>Aim</span>
    <HelpMark text={help.HELP_PATTERN_AIM} />
    <select aria-label={`Aim${suffix}`} value={String(pattern.aim)} onChange={...}>
      {AIMS.map((option) => (<option key={option} value={option}>{option}</option>))}
  ```
- Fix: in AttackEditor.tsx add `SelectField({ caption, helpText, ariaLabel, value, options: readonly string[] | readonly {value,label}[], onChange(value: string) })`. Four option-lists are plain strings; the cooldown mode (299-312) has distinct labels ("one cooldown"), so `options` takes `{value,label}` or strings. Keep the `<label><span/><HelpMark/><select/></label>` order so role/label queries are unchanged.
- Tests covering the sites: AttackEditor.test.tsx, TrackPanel.test.tsx
- Size: M
- Confidence: high

## RUI-5: TaggerRoute: `addAttackTrack` and `createFromScratch` are the same function with one different edit
- Principle: DRY
- Tags: none
- Sites: `TaggerRoute.tsx:621-628`, `629-642`
- Evidence:
  ```
  const added = applyStudyEdit((current) => {
    const track = newTrack(current, id, segmentId);
    return typeof track === "string" ? { ok: false, error: track } : addTrack(current, track);
  });
  if (added) setSelectedTrackId(id);
  return added;
  ```
  ```
  const created = applyStudyEdit((current) => {
    const track = newTrack(current, id, segmentId);
    return typeof track === "string"
      ? { ok: false, error: track }
      : createTrackFromScratch(current, markIndices, track);
  });
  if (created) setSelectedTrackId(id);
  return created;
  ```
- Fix: inside the route, one helper `addNewTrack(id, segmentId, build: (current: StudyV6, track: AttackTrack) => EditResult<StudyV6>): boolean` containing the shared body. `addAttackTrack = (id, seg) => addNewTrack(id, seg, addTrack)` and `createFromScratch = (idx, id, seg) => addNewTrack(id, seg, (c, t) => createTrackFromScratch(c, idx, t))`. Better: make `newTrack` itself return an `EditResult<AttackTrack>` (it already returns `AttackTrack | string`, and `newAttack` returns ok/error) so the `typeof === "string"` bridge disappears.
- Tests covering the sites: TaggerRoute.flows.test.tsx, TrackPanel.test.tsx, app/tests/tagger.spec.ts
- Size: S
- Confidence: high

## RUI-6: TaggerRoute: `onSeek={(time) => { if (videoUrl) seekTo(time); }}` written 4 times; the "no study" note 3 times
- Principle: DRY
- Tags: none
- Sites: `TaggerRoute.tsx:1624-1626`, `1670-1672`, `1712-1714`, `1719-1721`; note at `1629`, `1698`, `1725`; also `stepVolley` at 429 uses the same guard
- Evidence:
  ```
  onSeek={(time) => {
    if (videoUrl) seekTo(time);
  }}
  ```
  ```
  <p className={styles.note}>Open a video or choose the monster to start a study.</p>
  ```
- Fix: in the route, `const seekIfVideo = (time: number) => { if (videoUrl) seekTo(time); };` and pass `onSeek={seekIfVideo}` at all four sites (and in `stepVolley`). For the note, a module-level `const NO_STUDY_NOTE = <p className={styles.note}>...</p>` or a tiny `NoStudyNote` component in the same file.
- Tests covering the sites: TaggerRoute.flows.test.tsx, StructurePanel.test.tsx, ReconcilePanel.test.tsx, app/tests/tagger.spec.ts
- Size: S
- Confidence: high

## RUI-7: AttackEditor's delete props are never passed; the confirm-delete button pair exists in two forms
- Principle: YAGNI
- Tags: NEEDS-DECISION (removes tested props and their 2 tests)
- Sites: `AttackEditor.tsx:186-203`, `402-418`, `AttackEditor.test.tsx:122-135`; live version in `TrackPanel.tsx:187-204`
- Evidence:
  AttackEditor.tsx:402-416 `{onDelete && (<div className={styles.editorFoot}> <button ... className={confirmingDelete ? styles.danger : undefined} onClick={onDelete}> {confirmingDelete ? "Confirm delete" : "Delete"}`
  TrackPanel.tsx:187-198 `<button type="button" className={confirmingDelete ? styles.danger : undefined} onClick={() => {...}}> {confirmingDelete ? "Confirm delete" : "Delete"}`
  The only `<AttackEditor` caller (TrackPanel.tsx:215-220) passes `key, attack, config, apply`. `git grep onDelete -- app/src` finds the props only in AttackEditor.tsx and its test.
- Fix: delete `onDelete`, `confirmingDelete`, `onCancelDelete` and the `editorFoot` block (402-418) from AttackEditor, and the two tests at AttackEditor.test.tsx:122-135. Do not extract a shared ConfirmDelete component: there is one live site.
- Tests covering the sites: AttackEditor.test.tsx (edit), TrackPanel.test.tsx
- Size: S
- Confidence: high

## RUI-8: TaggerRoute: study-load validation and error-message coercion repeated
- Principle: DRY
- Tags: none
- Sites: `TaggerRoute.tsx:905-915` vs `936-948` (monster check); `534`, `917`, `953`, `1003`, `1040` (error message)
- Evidence:
  ```
  const problem = studyMonsterProblem(
    parsed,
    encounterConfigOf(parsed.encounterId).primaryArchetypeId,
    taggableMonsters(taggingConfigOf(parsed.encounterId)),
  );
  ```
  ```
  const problem = studyMonsterProblem(
    draft.study,
    encounterConfigOf(draft.study.encounterId).primaryArchetypeId,
    taggableMonsters(taggingConfigOf(draft.study.encounterId)),
  );
  ```
  and `setError(cause instanceof Error ? cause.message : String(cause))` at 534 (as `problem`), 917, 1003, 1040; the same ternary is in `monsterDraft.ts:213`, `studyExport.ts:332`, `studyLoad.ts:34`, `taggerSessions.ts:121,286`.
- Fix: add to `app/src/research/studyLoad.ts` (a .ts module owned by the other audit) `monsterProblemOf(study: StudyState | StudyV6): string | null` wrapping the three-argument call, and `errorMessage(cause: unknown): string`. Route sites call them; the component-side saving is about 12 lines, the module-side adoption is the bigger win. Flag to the logic-module auditor.
- Tests covering the sites: TaggerRoute.flows.test.tsx, studyLoad tests
- Size: S
- Confidence: high

## RUI-9: TaggerRoute: autosave write and "current source" derivation repeated
- Principle: DRY
- Tags: none
- Sites: `TaggerRoute.tsx:243-257` with `272-278`, `1012-1019`; source derivation at `244`, `852-855`, `1020-1022`, `1051`
- Evidence:
  ```
  const result = sessions.write(
    buildDraft({ study: saved, selectedTrackId, savedAt: new Date().toISOString() }),
    config.primaryArchetypeId,
  );
  setAutosaveError(result.ok ? null : result.error);
  ```
  (identical at 274-278 and 1014-1018)
  ```
  const source = videoUrl
    ? { fileName: fileName.trim(), durationSeconds }
    : { fileName: studyMeta?.fileName.trim() ?? "", durationSeconds: studyMeta?.durationSeconds ?? 0 };
  ```
  vs `const source = videoUrl ? fileName.trim() : (studyMeta?.fileName.trim() ?? "");` (1051) and `videoUrl ? { fileName, durationSeconds } : {fileName: studyMeta?.fileName ?? "", durationSeconds: studyMeta?.durationSeconds ?? 0}` (852-855).
- Fix: inside the route, `writeSlot(saved: StudyV6)` (the 5-line write + setAutosaveError) used at 274 and 1014; and `videoSource(): {fileName: string; durationSeconds: number}` (the single `videoUrl ? ... : studyMeta ...` expression, trimmed) used at 852, 1020, 1051 (`.fileName`). `slotKeyFor(source, id)` = `TaggerSessions.keyFor(source, id === config.primaryArchetypeId ? null : id)` also appears at 1026 and 1055. Note `currentStudy` (244) returns null for a blank name, so keep it separate.
- Tests covering the sites: TaggerRoute.flows.test.tsx, app/tests/tagger.spec.ts
- Size: S
- Confidence: medium (the untrimmed variant at 852 differs by `.trim()`; check `provenanceNow` does not rely on that)

## RUI-10: TaggerRoute: pure logic inside the component body (keyboard repeat list, overlay measurement, nested overlay state)
- Principle: SOLID-S
- Tags: none
- Sites: `TaggerRoute.tsx:686-699` (repeat-key chain), `496-506` (overlay arm union), `509-564` (pointer maths and measure)
- Evidence:
  ```
  event.repeat &&
  (event.key === " " || event.key === "Enter" || event.key === "x" || event.key === "X" ||
   event.key === "s" || event.key === "S" || event.key === "t" || event.key === "T" ||
   event.key === "i" || event.key === "I")
  ```
  ```
  const overlayPoint = (event) => { const rect = event.currentTarget.getBoundingClientRect();
    return { point: {xFraction: ..., yFraction: ...}, aspectRatio: rect.height / rect.width }; };
  ```
- Fix: (a) `isRepeatSuppressedKey(key: string): boolean` in `taggingRoute.ts` (already home of `actionForKey`, `isEditableTarget`), using a `Set` and `key.toLowerCase()`; the route line collapses to `if (event.repeat && isRepeatSuppressedKey(event.key)) return;`. (b) `OverlayArm` type plus `overlayPrompt(arm)` (566-573) moved to `scale.ts`. (c) `pointerFractions(rect, clientX, clientY)` pure helper in `scale.ts`. Each is independent.
- Tests covering the sites: taggingRoute.test.ts (add case), TaggerRoute.flows.test.tsx, app/tests/tagger.spec.ts
- Size: S (a), M (b and c)
- Confidence: medium

## RUI-11: TaggerRoute: transport row repeats an identical disabled button 6 times; size-toggle list copied from PreviewPanel
- Principle: DRY
- Tags: NEEDS-DECISION (only if aria-labels or order change; as proposed markup is unchanged)
- Sites: `TaggerRoute.tsx:1518-1559`, `1429-1446`; `PreviewPanel.tsx:28,145-154`
- Evidence:
  TaggerRoute.tsx:1518-1525
  ```
  <button type="button" aria-label={`Jump back ${COARSE_JUMP_SECONDS} seconds`}
    onClick={() => jumpBy(-COARSE_JUMP_SECONDS)} disabled={!videoUrl}>
    −{COARSE_JUMP_SECONDS} s
  ```
  TaggerRoute.tsx:1544-1551 same shape with `Jump forward`, `FINE_JUMP_SECONDS`, `+`.
  TaggerRoute.tsx:1432 `(["small", "medium", "large"] as const satisfies readonly PreviewSize[]).map(` vs PreviewPanel.tsx:28 `const SIZES: readonly PreviewSize[] = ["small", "medium", "large"];` and both do `option[0]!.toUpperCase()`.
- Fix: (a) in `TaggerControls.tsx` add `JumpButton({ seconds, disabled, onJump })` rendering the aria-label `Jump back|forward N seconds` and the signed text; the four jump buttons call it. (b) export `PREVIEW_SIZES: readonly PreviewSize[]` from `previewPreference.ts` and use it in both files. (c) optional: extract the whole transport block (1501-1562) as `TransportBar` in TaggerControls.tsx.
- Tests covering the sites: TaggerControls.test.tsx, PreviewPanel.test.tsx, TaggerRoute.flows.test.tsx
- Size: M
- Confidence: medium

## RUI-12: TaggerRoute: the Setup step (about 210 lines of JSX) and the sessions table belong in their own component
- Principle: SOLID-S
- Tags: none
- Sites: `TaggerRoute.tsx:1211-1420` (setup JSX), `1212-1277` (sessions table), `1190-1207` (confirmation dialog), plus `ParityPanel.tsx:42-95`
- Evidence:
  The setup block reads 14 route values and 7 handlers but owns no state of its own. The sessions table maps `entry.readable ? <tr>..Restore/Discard.. : <tr>..Unreadable..` (1237-1263), and the confirmation dialog (1190-1207) is a self-contained `{message,onConfirm}` view. Separately ParityPanel.tsx repeats `<h4/>{list.length === 0 ? <p className={styles.note}>..</p> : <ul aria-label=..>{map}</ul>}` four times (42-45, 59-62, 71-74, 84-87).
- Fix: extract, each on its own: `SessionsCard.tsx` (props `entries, error, onRestore, onDiscard, onDismiss`); `ConfirmBar.tsx` (props `confirmation, onConfirm, onCancel`); and `SetupStep.tsx` last, only after the first two. In ParityPanel add a local `ListSection({title, items, empty, label, render})` replacing the four ternaries (about 15 lines saved). No state moves, so rendered markup, labels and roles stay the same.
- Tests covering the sites: TaggerRoute.flows.test.tsx, ParityPanel.test.tsx, app/tests/tagger.spec.ts
- Size: L (SessionsCard and ConfirmBar are M each; ListSection is S)
- Confidence: medium
