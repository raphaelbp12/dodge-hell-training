# Phase 178: Switchyard Look

> Part of [plan V61](../plan-v61.md). [The implementation plan](../../implementation-plan.md) is the authority for how to work; plan V61 is the authority for what this phase builds. Decisions cited as `DC-V61-n` are in that file. The design is in plan V61's "Look" table.

### Step 178.1 - Backdrop And Enemy Looks

Status: complete. Dependencies: 177.2.

**Implementation prompt**

Give Switchyard its own look, following the art direction in plan V61's "Confirmed Design" and its "Lessons From Foundry".

- `app/src/game/phaser/fx/backdrop/layout.ts`: add the theme `switchyard` to `ThemeId`, `THEME_BY_ARCHETYPE`, `themePalettes` and `generators`. Draw the rails, sleepers and pulsing lights outside the arena only, because the floor hides what lies beneath it. Use the seeded random source the other generators use, the existing `pulse` animation, and nothing that moves when `still` is set.
- `app/src/game/phaser/fx/decor/draw-looks.ts`, `looks.ts` and `palette.ts`: add the looks `shunter`, `signal` and `wagon`, drawn inside each hull. The hidden post needs no drawing.

A backdrop or body colour may not equal a shot colour or fall in the reserved enemy range; move it one step if a test rejects it and record the change in plan V61's "Look" table. Shots must stay the most readable thing on the floor. If a shot is hard to see in the screenshots, make its body paler rather than its outline thicker.

**Focused checks:** extend `layout.test.ts`, `draw-looks.test.ts` and `looks.test.ts` first: every backdrop mark lies outside the arena, nothing is drawn outside a hull, the lamp has no filled mark alone at its centre, the theme is the same for the same seed, and it is still under reduced motion. Run those files, the home and art tests and `npx tsc -b`. Retake the four screenshots with `?effects=full`, which the headless renderer needs to draw the backdrop, and add one of the home card.

**Acceptance:** Switchyard uses no fallback look or backdrop, the existing colour and reduced-motion tests pass with it included, and the new screenshots exist for the owner.

## Execution record

Implemented as step 178.1. No status was changed.

**Tests written first and seen failing.** `layout.test.ts` (theme map and a `switchyard scenery` block of five tests), `draw-looks.test.ts` (three kinds added to the hull and under-layer sweeps, plus four tests for the three drawings) and `looks.test.ts` (one test) were run before any code: 15 failed, for the right reasons (the theme fell back to `patience`, the looks to `generic`, the palette had no `switchyard` entry). They pass now; the existing colour, blend and reduced-motion tests pass with Switchyard included.

**Code.** `layout.ts`: theme `switchyard` (palette ballast, steel, teal light; generator of rail pairs with sleepers and a siding that forks and rejoins, kept only where every end lies outside the floor and its rim; up to ten tracks, two pulsing teal lights each). `draw-looks.ts`, `looks.ts`, `palette.ts`: looks `shunter` (steel block, three pale bars), `wagon` (steel block, one pale bar) and `signal` (a ring of sixteen amber line segments crossed by one bar, no circle, nothing at its centre). The post stays `none`. The emblem and card already existed from phase 177.

**Choices.** The rails are lines, not polygons. Colour nudges (recorded in plan V61's "Look" table): ballast `#14171D`, teal `#6FE0C1`, pale steel `#DCE6EF`, lamp amber `#FFD27B`. Tracks sit 3 to 12 tiles past the floor, so that they show beside it; their alpha is 0.4 for rails and 0.28 for sleepers, and the lights have radius 0.2 (a first try at 0.28 read as blobs). The siding is a fixed shape, not randomised. No gameplay value changed.

**Screenshots** (`app/switchyard-shots.local/`, all with `?effects=full`): `1-marshalling.png`, `2-signals.png`, `3-points.png`, `4-night-freight.png`, `5-home-card.png`, and `6-closeup-lamp.png` (4x close-up of the lamp). I opened each. The first take had rails too dim and too far out to see; moved and brightened. Final: rails and sleepers read as faint scaffold-like track outside the floor, teal lights are small dots, the shunter and wagons show their bars on a coral hull, the lamp reads as a ring with a bar and not as an eye, shots stand out on the floor. Not changed: the pale yellow body beside the lamp in phase 4 is not a post's hull. It stands at (-4, 0), one of the five `freight-blast` origins, while the posts stand at x -10.9; it is a `switchyard-crate` bomb (body colour `#FFD27A`) waiting to land. A review corrected this sentence.

**Checks run.** `npx vitest run src/game/phaser/fx src/ui/home src/art` (283 passed), `npx tsc -b` and `npx oxlint src/game/phaser/fx`: clean. `npm run verify`, the mutation diff, the full browser suite and the benchmark were not run.
