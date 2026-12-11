# Cross-cutting duplication audit

## XCT-1: `isRecord` plain-object guard defined four times
- Principle: DRY
- Tags: none (grep of docs/deferred-work.md for isRecord/isObject: no hit)
- Sites: `app/src/game/config/validate/primitives.ts:7-9`, `app/src/research/taggerSessions.ts:69-71`, `app/src/research/tagging.ts:236-238`, `app/src/storage/attempts.ts:24-26`
- Evidence: all four bodies are identical.
  ```ts
  function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
  }
  ```
  `attempts.ts` names it `isObject`; the other three use `isRecord`. No behavioural difference (null, arrays, primitives all give the same result). Only the `primitives.ts` copy is exported.
- Fix: keep the exported `isRecord` in `app/src/game/config/validate/primitives.ts` (already under app/src/game, so research and storage may import it). Delete the local copies in `taggerSessions.ts`, `tagging.ts`, `attempts.ts` (rename `isObject` uses) and import it.
- Tests covering the sites: `app/src/research/taggerSessions.test.ts`, `app/src/research/tagging.test.ts`, `app/src/storage/attempts.test.ts`
- Size: S
- Confidence: high

## XCT-2: `seconds` / `tiles` `toFixed(3)` label formatters redefined per panel
- Principle: DRY
- Tags: none (no deferred-register hit for toFixed)
- Sites: `app/src/research/ParityPanel.tsx:6`, `app/src/research/ReconcilePanel.tsx:15`, `app/src/research/StructurePanel.tsx:6`, `app/src/research/TrackPanel.tsx:14`, `app/src/research/studyWarnings.ts:23`, `app/src/research/TimingPanel.tsx:15` (tiles variant)
- Evidence:
  ```ts
  const seconds = (value: number) => `${value.toFixed(3)} s`;   // ParityPanel, ReconcilePanel, StructurePanel, TrackPanel
  const seconds = (value: number) => value.toFixed(3);          // studyWarnings.ts (no " s" suffix)
  const tiles = (value: number) => `${value.toFixed(3)} tiles`; // TimingPanel
  ```
  Four copies are identical. `studyWarnings.ts` omits the unit (its callers append it), so it differs. Also inline `.toFixed(3)} s` in TaggerRoute.tsx (1304, 1503, 1506), TaggerTimeline.tsx, TimingPanel.tsx (60-89) repeats the same format.
- Fix: add `formatSeconds3(value)` (and optionally `formatTiles3`) in a new `app/src/research/format.ts` (research-only consumers, so no game/ placement needed); the four panels import it. Leave `studyWarnings.ts` as is, or have it use `value.toFixed(3)` through the same file.
- Tests covering the sites: `app/src/research/ParityPanel.test.tsx`, `app/src/research/ReconcilePanel.test.tsx`, `app/src/research/StructurePanel.test.tsx`, `app/src/research/TrackPanel.test.tsx`, `app/src/research/studyWarnings.test.ts`
- Size: S
- Confidence: high

## XCT-3: degrees wrap into [0, 360) written inline in two folders
- Principle: DRY
- Tags: HOT-PATH only if patterns.ts counts (it is not in the listed hot-path files, so none)
- Sites: `app/src/game/simulation/patterns.ts:165` and `:170`, `app/src/research/previewModel.ts:59-62`
- Evidence:
  ```ts
  const normalizedOffset = ((offsetDegrees % 360) + 360) % 360;      // patterns.ts
  ((normalizedOffset - fromDegrees) % 360 + 360) % 360;              // patterns.ts
  return ((degrees % 360) + 360) % 360;                              // previewModel.ts
  ```
  All three give identical results for negatives and large values. NaN propagates in each. Three occurrences, below the "4 inline uses" bar, but they cross the game/research boundary and `studyMigrate.ts:292-297` holds a separate degrees conversion; report as medium value.
- Fix: export `wrapDegrees(degrees)` from `app/src/game/simulation/geometry.ts` (or a geometry-neutral module under app/src/game/) and use it from `patterns.ts` and `previewModel.ts`. Touching geometry.ts is HOT-PATH, so prefer a new `app/src/game/angles.ts`.
- Tests covering the sites: `app/src/game/simulation/patterns.test.ts`, `app/src/research/previewModel.test.ts`
- Size: S
- Confidence: medium
