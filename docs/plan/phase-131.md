# Phase 131: Discord Link On Home And In The README

> Step prompts for phase 131 of [plan v42](../plan-v42.md), whose general sections stay the authority for how to work; [the implementation plan](../../implementation-plan.md) covers the reusable process. Read only this introduction and the requested step: grep `^### Step 131.` for it.

### Step 131.1 - The Discord Button On Home

Status: complete. Dependencies: none.

**Implementation prompt**

Add `app/src/ui/DiscordLink.tsx` (decisions DC-V42-2 to DC-V42-5). It renders one anchor to the named constant `DISCORD_INVITE_URL = "https://discord.gg/9eyDU3tEYE"`, with `target="_blank"`, `rel="noopener noreferrer"`, the accessible name "Join our Discord to report bugs and send suggestions" (`aria-label`), and visible text "Join our Discord". Inside it, the white Discord symbol as inline SVG with `aria-hidden="true"`. Download the white symbol from `https://cdn.prod.website-files.com/6257adef93867e50d84d30e2/66e3d7f4ef6498ac018f2c55_Symbol.svg` (the owner's file) and paste its paths unchanged; do not redraw it.

Style it with a CSS Module rule: background `#5865F2` as a named constant or custom property with a comment naming the owner as its source, white text, rounded corners, symbol and text side by side. Match the height and focus outline of the existing header buttons. Render `<DiscordLink />` in the Home header in `app/src/App.tsx`, inside `headerTools` next to the Controls button, and only when the game is not launched (the header is already hidden then).

**Focused checks:** a failing-first test in `app/src/ui/DiscordLink.test.tsx`: the link's `href` equals the invitation URL; `target` is `_blank` and `rel` contains `noopener` and `noreferrer`; its accessible name is the DC-V42-4 string; the symbol is hidden from assistive technology. A test in `app/src/App.test.tsx`: the Home screen shows the link, and a launched session does not.

**Acceptance:** the tests pass; `npx tsc -b` passes; `DiscordLink.tsx` is under 600 lines; the Home screen shows the Blurple button with the white symbol beside Controls, also at a narrow width; the footer is unchanged.

**Execution and verification**

Added `app/src/ui/DiscordLink.tsx` and `DiscordLink.module.css`, and rendered the link in the Home `headerTools` next to Controls in `app/src/App.tsx`. The download URL was unreachable, so the owner supplied the white symbol as `discord-symbol-white.svg`; its path data is pasted unchanged (viewBox `0 0 64 48`). Blurple `#5865F2` is a custom property with a comment naming the owner. Padding, border and radius match the global `button` rule; the global `a:focus-visible` outline applies.
Checks: the `DiscordLink.test.tsx` and `App.test.tsx` tests were seen failing first (missing module; link not found), then passed: 45 passed over `DiscordLink.test.tsx`, `DiscordCard.test.tsx`, `App.test.tsx`. `npx tsc -b` passes.
Acceptance: tests pass, tsc passes, the file is about 40 lines, the footer is untouched. Looking at the Home screen and its narrow width in the running app: not performed.

### Step 131.2 - The Home Card

Status: complete. Dependencies: 131.1.

**Implementation prompt**

Add `app/src/ui/DiscordCard.tsx` (DC-V42-9 to DC-V42-11): a card with the text "Found a bug or have a suggestion? Tell us on Discord." and the `DiscordLink` from step 131.1, reused unchanged. Style it with a CSS Module rule that matches the existing Home cards or panels. Render it in the Home body in `app/src/App.tsx`, under the `PhaseSelector`, only when the game is not launched.

**Focused checks:** a failing-first test in `app/src/ui/DiscordCard.test.tsx`: the card shows the text and contains the Discord link with the invitation URL. A test in `app/src/App.test.tsx`: the Home screen shows the card after the phase selector, and a launched session does not.

**Acceptance:** the tests pass; `npx tsc -b` passes; `DiscordCard.tsx` is under 600 lines; the Home screen shows the card under the phase selector, also at a narrow width; the header button is still there.

**Execution and verification**

Added `app/src/ui/DiscordCard.tsx` and `DiscordCard.module.css` (same panel colours and border as the Home panels), reusing `DiscordLink` unchanged. It renders in `App.tsx` right after the Start button, which follows the `PhaseSelector`, so it sits below the main action (DC-V42-11). Both tests were seen failing first (missing module; text not found), then passed, with the checks above.
Acceptance: tests pass, tsc passes, the file is under 600 lines, the header button remains. Looking at the card at wide and narrow widths in the running app: not performed.

### Step 131.3 - The README Link

Status: complete. Dependencies: none.

**Implementation prompt**

In `README.md`, add one line near the top, after the first paragraph or the live-site link: "Join our Discord to report bugs and send suggestions: https://discord.gg/9eyDU3tEYE", written as a Markdown link (DC-V42-8). Add no image and no other file. Grep for the heading to place it; do not read the whole README.

**Focused checks:** none to automate; read the rendered line and open the link target.

**Acceptance:** `README.md` contains the link exactly once, `docs/tagger-guide.md` is unchanged, and `npm run verify` is skipped only if no file under `app/` changed in the whole phase (steps 131.1 and 131.2 change some, so run it once at the end of the phase).

**Execution and verification**

Added one Markdown-link line after the first paragraph of `README.md`. `grep -c discord.gg README.md` gives 1; `docs/tagger-guide.md` was not touched; no image or other file was added. Rendering and opening the link: not performed. `npm run verify` was not run at this step; it ran at the end of the phase (see phase verification below) and failed only on the slow-test reporter, which the owner accepted on SAFE-55.

**Phase verification (`npm run verify` from `app/`)**

The two new App tests moved from `App.test.tsx` (back to its original length) into `app/src/App.discord.test.tsx`, which fixes the `max-lines` lint failure. Result, run twice: lint PASS, typecheck PASS, test FAIL, build not reached. All 177 test files and 2787 tests pass and coverage thresholds hold; the gate fails only on the slow-test reporter: two untouched `config.test.ts` Killer Bee Queen tests used over half their timeout on this 4-core host (15.7 s of 30 s, 77 s of 120 s). Not caused by this phase; no limit was changed.

**Owner decision (SAFE-55 comment):** the owner accepted the slow-test reporter failure on the untouched Killer Bee Queen tests for this change. Later runs failed the same way (up to 95.8 s of 120 s) on a loaded host; `config.test.ts` passes alone in 51 s.
