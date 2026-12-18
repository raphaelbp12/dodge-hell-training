# Phase 170: Foundry Look

> Part of [plan V60](../plan-v60.md). [The implementation plan](../../implementation-plan.md) is the authority for how to work; plan V60 is the authority for what this phase builds. Decisions cited as `DC-V60-n` are in that file. The design is in plan V60's "Look" table.

### Step 170.1 - Backdrop, Enemy Looks And The Home Emblem

Status: pending. Dependencies: 169.2.

**Implementation prompt**

Give Foundry its own look, following the art direction in plan V60's "Confirmed Design": abstract and sober, no faces or eyes, nothing sharp outside a hull, small emblems.

- `app/src/game/phaser/fx/backdrop/layout.ts`: add the theme `foundry` to `ThemeId`, `THEME_BY_ARCHETYPE`, `themePalettes` and `generators`. Draw the iron plates, the three furnace sockets at the placements in `foundry-crucible.json`, and the blunt-toothed gear outlines outside the arena. Use the seeded random source the other generators use, and keep everything still when `still` is set.
- `app/src/game/phaser/fx/decor/draw-looks.ts`, `looks.ts` and `palette.ts`: add the looks `crucible` and `furnace`, drawn inside each hull.
- `app/src/ui/home/bossEmblems.ts`: add the `foundry` emblem.

A backdrop colour may not equal a shot colour; move it one step if the test rejects it and record the change in this file. Bullets must stay the most readable thing on the floor.

**Focused checks:** extend `layout.test.ts`, `draw-looks.test.ts` and `looks.test.ts` with the new theme and looks: the sockets sit at the authored furnace positions, nothing is drawn outside a hull, and the theme does not move under reduced motion. Run those files and `npx tsc -b`. Retake the four screenshots of step 169.2.

**Acceptance:** Foundry no longer uses a fallback look, backdrop or emblem, the existing colour and reduced-motion tests pass with it included, and the owner has been shown the new screenshots.
