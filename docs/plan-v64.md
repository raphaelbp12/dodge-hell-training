# Plan V64: Open On Training, With A Tab Tour Bar

Phase 187. [The implementation plan](../implementation-plan.md) is the reusable process and the authority for how to work. This file is the authority for what this phase builds and why. It is not authorization to implement it by itself.

The game opens on the Training page instead of Challenge. So that players still find the other pages, a bar below the top bar explains Challenge, Replays and Training in turn, with an arrow that points at the tab it is explaining.

## Sources And Decision Authority

- [The implementation plan](../implementation-plan.md): reusable process.
- The owner's request of 2026-12-20 and two rounds of questions answered the same day. Every `DC-V64` below is an owner decision, except those marked "derived", which follow from one or from an existing bound and are named as such so the owner can overturn them.
- `AGENTS.md`, Git and deployment: a change to what a player sees updates the itch.io description in the same change.

If this file and a recorded decision of an earlier plan disagree, stop and ask; in an orchestrated run, mark the step `blocked`.

## Completed Baseline

The predecessor is [plan V63](plan-v63.md) (phases 180-186, complete). What the code does today, checked on 2026-12-20 at commit 78962d7:

- `App.tsx` opens Challenge unless the URL holds `?encounter=` or a drill, in which case it opens Training.
- The Options dialog already opens once per page load unless the player ticked "Do not open this dialog on startup" (DC-V63-4).
- The header is sticky and holds the logo, the four page tabs (`data-page` attributes), Options and Discord. `tests/home.spec.ts` bounds it to 64 px at 1024 px wide, and bounds the Challenge landing inside the 1280 x 650 itch.io overlay.

## Confirmed Design

Carried forward unchanged: the Options dialog and its startup rule; the four page tabs and their names; no header or bar during a fight or a replay; no gameplay data, rules version or fingerprint changes.

Added by this plan: Training as the opening page, and the tour bar.

## Recorded User Decisions - 2026-12-20

- **DC-V64-1. Opening page.** The game opens on Training on every load, whatever the URL holds.
- **DC-V64-2. Options dialog unchanged.** It opens by DC-V63-4, and a player who turned that off keeps it off. No options code changes.
- **DC-V64-3. Where the bar shows.** Below the header on every menu page (Challenge, Training, Replays, Help), never during a fight or a replay.
- **DC-V64-4. What it explains.** Challenge, then Replays, then Training, then Challenge again. Every page rotates all three, including the page the player is on. Help is not explained.
- **DC-V64-5. Text.**
  - Challenge: "Try to beat yourself in the Challenges."
  - Replays: "Watch your best runs and share them with friends."
  - Training: "Practise as much as you want: pick the phases and loop them."
- **DC-V64-6. Timing and lifetime.** Each message stays 5 seconds. The rotation loops for as long as the bar shows. There is no close button and nothing is stored.
- **DC-V64-7. Pointer.** A small arrow under the explained tab that slides to the next one. No mouse-cursor imitation and no imitated click.
- **DC-V64-8. Dialog open.** The rotation does not wait for the Options dialog; it runs behind it.
- **DC-V64-9. Clickable text.** Clicking the message opens the tab it explains, exactly as the tab button does.
- **DC-V64-10. Pause and reduced motion.** The rotation pauses while the pointer or keyboard focus is on the bar. With the system's reduced-motion setting the arrow jumps instead of sliding.
- **DC-V64-11. Store page.** The itch.io description changes in the same pull request.
- **DC-V64-12. Placement (derived).** The bar is outside the sticky header and scrolls away with the page, so the header keeps its 64 px bound. The message stays at one place while the arrow moves.
- **DC-V64-13. Restart (derived).** A tab switch does not restart the rotation. Leaving a fight starts it again at Challenge. After a pause the current message gets a full 5 seconds.
- **DC-V64-14. Changelog (derived).** One entry in player language, as for earlier player-visible plans.
- **DC-V64-15. Design.** Chosen by the owner from animated mockups on 2026-12-20 (variant "4D F2"):
  - A 36 px bar on the page background.
  - The arrow of DC-V64-7 is the head of a 2 px dashed L-shaped trail with a 12 px rounded corner, which runs from under the explained tab down and across to the message.
  - Arrow, trail and message are `--smoke` grey. The message uses the body font (not the display font), 17 px, weight 600.
  - A 2 px `--honey` line under the message fills from nothing to the message's width over the message's 5 seconds. It is the only honey in the bar.
  - The message starts 70 px to the right of the centre of the Replays tab, the rightmost one explained, so the trail never runs through the text. Arrow and trail move and stretch over 0.5 s.
- **DC-V64-16. Line and narrow windows (derived).** While the rotation is paused the line stops, and on resume it starts again from empty. With reduced motion the line is not drawn. A window too narrow for the message clips it and never scrolls the page sideways.

## Architecture

One new component, `ui/PageTour.tsx` with `PageTour.module.css`. It owns its message list and its timer, so a change of message re-renders only the bar. `App.tsx` renders it after the header under the same "not in a fight" condition and passes it the function a tab button calls. It reads the arrow position from the real tab button (`[data-page]`), so no position is written down twice. No new stored data and no new data shape beyond the message list.

## Approved Scope And Review Gates

In scope: the opening page, the tour bar, the tests both break, the changelog and the itch.io description.

Gates:

- No gameplay data, rules version or fingerprint changes.
- The existing fit assertions in `tests/home.spec.ts` pass with unchanged numbers, on the Challenge page, with the bar present. If the bar does not fit, stop and ask.
- The owner looks at the bar (screenshot in an `app/*.local` folder, or the dev server) in step 187.2, before the final gates.
- After merge the owner pastes the itch.io description into the itch.io page.
- No benchmark: the simulation does not change.

## Added After The Plan - 2026-12-20

Requested and chosen by the owner from mockups after phase 187, delivered in the same pull request:

- **DC-V64-17. Card order.** The Moonlight Village cards lead the RotMG row, Kitsune Umi first; then Killer Bee Queen, Oryx 3, Patience and Crystal Worm.
- **DC-V64-18. Default encounter.** Kitsune Umi replaces the Killer Bee Queen. A `?phase=` link that names no encounter therefore drills Umi.
- **DC-V64-19. Bosses on the cards.** Every boss stands in front of its portal, selected or not, in one row of eight with a smaller portal and boss.
- **DC-V64-20. Oryx 3 card.** All three bosses, Celestial in front of Miasma and Leucoryx ("leader in front").

## Phase Index

| Phase | Title | Status | Dependencies |
| ----- | ----- | ------ | ------------ |
| 187 | Training First And The Tab Tour | complete | 186 |

## Phase 187: Training First And The Tab Tour

Status: complete. Dependencies: 186. [Phase 187 record](plan-archive/phase-187.md).

The game opens on Training, and a tour bar on every menu page explains the Challenge, Replays and Training tabs.

- 187.1 Open On Training - complete. Dependencies: 186.2.
- 187.2 The Tour Bar - complete. Dependencies: 187.1.
- 187.3 Browser Acceptance And Handoff - complete. Dependencies: 187.2.
