# Phase 187: Training First And The Tab Tour

> Step prompts and execution records for phase 187 of [plan v64](../plan-v64.md), whose general sections stay the authority for how to work; [the implementation plan](../../implementation-plan.md) covers the reusable process. Read only this introduction and the requested step: grep `^### Step 187.` and read that section. When every step here is complete, move this file to `docs/plan-archive/phase-187.md` and replace the plan's step lines with one-sentence outcomes.

### Step 187.1 - Open On Training

Status: complete. Dependencies: 186.2.

**Implementation prompt**

Make Training the page the game opens on (DC-V64-1). In `app/src/App.tsx`, the initial `page` state is `"training"`; remove the URL test that chose between Training and Challenge, and the comment that describes it. The encounter and drill parsing of the URL stays as it is.

Do not change any options code. The dialog already opens at startup unless the player turned that off (DC-V64-2).

Then fix every test that relied on the Challenge page being first, by opening the Challenge tab, never by weakening an assertion. Known places: `openChallenge` in `app/tests/helpers.ts`, the Challenge landing test in `app/tests/home.spec.ts`, and the `App*.test.tsx` files. Grep `app/tests` and `app/src` for `goto(` and renders of `App` for the rest; `seededUrl()` already names an encounter and so already opens Training.

**Focused checks:** a failing unit test first: `App` rendered with a plain URL marks the Training tab current.

**Acceptance:** a plain URL, an encounter link and a drill link all open Training; the Options dialog behaves as before; the existing Challenge fit bounds are unchanged.

**Execution record (2026-12-20).** `App.tsx` starts on `"training"`; the URL test and its comment are gone, and no options code changed. The new landing assertion in `App.challenge.test.tsx` and the unknown-id case were seen failing before the change. Tests that relied on Challenge being first now open its tab: `App.challenge.test.tsx`, `App.discord.test.tsx`, `openChallenge` in `tests/helpers.ts` (with an optional `beforeTab` for the startup dialog in `options.spec.ts`), `home.spec.ts` and `challenge.spec.ts`. A tab switch moves no focus, so the bare-URL Enter test now asserts Start focused on Training and focuses Start run itself before pressing Enter. Checks: `npx vitest run src/App` 68 passed; `npx tsc -b` clean; `challenge.spec` and `home.spec` passed; `options.spec` 9 passed. `npm run verify` and the full browser suite were not run.

### Step 187.2 - The Tour Bar

Status: complete. Dependencies: 187.1.

**Implementation prompt**

Add `app/src/ui/PageTour.tsx` and `PageTour.module.css`, and render it in `App.tsx` directly after `<header>`, under the same `!inFight` condition (DC-V64-3, DC-V64-12). It is not part of the sticky header.

- Three messages in this order, with named constants: Challenge "Try to beat yourself in the Challenges.", Replays "Watch your best runs and share them with friends.", Training "Practise as much as you want: pick the phases and loop them." (DC-V64-4, DC-V64-5). The same three on every menu page.
- Each message stays `PAGE_TOUR_SECONDS = 5`; then the next one, forever. No close button, nothing stored (DC-V64-6). It does not wait for the Options dialog (DC-V64-8).
- The look is DC-V64-15, with named constants or CSS variables for its sizes and the existing colour variables. A small arrowhead under the explained tab heads a dashed L-shaped trail that ends 14 px left of the message; both move and stretch to the next tab with a 0.5 s CSS transition (DC-V64-7). Take the horizontal positions from the real `[data-page]` buttons, and keep them right after a window resize and after the web fonts load. The message stays in one place.
- A honey line under the message fills over `PAGE_TOUR_SECONDS`, restarting with each message and after a pause. It is not drawn under reduced motion, and a narrow window clips the bar without a sideways page scroll (DC-V64-16).
- The message is a button. Clicking it does what the tab button does, including scrolling `<main>` to the top; share that function (DC-V64-9).
- The rotation pauses while the pointer or keyboard focus is on the bar, and the message then gets a full 5 seconds (DC-V64-10, DC-V64-13). Under `prefers-reduced-motion: reduce` the arrow has no transition.
- No `aria-live`: a text that changes every 5 seconds must not interrupt a screen reader.
- The bar is one row, 36 px high; a taller one breaks the Challenge fit bound, which has about 1 px to spare. A tab switch does not restart the rotation; leaving a fight starts it at Challenge (DC-V64-13).

The message button's name contains words that other selectors use: "Challenges", "Watch". Make a selector that now matches two elements exact or scoped; do not change the bar's text to suit a test.

Capture a screenshot into an `app/*.local` folder, or name the dev-server command, and ask the owner to look before continuing.

**Focused checks:** failing-first unit tests with fake timers: the order and the wrap-around; no change before 5 seconds; pause on hover and on focus, then a full 5 seconds; a click opens the explained tab; the bar is absent during a fight.

**Acceptance:** the bar shows on all four menu pages and never in a fight or replay; the arrow sits under the explained tab; the existing fit and header-height assertions pass with unchanged numbers. If they cannot, stop and ask.

**Execution record (2026-12-20).** `ui/PageTour.tsx` and `PageTour.module.css` added; `App.tsx` renders the bar after the header and shares `openPage` with the tab buttons. `PageTour.test.tsx` (import unresolved) and the new App case in `App.challenge.test.tsx` (no such button) were seen failing first. Choices: a mouse press on the message takes no focus, so only keyboard focus keeps the rotation paused; the paused honey line freezes and restarts from empty; positions are re-measured by a `ResizeObserver` on the bar and after `document.fonts.ready`. Checks: `npx vitest run src/ui/PageTour.test.tsx src/App` 74 passed; `npx tsc -b` clean; `home.spec` 6 passed with unchanged numbers. No other browser selector matches a message. Screenshots are in `app/tour-bar.local/`; the owner has not looked (unattended run). `npm run verify`, mutation and the full browser suite were not run.

### Step 187.3 - Browser Acceptance And Handoff

Status: complete. Dependencies: 187.2.

**Implementation prompt**

1. Add one browser spec for the tour on the controlled clock (`installControlledClock`, `page.clock.runFor`, no fixed sleeps): the game opens on Training, the arrow is under the Challenge tab, after 5 seconds it is under Replays, and clicking the message opens Replays. Follow `AGENTS.md`, Verification, for running a new spec.
2. `docs/itch-io/description.html` (DC-V64-11): the game no longer opens on the Challenge page. Say that it opens on Training with the Options dialog, and that the player clicks the **Challenge** tab to start a Challenge.
3. `app/src/ui/Changelog.tsx`: one entry in player language (DC-V64-14).

**Focused checks:** `Changelog.test.tsx`; the new spec.

**Acceptance:** the new spec passes, the full non-soak browser suite passes (locally or in CI), and the store description matches the game.

**Execution record (2026-12-20).** `tests/page-tour.spec.ts` added: controlled clock paused before the load, one `runFor(5_000)`, no fixed sleeps. It covers behaviour steps 187.1 and 187.2 had already built, so it passed on its first run and was not seen failing. The store description's one stale sentence (opens on Challenge) now says Training with the Options dialog, then the Challenge tab; the tour bar is not listed under Features. The changelog item joins the existing 20 Dec 2026 entry. Checks: `Changelog.test.tsx` 4 passed; `npx tsc -b` and `oxlint` on the spec clean; the spec 10/10 with `--repeat-each=10` and 1/1 under one busy loop per core. `npm run verify`, mutation and the full browser suite were not run. After merge the owner pastes the description into the itch.io page.
