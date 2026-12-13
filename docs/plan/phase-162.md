# Phase 162: Three Home Screen Design Systems

> Step prompts and execution records for phase 162 of [plan V57](../plan-v57.md), whose general sections stay the authority for how to work; [the implementation plan](../../implementation-plan.md) covers the reusable process. Read only this introduction and the requested step: grep `^### Step 162.` and read that section. When every step here is complete, move this file to `docs/plan-archive/phase-162.md` and replace the plan's step lines with one-sentence outcomes.

The three steps are independent. Run them as three parallel agents on Opus (DC-V57-13), one per step, each briefed as a UX/UI designer for games, each told to load the `frontend-design:frontend-design` skill first, and each given the repository root from `git rev-parse --show-toplevel`. Give no agent another agent's output: the designs must differ (DC-V57-10).

Every step shares these requirements, from plan V57's Confirmed Design:

- Two screens, each an HTML file and a 1920 by 1080 PNG captured from it with the Playwright already installed in `app/`: `home` and `system` (DC-V57-4, DC-V57-5, DC-V57-11). The system sheet shows the palette, type, buttons, the Discord call to action and a sample panel, and states whether and how the design shows the per-fight preview (DC-V57-6).
- Playing is the primary action. Joining Discord is the second: just behind playing, and also a floating button drawn in the design's own style (DC-V57-10, DC-V57-16). The invite link comes from `app/src/ui/DiscordLink.tsx`; the wording from `app/src/ui/DiscordCard.tsx` may be rewritten in the design's voice.
- It reads as a game: no navigation bar, no scrolling, no footer of links; everything fits one frame. It avoids the generic look that plan V57 excludes (cream or beige with a serif and a terracotta accent, rounded-card grids, a SaaS hero, frosted glass on a dark gradient).
- Real content: the six encounters and their names, from `app/src/ui/home/bossCards.ts`, `app/src/ui/home/bossEmblems.ts` and the encounter data under `app/src/game/data/`. New emblems may be drawn (DC-V57-8).
- Art direction (DC-V57-9): no eyes or faces; nothing sharp, solid or beam-like outside an enemy's hull; small emblems; a sober adult tone, no mascot or cute wording.
- Self-contained (DC-V57-12, DC-V57-14): fonts under free licences stored in `fonts/` with their licence files; no `http:` or `https:` reference except the Discord invite `href`; the HTML, CSS, SVG and fonts are kept beside the PNGs.
- Nothing under `app/` changes, and no script is added (DC-V57-1).

### Step 162.1 - Ink Dojo - Training First

Status: pending. Dependencies: none. Critic FAIL after two fix rounds (2026-12-13): the Challenge plaque in `ink-dojo/home.html` (lines 208-211) shows "Killer Bee Queen drill", "Patience" and "Celestial" instead of the app's names "Killer Bee Queen", "Shatters: Patience" and "O3: Celestial".

**Implementation prompt**

Design the **Ink Dojo** design system and its home screen for the **Training first** scenario (DC-V57-15): today's arrangement, where the training arenas are the main focus and Challenge is a secondary entry. The world is a brush-ink training hall: ink strokes, paper, red seals, calligraphic rhythm. Steer away from the excluded cream-and-terracotta look: choose a paper tone, ink and seal colour that read as a game screen, for example dyed or dark paper. The six encounters are the hall's training stations and are the dominant choice; Challenge is visible but smaller; Discord is second to playing and has a floating seal-style button. Write `docs/design/home-v57/ink-dojo/home.html`, `system.html`, their CSS, any SVG and `fonts/` with licences, then capture `home.png` and `system.png` at 1920 by 1080 from `app/` with `npx playwright screenshot --viewport-size="1920,1080"`.

**Focused checks:** both PNGs exist and are 1920 by 1080; a grep finds no `http:` or `https:` in the folder's HTML and CSS except the Discord invite `href`; every font file has a licence file; nothing under `app/` changed (`git status -- app` is clean).

**Acceptance:** the shared requirements above hold; Training's six stations are the dominant element and Challenge is clearly secondary; Discord reads as the second action and has a floating button; the system sheet covers palette, type, buttons, the Discord call to action, a sample panel and the preview decision.

**Execution record (2026-12-13).** Made by an Opus design agent in parallel with 162.2 and 162.3. Files: `home.html`, `system.html`, `ink-dojo.css`, `system.css`, `home.png`, `system.png` and `fonts/` (Potta One, Yuji Syuku, Zen Kaku Gothic Antique; SIL OFL 1.1, one licence file per family, from the `@fontsource` packages). Drawings are inline SVG. The wall is indigo-dyed cloth; the six stations are hanging scrolls on a rail, the chosen one lowered and lit in its accent with a red Paladin seal. Challenge is a smaller dark plaque (Easy, Normal, Hard tablets and the six fights in order). Playing is a vermilion brush-stroke "Begin training" button; an outlined Discord button sits under it and a vermilion Discord seal floats top right. Preview: kept for the chosen station only, as an ink sketch tile in the bottom band. Best times on the scrolls are sample values. Checks run by the orchestrator: both PNGs 1920 by 1080; the only `http(s)` references are the Discord invite `href`s; `git status -- app` clean. The licence `.txt` files keep their upstream URLs unaltered.

### Step 162.2 - Card Table - Challenge First

Status: complete. Dependencies: none.

**Implementation prompt**

Design the **Card Table** design system and its home screen for the **Challenge first** scenario (DC-V57-15): Challenge is the main focus and Training is a separate screen reached from the home screen by one clear but secondary control. The world is a card table: encounters are cards dealt on felt, a playlist is a spread of cards to play in order (plan V54's playlists, from `app/src/ui/ChallengeScreen.tsx` and the playlist data it loads), with the difficulty and the furthest entry reached readable on the spread. Discord is second to playing and has a floating card- or chip-style button. Write `docs/design/home-v57/card-table/home.html`, `system.html`, their CSS, any SVG and `fonts/` with licences, then capture `home.png` and `system.png` at 1920 by 1080 from `app/` with `npx playwright screenshot --viewport-size="1920,1080"`.

**Focused checks:** both PNGs exist and are 1920 by 1080; a grep finds no `http:` or `https:` in the folder's HTML and CSS except the Discord invite `href`; every font file has a licence file; nothing under `app/` changed.

**Acceptance:** the shared requirements above hold; a playlist and its start control are the dominant element and Training is reachable but secondary; Discord reads as the second action and has a floating button; the system sheet covers palette, type, buttons, the Discord call to action, a sample panel and the preview decision.

**Execution record (2026-12-13).** Made by an Opus design agent in parallel with 162.1 and 162.3. Files: `home.html`, `system.html`, `table.css` (shared tokens and components), `home.css`, `system.css`, `home.png`, `system.png` and `fonts/` (Big Shoulders Display, Barlow Semi Condensed; SIL OFL 1.1, one licence file per family, from the `@fontsource` packages). Emblems are inline SVG symbols. Green felt under one overhead lamp; the Normal playlist's six cards are fanned in order with corner numbers, cleared cards carry brass seals, and the Paladin shield token sits on card 3, the furthest reached ("Furthest: 3 of 6"). Difficulty is three chip stacks. A gold "Start run" button dominates; a Discord box sits beside it and a Discord chip floats at bottom right. Training is a face-down deck top right with "Open training (T)". Preview: not shown on this home screen; it stays in Training. The per-card goals are the app's own goal texts for the Normal playlist (from `app/src/ui/challenge/goal.ts`). Review fix (2026-12-13): goal texts corrected to the app's. Checks run by the orchestrator: both PNGs 1920 by 1080; the only `http(s)` references are the Discord invite `href`s; `git status -- app` clean.

### Step 162.3 - Living Diorama - Both Combined

Status: complete. Dependencies: none.

**Implementation prompt**

Design the **Living Diorama** design system and its home screen for the **Both combined** scenario (DC-V57-15): Training and Challenge are equal choices on the home screen. The canvas fills 100% of the 1920 by 1080 frame and every control lives inside the game world (DC-V57-7): a small top-down world the player's avatar walks through, with a training hall and a challenge tower as the two destinations and an in-world Discord spot such as a campfire or a tavern board. Labels and prompts are in-world (signposts, banners, ground markings), not web panels. Discord still has a floating button that stays on screen, drawn as part of the world, for example a banner (DC-V57-16). Draw the world with HTML, CSS and SVG, in a pixel or other game-world style the agent chooses. Write `docs/design/home-v57/living-diorama/home.html`, `system.html`, their CSS, any SVG and `fonts/` with licences, then capture `home.png` and `system.png` at 1920 by 1080 from `app/` with `npx playwright screenshot --viewport-size="1920,1080"`.

**Focused checks:** both PNGs exist and are 1920 by 1080; a grep finds no `http:` or `https:` in the folder's HTML and CSS except the Discord invite `href`; every font file has a licence file; nothing under `app/` changed.

**Acceptance:** the shared requirements above hold; the home screen is one full-frame game world with no web-style panel; Training and Challenge have equal weight; Discord reads as the second action and has a floating in-world button; the system sheet covers palette, type, buttons, the Discord call to action, a sample panel and the preview decision.

**Execution record (2026-12-13).** Made by an Opus design agent in parallel with 162.1 and 162.2. Files: `home.html`, `system.html`, `diorama.css`, `home-world.svg`, `system-world.svg`, `home.png`, `system.png` and `fonts/` (Jacquard 12 for the title, Jersey 15 for the rest; SIL OFL 1.1, one licence file per family, from the `@fontsource` packages). A top-down pixel clearing at night is a static SVG (`home-world.svg`, `system-world.svg`) drawn at 480 by 270 world units and shown at 1920 by 1080; an SVG filter in each file samples one screen pixel per world pixel and grows it to a 4 by 4 block, so every world pixel is four screen pixels. Review fix (2026-12-13): `world.js` removed; the world is static SVG, per the step's HTML, CSS and SVG rule. The training hall (six doors with accent banners and new 7 by 7 emblems) and the challenge tower (Easy, Normal and Hard gates with 1, 2 and 3 lamps) are mirrored on either side of the Paladin token, with walk prompts A (hall), D (tower) and S (campfire). Discord is a campfire notice board plus an indigo banner fixed top right; its glyph is a speech bubble, not the Discord logo. Preview: kept in the world as a scrying pool that plays the pattern of the fight behind the faced door, else the last fight. The best time on the sample panel is placeholder data. Checks run by the orchestrator: both PNGs 1920 by 1080; the only `http(s)` references are the Discord invite `href`s; `git status -- app` clean.
