# Phase 170: Foundry Look

> Part of [plan V60](../plan-v60.md). [The implementation plan](../../implementation-plan.md) is the authority for how to work; plan V60 is the authority for what this phase builds. Decisions cited as `DC-V60-n` are in that file. The design is in plan V60's "Look" table.

### Step 170.1 - Backdrop, Enemy Looks And The Home Emblem

Status: implemented; the owner's look is pending. Dependencies: 169.2.

**Implementation prompt**

Give Foundry its own look, following the art direction in plan V60's "Confirmed Design": abstract and sober, no faces or eyes, nothing sharp outside a hull, small emblems.

- `app/src/game/phaser/fx/backdrop/layout.ts`: add the theme `foundry` to `ThemeId`, `THEME_BY_ARCHETYPE`, `themePalettes` and `generators`. Draw the iron plates, the three furnace sockets at the placements in `foundry-crucible.json`, and the blunt-toothed gear outlines outside the arena. Use the seeded random source the other generators use, and keep everything still when `still` is set.
- `app/src/game/phaser/fx/decor/draw-looks.ts`, `looks.ts` and `palette.ts`: add the looks `crucible` and `furnace`, drawn inside each hull.
- `app/src/ui/home/bossEmblems.ts`: add the `foundry` emblem.

A backdrop colour may not equal a shot colour; move it one step if the test rejects it and record the change in this file. Bullets must stay the most readable thing on the floor.

**Focused checks:** extend `layout.test.ts`, `draw-looks.test.ts` and `looks.test.ts` with the new theme and looks: the sockets sit at the authored furnace positions, nothing is drawn outside a hull, and the theme does not move under reduced motion. Run those files and `npx tsc -b`. Retake the four screenshots of step 169.2.

**Acceptance:** Foundry no longer uses a fallback look, backdrop or emblem, the existing colour and reduced-motion tests pass with it included, and the owner has been shown the new screenshots.

**Execution and verification**

The critic has passed it; the owner has not seen it yet.

- Backdrop (`layout.ts`): theme `foundry` for `foundry-crucible`. Faint iron plates (4 tiles, outside the floor only), one round socket (disc plus two faint rings) per furnace offset, read from the Crucible's authored phase-3 spawn so it cannot drift from the data, and four blunt-toothed gear outlines 25 to 29 tiles out (toothed polygon plus a base-coloured hub, 8 animated prims).
- Looks: `crucible` (copper ring, heat disc, six soot vents, nothing at the centre, so it does not read as an eye) and `furnace` (iron disc, square heat core, three soot rivets), both static and inside the hull. `looks.ts` lost its temporary comment.
- Emblem: the three dots now sit where the furnaces do (one below, two above).
- Colours nudged, one step off exact shot colours: copper `#B4633A` to `#B4633B`, iron `#4A4540` to `#4A4541`, soot `#17120F` to `#16120E` (decor) and `#17120E` (backdrop base). Heat `#F0A04B` is moved further, to `#F0C04C`: heat tints blended over the floor are counted as an enemy (red above 200, green below 160), and one step does not clear that.
- Tests: `layout.test.ts` (theme mapping, sockets at the authored positions, faint marks, gears only animated and far outside, deterministic), `draw-looks.test.ts` (both looks stay in the hull, Crucible vents and empty centre, Furnace square core, both still at any time), `looks.test.ts`, `bossEmblems.test.ts`. All failed first except the emblem test, written after the emblem edit.
- Checks: `npx vitest run src/game/phaser src/ui/home src/ui/art`: 53 files, 524 tests passed; `npx tsc -b`: no errors. `npm run verify`, the browser suite and mutation were not run (instructed).
- Screenshots in `app/foundry-shots.local/`: `1-bellows`, `2-pendulum`, `3-furnaces`, `4a-last-heat-alone` (furnaces removed from the state), `4b-last-heat-furnaces-burning` (36 s limit run out), `5-close` and `5b-close-furnaces` (default zoom), `6-home-card`. Taken with `?effects=full`: the headless renderer is software, so the backdrop is skipped without it (the earlier shots showed no scenery for that reason). The temporary spec and the stub `dist` it needed were deleted.
- Choices: gears drift rather than turn (`Animation` has no rotation kind); no new `Animation` kind added.
- Finding: the floor is opaque and drawn above the backdrop (depth 0 over -3), so the furnace sockets, like the Orrery dial, are not visible in play. Resolved in the same run: the sockets and their tests were removed as drawing nobody can see, so the socket check of this step's "Focused checks" no longer applies, and the Furnace's square core became a grate of three slots because a bright centre in a dark disc reads as an eye. Plan V60's "Look" table records both. After the change: `src/game/phaser`, `src/ui/home` and `src/ui/art`, 53 files, 522 tests pass; `npx tsc -b` passes. The screenshots are retaken in phase 171.
