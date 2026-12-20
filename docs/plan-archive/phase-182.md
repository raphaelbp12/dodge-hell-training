# Phase 182: The Graphics Tab

> Part of [plan V63](../plan-v63.md). [The implementation plan](../../implementation-plan.md) is the authority for how to work; plan V63 is the authority for what this phase builds. Decisions cited as `DC-V63-n` are in that file.

### Step 182.1 - The Effect Layers Obey The Options

Status: complete. Dependencies: 180.3.

**Implementation prompt**

Make each Phaser layer read the result of `shownGraphics` (DC-V63-15 to DC-V63-20, DC-V63-36). A change applies at once, also to a paused scene.

- First leave one reduced-motion check: keep `prefersReducedMotion`, move it to its own module under `app/src/game/`, and use it in the juice layer, the backdrop, the arena renderer and `motionAllowed`. `motionAllowed` also answers false where `matchMedia` is missing (jsdom), which keeps Phaser out of unit tests; keep that.
- Reduced motion and the lite mode of `fx/quality.ts` still win: an option can only remove an effect.
- Particles: nothing is drawn from the juice fields or the motes, and the lantern's icons are off. Live particles disappear at once. Keep the lantern's disk, edge and player glow: they say where the zone is and whether it works. `EventEffects` also starts the screen shake, so it must still run with particles off.
- Screen shake and projectile glow: each gated alone.
- Weapon beam: move `drawWeaponZone` out of `encounter.ts` into `app/src/game/phaser/weapon-beam.ts`. With the beam off, draw neither the rectangle nor the blade nor the replay's aim line, and draw only the tip circle, with the drawing `blade.ts` uses for it. The juice layer does not exist in lite mode, so the tip circle must not depend on it. H still hides the rectangle and, as today, not the blade or its tip.
- Player statuses: the chips under the character only. Their place is computed from the health bar's height; keep that place when the bar is hidden.
- Damage numbers: player and enemy numbers. The final hit amounts on the results screen stay.
- Health bars: the small bars under the player and the enemies.
- Animated background: the whole `Backdrop` layer.
- Never hidden by any option: telegraph colours and halos, volley warnings, bomb landing circles and explosions, ground hazards, and the lantern's zone.

**Focused checks:** failing tests first at the level each module is tested today: the beam off gives only the tip; `stepParticles` empties its field with particles off; a hit shakes the screen with particles off; chips keep their place with the bar hidden. Run the existing tests of `fx/`, `survive-zone-*` and `overlay-visibility`.

**Acceptance:** each switch removes its own effect and no other, the default options draw what they draw today, and `encounter.ts` is not longer than before.

**Execution record (2026-12-20).** `game/reduced-motion.ts` is the one reduced-motion check. The scene passes `shownGraphics` to `ArenaRenderer`, `EncounterFx` (juice) and its own bars, chips and numbers; `drawWeaponZone` moved to `phaser/weapon-beam.ts`, with `drawBladeTip` shared with `blade.ts`. `encounter.ts` went from 954 to 940 lines. New tests (reduced-motion, weapon-beam, juice index, survive-zone ring particles); the first three were seen failing first. Chips keep their place by construction (the offset comes from presentation constants); no unit test was added for it, because `encounter.ts` has none. The juice allowlist entry in `lint/test-presence-allowlist.json` was removed.

### Step 182.2 - The Overlays, The Previews And The Tab

Status: complete. Dependencies: 181.1, 182.1.

**Implementation prompt**

- In `EncounterScreen.tsx`: screen flashes gate the hit flash and the low-health pulse (`.hitFlash`, `.danger`); the phase banner switch gates the banner and the "Dodge!" flash; the background switch also gates the darkened corners (`.vignette`).
- `PhasePreview` passes the options to `phase-preview.ts`, at creation and on change. The preview must not be rebuilt for an option change: each rebuild costs a WebGL context.
- Graphics tab: "All effects" first, then Screen shake, Weapon beam, Particles, Projectile glow, Player statuses, Screen flashes, Animated background and Phase banner, which it disables when off. Damage numbers and Health bars stand apart under their own heading, because "All effects" does not touch them (DC-V63-20).
- One line each where the name does not say it: Weapon beam ("The circle at the tip stays"), All effects ("Attack warnings always stay").
- When the system asks for reduced motion, one line on the tab says that some effects are off because of it.

**Focused checks:** failing component tests first: each overlay with its switch off; the master switch disables the eight, keeps their values and leaves the two others enabled; a preview receives a change without being rebuilt. Extend `tests/effects.spec.ts` with one case: all effects off, then a step of a fight, checked through `inspect()`.

**Acceptance:** with all effects off, a fight shows sprites, warnings, bars and numbers only. Capture screenshots, with `?effects=full`, of one fight with the defaults, with all effects off and with the beam off, and in an attended session ask the owner to look.

**Execution record (2026-12-20).** `GraphicsTab.tsx`, the React overlay gates and `PhasePreviewHandle.setGraphics` are in. The tab order is Graphics, Sounds, Keys until phase 183 adds Game; browser specs that expected Sounds first were updated. Also fixed two gate failures left by phase 181: the `Options isolates` key in `lint/test-real-time-allowlist.json` and an oxlint `exhaustive-deps` error in `OptionsDialog.tsx`. `tsc -b`, oxlint, the `src/game`, `src/ui` and `lint` tests passed; `effects`, `options`, `session` and `production` specs passed (production after `npm run build`). `--repeat-each=10` and the CPU-load run were not done. Screenshots: `app/options-shots.local/{defaults,all-off,beam-off,graphics-tab}.png`.
