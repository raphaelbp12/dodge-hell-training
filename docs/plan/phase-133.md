# Phase 133: Plain Square Floor For Loom

> Step prompts for phase 133 of [plan v44](../plan-v44.md), whose general sections stay the authority for how to work; [the implementation plan](../../implementation-plan.md) covers the reusable process. Read only this introduction and the requested step: grep `^### Step 133.` for it.

### Step 133.1 - Square Floor In The Encounter Scene

Status: pending. Dependencies: none.

**Implementation prompt**

In `app/src/game/phaser/arena-renderer.ts`, make `drawGround` handle `shape.kind === "square"` with its own method instead of `squareAsOctagon` + `drawOctagonGround` (DC-V44-1 to DC-V44-3, DC-V44-5). The method fills the ground colour over the square (`halfWidthTiles` each side of `centerTiles`), draws the tile grid lines inside it, draws the hazards from `config.arena.hazards` as today, and strokes the four straight edges with the existing thick boundary line. It draws no honeycomb. Do not touch `drawCircleGround`, `drawOctagonGround` or `squareAsOctagon` (geometry still uses it).

**Focused checks:** a failing-first test (extend `app/src/game/phaser/view.test.ts` or add a renderer test beside the existing ones) for the Loom square: the filled area spans exactly 2 x `halfWidthTiles` tiles on both axes, nothing is drawn beyond it, and no honeycomb call happens. A test that an octagon arena still draws the honeycomb.

**Acceptance:** the tests pass; `npx tsc -b` passes; `arena-renderer.ts` stays under 600 lines (split if the addition would pass it); in the running app the Loom floor edge lines up with the invisible wall; the Killer Bee floor looks the same as before.

### Step 133.2 - Square In The Tagger Preview And Arena Plate

Status: pending. Dependencies: 133.1.

**Implementation prompt**

In `app/src/research/previewDraw.ts` and the arena plate (`app/src/game/phaser/arena-plate.ts`, `app/src/ui/ArenaPlate.tsx`), draw a square arena as a plain square, not through `squareAsOctagon` (DC-V44-4). Find each use with `graphify explain "squareAsOctagon"` or a grep. Reuse the step 133.1 shape handling only where it is a pure helper that removes duplication.

**Focused checks:** a failing-first test per place: for the `loom-square` arena the drawn outline is the 24 x 24 tile square with no extra rows (`app/src/game/phaser/arena-plate.test.ts` and the preview tests in `app/src/research/`). Octagon and circle outputs are unchanged.

**Acceptance:** the tests pass; `npx tsc -b` passes; run `npm run verify` from `app/` once for the whole phase and record the result; the tagger preview and the plate show a plain square for Loom.
