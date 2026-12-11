## UI-1: Phase list for the ladder built twice
- Principle: DRY
- Tags: none
- Sites: `app/src/App.tsx:77-83`, `app/src/ui/EncounterScreen.tsx:113-120`, `app/src/research/taggingOptions.ts:62-66` (similar)
- Evidence:
  - App.tsx: `const phases = primaryArchetype(selectedConfig).phases.map((phase, index) => ({ index, id: phase.id, label: phaseLabel(phase.id, index), }));`
  - EncounterScreen.tsx: `const phases: LadderPhase[] = primaryArchetype(config).phases.map((phase, index) => ({ index, id: phase.id, label: phaseLabel(phase.id, index), telegraphColor: phase.telegraphColor, }));`
- Fix: extract `ladderPhasesOf(config: EncounterConfig): LadderPhase[]` into `app/src/ui/phaseLadderModel.ts` (already holds `splitPhaseLabel`). Both sites call it; App ignores the extra `telegraphColor` field (verify PhaseSelector's prop type accepts it, else Pick it).
- Tests covering the sites: `app/src/ui/phaseLadderModel.test.ts`, `app/src/App.test.tsx`, `app/src/ui/EncounterScreen.test.tsx`, `app/src/ui/PhaseSelector.test.tsx`
- Size: S
- Confidence: medium

## UI-2: Boss-health percent formula repeated
- Principle: DRY
- Tags: none
- Sites: `app/src/ui/SessionRail.tsx:78`, `app/src/ui/ResultsPanel.tsx:67`
- Evidence:
  - SessionRail: `<span>{Math.ceil(view.bossHealthFraction * 100)}%</span>`
  - ResultsPanel: `<dd>{Math.ceil(view.bossHealthFraction * 100)}% left</dd>`
- Fix: add `bossHealthPercent(fraction: number): number` (ceil of fraction*100) to `app/src/game/phaser/view.ts` next to `bossHealthFraction` or to a new `app/src/ui/format.ts`; both call it. Same file can host `formatSeconds(value, digits)` (see UI-3).
- Tests covering the sites: `app/src/ui/SessionRail.test.tsx`, `app/src/ui/ResultsPanel.test.tsx`
- Size: S
- Confidence: high

## UI-3: Seconds formatting (`x.toFixed(n) s`) inlined in five components
- Principle: DRY
- Tags: none
- Sites: `app/src/ui/History.tsx:61,76,78`, `app/src/ui/ResultsPanel.tsx:52,81`, `app/src/ui/SessionRail.tsx:103`, `app/src/ui/ConditionList.tsx:43`
- Evidence:
  - History: `{best === null ? "None" : `${best.toFixed(2)} s`}` and `<span>{record.elapsedSeconds.toFixed(2)} s</span>`
  - ResultsPanel: `{result.elapsedSeconds.toFixed(2)} s` and `` `${comparison.seconds.toFixed(2)} s short of your best` ``
  - SessionRail: `{view.elapsedSeconds.toFixed(1)} s`; ConditionList: `` `${condition.remainingSeconds.toFixed(1)} s` ``
- Fix: `formatSeconds(seconds: number, digits: 1 | 2 = 2): string` returning `"<n> s"` in new `app/src/ui/format.ts`; all seven sites call it. The aria-label at History.tsx:76 uses " seconds" so keep that one as a separate template using `toFixed(2)`.
- Tests covering the sites: `History.test.tsx`, `ResultsPanel.test.tsx`, `SessionRail.test.tsx`, `ConditionList.test.tsx` (all under `app/src/ui/`)
- Size: S
- Confidence: high

## UI-4: Storage adapters repeat the read/parse/validate/degrade protocol
- Principle: DRY
- Tags: DEFERRED-REGISTER (F9 "duplicated storage load/degrade protocol", docs/deferred-work.md:88)
- Sites: `app/src/storage/zoom.ts:17-48`, `app/src/storage/attempts.ts:84-134`
- Evidence:
  - zoom: `const storage = getStorage(); const text = storage.getItem(ZOOM_STORAGE_KEY); if (text !== null) { const value: unknown = JSON.parse(text); if (!validZoom(value)) throw ...; this.value = value; } this.storage = storage; } catch { this.storage = null; }`
  - attempts: `const storage = getStorage(); const text = storage.getItem(HISTORY_STORAGE_KEY); if (text !== null) { const parsed: unknown = JSON.parse(text); if (!isObject(parsed) || ...) throw ...; this.records = ...; } this.storage = storage; } catch { this.warning = ... }`
  - Both writes: `try { this.storage?.setItem(KEY, JSON.stringify(x)); } catch { this.storage = null; ... }`
- Fix: add `app/src/storage/jsonSlot.ts` with `class JsonSlot<T> { constructor(getStorage, key, parse: (raw: unknown) => T) ; load(): {ok:true,value:T|null}|{ok:false}; save(value: unknown): boolean }` owning the try/degrade state. ZoomPreference and AttemptHistory delegate. Stored bytes unchanged (`JSON.stringify` same input). Already registered as deferred, so needs promotion by the user.
- Tests covering the sites: `app/src/storage/attempts.test.ts`, `zoom.test.ts`, `persistence-contract.test.ts`
- Size: M
- Confidence: medium

## UI-5: Pure id generator lives inside EncounterScreen.tsx
- Principle: SOLID-S
- Tags: none
- Sites: `app/src/ui/EncounterScreen.tsx:45-58` (used at line 176)
- Evidence: `function createRuntimeId(): string { const source = typeof crypto === "undefined" ? undefined : crypto; if (typeof source?.randomUUID === "function") return source.randomUUID(); ... bytes[6] = (bytes[6] & 0x0f) | 0x40; ...`
- Fix: move to `app/src/ui/runtimeId.ts` (export `createRuntimeId`), import in EncounterScreen; add a small unit test with `crypto` stubbed. Removes ~14 lines from the largest component.
- Tests covering the sites: `app/src/ui/EncounterScreen.test.tsx`
- Size: S
- Confidence: high

## UI-6: Clamp-to-percent formula for HP bar inline in SessionRail
- Principle: SOLID-S
- Tags: none
- Sites: `app/src/ui/SessionRail.tsx:58-61`, formatting helper at `SessionRail.tsx:37` (zoom trim)
- Evidence: `const hpPercent = Math.max(0, Math.min(100, (view.healthHp / PALADIN_STATS.healthHp) * 100));` and `zoom.toFixed(3).replace(/0+$/, "").replace(/\.$/, "")`
- Fix: move `healthPercent(hp, max)` and `formatZoom(zoom)` into `app/src/ui/format.ts` (with UI-2/3) so they get direct unit tests; component only calls them.
- Tests covering the sites: `app/src/ui/SessionRail.test.tsx`
- Size: S
- Confidence: medium
