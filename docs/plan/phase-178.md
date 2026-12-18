# Phase 178: Switchyard Look

> Part of [plan V61](../plan-v61.md). [The implementation plan](../../implementation-plan.md) is the authority for how to work; plan V61 is the authority for what this phase builds. Decisions cited as `DC-V61-n` are in that file. The design is in plan V61's "Look" table.

### Step 178.1 - Backdrop And Enemy Looks

Status: pending. Dependencies: 177.2.

**Implementation prompt**

Give Switchyard its own look, following the art direction in plan V61's "Confirmed Design" and its "Lessons From Foundry".

- `app/src/game/phaser/fx/backdrop/layout.ts`: add the theme `switchyard` to `ThemeId`, `THEME_BY_ARCHETYPE`, `themePalettes` and `generators`. Draw the rails, sleepers and pulsing lights outside the arena only, because the floor hides what lies beneath it. Use the seeded random source the other generators use, the existing `pulse` animation, and nothing that moves when `still` is set.
- `app/src/game/phaser/fx/decor/draw-looks.ts`, `looks.ts` and `palette.ts`: add the looks `shunter`, `signal` and `wagon`, drawn inside each hull. The hidden post needs no drawing.

A backdrop or body colour may not equal a shot colour or fall in the reserved enemy range; move it one step if a test rejects it and record the change in plan V61's "Look" table. Shots must stay the most readable thing on the floor. If a shot is hard to see in the screenshots, make its body paler rather than its outline thicker.

**Focused checks:** extend `layout.test.ts`, `draw-looks.test.ts` and `looks.test.ts` first: every backdrop mark lies outside the arena, nothing is drawn outside a hull, the lamp has no filled mark alone at its centre, the theme is the same for the same seed, and it is still under reduced motion. Run those files, the home and art tests and `npx tsc -b`. Retake the four screenshots with `?effects=full`, which the headless renderer needs to draw the backdrop, and add one of the home card.

**Acceptance:** Switchyard uses no fallback look or backdrop, the existing colour and reduced-motion tests pass with it included, and the new screenshots exist for the owner.
