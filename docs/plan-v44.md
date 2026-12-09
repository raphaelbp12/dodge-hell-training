# Plan V44: A Square Floor For The Loom Arena

Phase 133. [The implementation plan](../implementation-plan.md) is the reusable process and the authority for how to work. This file is the authority for what phase 133 builds and why. It is not authorization to implement it by itself.

The Loom arena is a square, and its colliders and invisible walls are a true square. Its floor is drawn by the Killer Bee octagon routine, so it grows a stepped diamond cap at each end and carries the bee honeycomb. This plan makes the drawn floor match the square. Nothing about collision, tuning or the other arenas changes.

## Sources And Decision Authority

- [The implementation plan](../implementation-plan.md): the reusable process.
- Issue SAFE-57 and the owner's answers to questions 1 to 6, in its comments.
- `app/src/game/data/arena.json`: `loom-square` is `kind: square`, `halfWidthTiles: 12`.
- This file: the decisions for phase 133. Later explicit user decisions override older statements; record changes here.

No ROTMG wiki research was done, because nothing in this plan touches gameplay.

## Completed Baseline

| Plan | Phases | Contents |
| ---- | ------ | -------- |
| [V43](plan-v43.md) | 132 | The last plan before this one. |

## Confirmed Design

Stated as a delta against the repository at the time of writing:

- Today `drawGround` in `app/src/game/phaser/arena-renderer.ts` sends a square through `squareAsOctagon` and `drawOctagonGround`. The staircase derives tile rows out to twice the half-width, so the floor gets stepped caps beyond the square's top and bottom edges, and the floor gets the honeycomb. Collision (`geometry.ts`) already uses the true square.
- After this plan a square arena is drawn as a plain square: ground colour, tile grid, and the thick boundary line on the four straight edges. There is no honeycomb and no other pattern.
- The tagger preview (`app/src/research/previewDraw.ts`) and the arena plate (`app/src/game/phaser/arena-plate.ts`, `app/src/ui/ArenaPlate.tsx`) draw the same plain square.
- Killer Bee (octagon) and Crystal Worm (circle) drawing is unchanged. No gameplay value, rule, `rulesVersion` or fingerprint changes.

## Recorded User Decisions - 2026-12-09

- **DC-V44-1. The square floor is a plain square.** Half-width `halfWidthTiles` (12 tiles from the centre, 24 x 24 tiles), with no extra rows. (Question 1a.)
- **DC-V44-2. No honeycomb on the square floor.** Plain ground and grid only. The honeycomb stays on the octagon. (Question 2a.)
- **DC-V44-3. The boundary uses the existing thick boundary line** (`presentation.boundary`, 3 px) along the four straight edges. No new style. (Question 3a.)
- **DC-V44-4. All three drawing places are fixed:** the encounter scene, the tagger preview and the arena plate. (Question 4b.)
- **DC-V44-5. Killer Bee and Crystal Worm drawing does not change.** (Question 5a.)
- **DC-V44-6. No new Loom pattern in this plan.** (Question 6a; the owner's idea of a different pattern is left for a later issue.)

## Architecture

- `ArenaRenderer.drawGround` gets a square branch that draws the plain floor directly, instead of converting the square to an octagon. `squareAsOctagon` stays for geometry, which still uses it.
- The preview and the plate each get the same square branch. Share one pure helper only if it removes duplication across the three; do not add a framework.
- No change to simulation, configuration or storage.

## Approved Scope And Review Gates

In scope: DC-V44-1 to DC-V44-6 only.

Out of scope: a Loom-specific floor pattern, any change to the octagon or circle drawing, any change to collision or arena size, a tuning UI.

Review gates:

- A failing-first test for each drawing place, then the smallest change that passes.
- `npx tsc -b` passes, and `npm run verify` from `app/` passes at the end of the phase and is recorded in the phase file.
- Look at the Loom fight in the running app and compare the floor edge with the invisible wall.
- No commit, push or later phase without explicit authorization.

## Phase Index

| Phase | Title | Status | Dependencies |
| ----- | ----- | ------ | ------------ |
| 133 | Plain Square Floor For Loom | complete | none |

## Phase 133: Plain Square Floor For Loom

Status: complete. A square arena is now drawn as a plain square in the encounter scene, the tagger preview and the arena plate.

Steps live in [phase 133](plan/phase-133.md).

- Step 133.1 - Square Floor In The Encounter Scene: complete. Dependencies: none.
- Step 133.2 - Square In The Tagger Preview And Arena Plate: complete. Dependencies: 133.1.
