# Plan V57: Home Screen Redesign Exploration - Three Scenarios, Three Design Systems

Phase 162. [The implementation plan](../implementation-plan.md) is the reusable process and the authority for how to work. This file is the authority for what this phase builds and why. It is not authorization to implement it by itself.

Plan V54 added Challenge mode beside Training, behind a mode switch on today's home screen. The user wants the game's front door to feel like a game, not a web page or an app, and wants to compare three ways of arranging Training and Challenge before anything is built. This plan produces design mockups only: three distinct design systems, each paired with one scenario, as images and their HTML source under `docs/design/home-v57/`. Nothing under `app/` changes. Building the chosen design is a later plan (deferred item D80).

## Sources And Decision Authority

- [The implementation plan](../implementation-plan.md): reusable process.
- [Plan V54](plan-v54.md): the Training and Challenge modes, playlists and the current Challenge screen the scenarios rearrange.
- The user's brainstorm request and answers to questions 1-16 (2026-12-13).
- The user's standing art direction (2026-12-12): an adult audience; no eyes or faces; nothing sharp, solid or beam-like outside an enemy's hull; small emblems.
- The current home screen, for real content: `app/src/ui/home/` (boss cards, emblems, title), `app/src/ui/DiscordCard.tsx` and `app/src/ui/DiscordLink.tsx` (Discord wording and link), `app/src/ui/ChallengeScreen.tsx` (playlists).

If this file and the user's later feedback on the mockups disagree, stop and ask.

## Completed Baseline

| Plan | Phases | Contents |
| ---- | ------ | -------- |
| [V54](plan-v54.md) | 156-159 | Challenge mode: playlists, difficulties, a survive goal and the Training / Challenge switch on the home screen. |
| [V56](plan-v56.md) | 161 | Drafted. The most recent plan; unrelated to this one. |

The home screen on `main` (28ca0d6) shows the title, the boss cards with their fight previews, the Discord card and the Training / Challenge switch.

## Confirmed Design

Stated as a delta against the current game:

- A new folder `docs/design/home-v57/` holds three design systems, one folder each: `ink-dojo/`, `card-table/` and `living-diorama/`.
- Each design system is paired with one scenario:
  - **Ink Dojo - Training first (today's arrangement).** The training arenas are the main focus; Challenge is secondary. A brush-ink training hall: paper, ink, red seals.
  - **Card Table - Challenge first.** Challenge is the main focus; Training is a separate screen reached from it. Encounters are cards dealt on felt; playlists are card spreads.
  - **Living Diorama - Both combined.** The home screen offers Training and Challenge as equal choices. The canvas fills 100% of the screen and every control lives inside the game world: the player walks to a training hall or a challenge tower; Discord is an in-world spot such as a campfire or a tavern board.
- Each folder holds two screens, each as an HTML file and its 1920 by 1080 PNG: `home` (the scenario's home screen) and `system` (one sheet showing the palette, type, buttons, the Discord call to action and a sample panel).
- Playing is the primary action on every home screen. Joining Discord is the second: visually just behind playing, and also present as a floating button styled for the design (for example an ink seal, a card or chip, or a banner that stays on screen), in addition to any other Discord spot.
- The three designs are very different from each other and read as a game, not a web page or an app: no navigation bar, no scrolling, no footer of links; everything fits one 1920 by 1080 frame.
- None of the three uses the generic "Claude UI" look: no warm cream or beige background with a serif and a terracotta or orange accent, no grid of rounded cards, no SaaS hero section, no frosted-glass panels on a dark gradient.
- Content is real: the six encounters, their names and Discord wording come from the current app. New emblems may be drawn for the mockups.
- The per-fight preview is optional: each design decides whether and how to show it, and its system sheet says which.
- Every design follows the standing art direction.
- The mockups are self-contained: fonts are stored next to them under free licences, and the HTML loads nothing from the network.

## Recorded User Decisions - 2026-12-13

- **DC-V57-1. Mockups only.** This plan produces design mockups and changes nothing under `app/`. Building the chosen design is a later plan. (Question 1a.)
- **DC-V57-2. A plan phase, not this session.** The images are made by running phase 162 with `/implement-phase 162`, not during the brainstorm. (Question 2a.)
- **DC-V57-3. Three sets.** Three design systems, each paired with one scenario, not every style on every scenario. (Question 3b.)
- **DC-V57-4. Home screen only.** Each scenario is shown on its home screen; the screens behind it (encounter select, playlist list) are not mocked. (Question 4a.)
- **DC-V57-5. A system sheet per design.** Each design folder also holds one system image: palette, type, buttons, the Discord call to action and a sample panel. (Question 5a.)
- **DC-V57-6. Preview optional.** Each design decides whether and how to show the per-fight preview; it may drop it. (Question 6b.)
- **DC-V57-7. One full-canvas design.** At least one design uses a 100% canvas with every control in the game world; DC-V57-15 makes it Living Diorama. (Question 7a.)
- **DC-V57-8. Real content, new emblems allowed.** The six real encounters, their names and Discord wording; the designer may draw new emblems for the mockups. (Question 8a and the user's note.)
- **DC-V57-9. Art direction binds.** No eyes or faces, nothing sharp outside a hull, small emblems, a sober adult tone. (Question 9a.)
- **DC-V57-10. Three named directions, plus a floating Discord button.** Ink Dojo, Card Table and Living Diorama, as described in Confirmed Design; every design has a floating Discord call to action. (Question 10a and the user's note.)
- **DC-V57-11. HTML and CSS, screenshotted.** Mockups are HTML and CSS built with the `frontend-design` skill and captured at 1920 by 1080 with the Playwright already installed in `app/`. No image-generation tool. (Question 11a.)
- **DC-V57-12. Source committed.** Each folder keeps the PNGs and the HTML (and CSS, fonts and any SVG) that produced them. (Question 12b.)
- **DC-V57-13. Opus design agents in parallel.** One agent per design system, each on Opus, run in parallel, each briefed as a UX/UI designer for games. (Question 13a.)
- **DC-V57-14. Local fonts.** Font files under free licences are stored in each design folder with their licence file; no Google Fonts or other network link. (Question 14a.)
- **DC-V57-15. Pairing.** Ink Dojo with Training first, Card Table with Challenge first, Living Diorama with both combined. (Question 15a.)
- **DC-V57-16. Floating Discord everywhere.** All three designs, including the full-canvas one, have a floating Discord button drawn in the design's own style, alongside any other Discord spot. (Question 16a.)

## Architecture

No code. Documentation assets only:

```
docs/design/home-v57/
  ink-dojo/        home.html home.png system.html system.png fonts/ (+ css, svg)
  card-table/      home.html home.png system.html system.png fonts/ (+ css, svg)
  living-diorama/  home.html home.png system.html system.png fonts/ (+ css, svg)
```

A PNG is produced from its HTML from `app/` with the installed Playwright CLI, for example `npx playwright screenshot --viewport-size="1920,1080" <html file URL> <png path>`. No script is added to the repository.

## Approved Scope And Review Gates

In scope: DC-V57-1 through DC-V57-16.

Out of scope: any change under `app/`; building or prototyping a design in the game (D80); the screens behind the home screen; every style on every scenario; touch or mobile layouts; image-generation tools; network fonts or assets; a tuning UI.

Review gates:

- Only documentation changes, so `npm run verify` and the browser suite are skipped (AGENTS.md).
- Each PNG is 1920 by 1080 and matches its HTML (regenerated from it, not edited).
- No HTML or CSS file references `http:` or `https:` other than the Discord invite link in an `href`.
- Every font file has its licence file beside it.
- The three home PNGs, viewed side by side, are visibly different in palette, type and layout, and none matches the generic look excluded in Confirmed Design.
- The user reviews the six images before the phase is marked complete; their verdict is recorded in the phase file.
- No commit, push or later work without explicit authorization.

## Phase Index

| Phase | Title | Status | Dependencies |
| ----- | ----- | ------ | ------------ |
| 162 | Three Home Screen Design Systems | pending | none |

## Phase 162: Three Home Screen Design Systems

Status: pending. Dependencies: none. Step prompts in [phase 162](plan/phase-162.md).

- 162.1 Ink Dojo - Training First - pending: mockups made; three Challenge-plaque names still differ from the app's (critic FAIL after two fix rounds).
- 162.2 Card Table - Challenge First - complete: a Challenge-first card table with the Normal playlist fanned on felt, mockups and system sheet under `docs/design/home-v57/card-table/`.
- 162.3 Living Diorama - Both Combined - complete: a full-frame pixel world in static SVG with a training hall and a challenge tower, mockups and system sheet under `docs/design/home-v57/living-diorama/`.

The phase stays pending until step 162.1 passes and the user has reviewed the six images (plan V57 review gate).
