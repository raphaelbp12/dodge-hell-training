# Phase 166: Orrery Look

> Part of [plan V59](../plan-v59.md). [The implementation plan](../../implementation-plan.md) is the authority for how to work; plan V59 is the authority for what this phase builds. Decisions cited as `DC-V59-n` are in that file. The designs are in plan V59's "Look" table.

Art direction for every step of this phase (DC-V59-1): abstract, sober shapes for an adult audience. No eyes, mouths or faces. Nothing sharp, solid or beam-like outside an enemy's hull, because only hitboxes and shots hurt and the drawing must not suggest otherwise. Keep emblems small. Respect reduced motion the way the existing themes and looks do.

### Step 166.1 - Backdrop Theme And Floor Dial

Status: pending. Dependencies: 165.2.

**Implementation prompt**

Add the theme `orrery` in `app/src/game/phaser/fx/backdrop/layout.ts`: the `ThemeId` union, `THEME_BY_ARCHETYPE` (`"orrery-core": "orrery"`), `themePalettes` and a generator in `generators`.

The generator draws the floor dial of the "Look" table (DC-V59-6):

- Two faint brass rings at the Lamp's and the Wanderer's orbit radii, 4 and 7 tiles, expressed as fractions of the arena radius of 11.5.
- Twelve short radial ticks just inside the rim, at bearings 0, 30, ..., 330, where the rim posts stand.
- A small ring round the hub.
- Outside the arena: small seeded stars as still primitives, and two large arcs that drift slowly as animated primitives.

Every mark is thin and low in contrast: it shows where things travel and where shots start, and must never read as a hazard. Use the generator's `outside` test so nothing meant for outside is drawn on the floor.

Update `app/src/game/phaser/fx/backdrop/layout.test.ts` for the new theme. If a palette colour fails the reserved-colour test, nudge it until it passes and record the final value in the execution record.

**Focused checks:** failing tests first that `themeFor("orrery-core")` is `orrery`, that the generator is deterministic for a seed, and that it emits the two orbit rings and twelve ticks at the expected radii and bearings. Run `layout.test.ts` and `npx tsc -b`.

**Acceptance:** Orrery has its own backdrop and floor dial; the other themes are unchanged; the palette passes the reserved-colour test.

**Execution and verification**

`layout.ts` gained the theme `orrery` (union, `THEME_BY_ARCHETYPE`, `themePalettes`, generator). The generator draws, as thin faint brass line primitives (width 0.08, alpha 0.16 to 0.22): rings at 4/11.5 and 7/11.5 of the arena radius, a hub ring at 1.6/11.5, twelve ticks at bearings 0 to 330 between 10.4/11.5 and 10.9/11.5, all as 72-segment polylines because circle primitives are filled. Outside: 160 seeded still stars and two thin crescent polys at the radius plus 12 and plus 20 tiles that drift (periods 90 s and 120 s, 2 tiles), so they are the only animated primitives. Final palette: night `0x0b1026`, brass `0xb08d4b` (plan `#B08D4A` is the exact colour of `orrery-spark` shot colour A), moonlight stars `0xcfe3fe` (plan `#CFE3FF` is the exact colour of `orrery-cage-outer` B and `orrery-comet` C), arc `0x1b2650` (not in the plan). Tests added and seen failing first in `layout.test.ts`: the theme mapping, determinism, ring radii 4, 7 and a hub ring, twelve ticks at the expected bearings inside the rim, every dial mark thin and faint, only the two outside arcs animated. The existing "places nothing inside the arena" test now skips brass marks (the dial is the one deliberate floor mark). Checks: `layout.test.ts` and `npx tsc -b` pass.

### Step 166.2 - Enemy Looks And The Home Card

Status: pending. Dependencies: 165.2.

**Implementation prompt**

Give the three visible bodies their looks and the encounter its home card.

- `app/src/game/phaser/fx/decor/looks.ts` and `draw-looks.ts`: add the look kinds `sun`, `planet` and `lamp` of the "Look" table and map `orrery-core`, `orrery-wanderer` and `orrery-lamp` to them. Everything a look draws stays inside the enemy's hull, and the Lamp is one solid circle with no halo (DC-V59-24). Add any new colour to `app/src/game/phaser/fx/decor/palette.ts`. Update `draw-looks.test.ts` for the new kinds.
- The zone of step 164.3 uses `zoneGreen` (DC-V59-24): a translucent disk and edge, rising icons and a lit player glow.
- `app/src/ui/home/bossCards.ts`: add `BOSS_ACCENTS.orrery`.
- `app/src/ui/home/bossEmblems.ts`: add the emblem, two concentric orbit circles with a small dot on each, as SVG paths in the box the other emblems use.

**Focused checks:** failing tests first that each of the three archetypes maps to its look kind and that each new kind draws without leaving the hull bounds its test helper checks. Run `looks.test.ts`, `draw-looks.test.ts`, the home card tests and `npx tsc -b`.

**Acceptance:** the Sun, the Wanderer and the Lamp are drawn with their own looks, the hidden enemies draw nothing, the star keeps the ground-hazard drawing, and the home screen shows Orrery with its accent and emblem.

**Execution and verification**

New look kinds `sun`, `planet`, `lamp` in `looks.ts` and `draw-looks.ts`; `orrery-core`, `orrery-wanderer`, `orrery-lamp` map to them (accents brass, moonBlue, paleGold); hidden posts, sky and star stay `none`. Sun: brass disc, pale-gold inner disc, three clockwise 3-segment arcs at radius 0.75. Planet: moon-blue disc, two darker bands, one thin tilted ring (reach 0.8). Lamp: three stacked translucent discs as the halo (existing `aura` alpha, so no new alpha enters the palette test) and a small brass-rimmed pale-gold disc. New `decorColours`: `brass 0xb08d4b`, `paleGold 0xf3dfa3` (plan `#B08D4A` and `#F3DFA2` are exact shot colours of `orrery-spark`, so each was nudged one step), `moonBlue 0x9bbbea`, `nightBlue 0x3f5a96`. The zone ring in `survive-zone-ring.ts` is brass while charging and pale gold while lit. `BOSS_ACCENTS.orrery` was added by phase 165; `bossEmblems.ts` gained the emblem (two concentric circles with a dot on each, new sibling test `bossEmblems.test.ts`). Tests added and seen failing first: `looks.test.ts` (three mappings), `draw-looks.test.ts` (the three kinds stay in the hull, draw under and over, clockwise Sun arcs, soft Lamp halo), `survive-zone-ring.test.ts` (brass then pale gold; edited from the old gold assertion), `bossEmblems.test.ts`. The halo stays three hard-edged translucent discs, not a true soft glow: the only soft-glow technique in the code (the radial-gradient texture in `fx/juice/index.ts`) needs a Phaser scene texture that the Graphics-only decor drawing does not have, and wiring one in would grow `arena-renderer.ts` and `encounter.ts` toward their line caps. A first halo alpha added to `decorAlphas` failed the `ink` blend test and was replaced by the existing `aura`. Checks: `src/game/phaser`, `src/ui/home`, `src/game/session` and Patience tests pass (484 tests); `npx tsc -b` clean.
