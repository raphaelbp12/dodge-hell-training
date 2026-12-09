# Plan V42: A Discord Link For The Community

Phase 131. [The implementation plan](../implementation-plan.md) is the reusable process and the authority for how to work. This file is the authority for what phase 131 builds and why. It is not authorization to implement it by itself.

The owner wants a community where players report bugs and send suggestions, and treats the Discord invitation as an important conversion point. This plan adds one link to the Home header and one card to the Home body, both in the classic Discord button form, and one plain link to the README. Nothing else changes.

## Sources And Decision Authority

- [The implementation plan](../implementation-plan.md): the reusable process.
- Issue SAFE-54 and the owner's answers to questions 1 to 8, in its comments.
- The invitation URL `https://discord.gg/9eyDU3tEYE`, given by the owner.
- The three Discord symbol files the owner supplied (white, black, Blurple `#5865F2`). Only the white file is used (DC-V42-3). Their URLs are in the step prompt of [phase 131](plan/phase-131.md).
- This file: the decisions for phase 131. Later explicit user decisions override older statements; record changes here.

No ROTMG wiki research was done, because nothing in this plan touches gameplay.

## Completed Baseline

| Plan | Phases | Contents |
| ---- | ------ | -------- |
| [V41](plan-v41.md) | 126-130 | The last plan before this one: file splits and guards. Its 600-line source cap applies to the files this plan touches. |

## Confirmed Design

Stated as a delta against the repository at the time of writing:

- Today the Home header (`app/src/App.tsx`) holds the brand name and a Controls button. The footer (`app/src/ui/Footer.tsx`) holds a References nav. Neither mentions Discord. `README.md` does not either.
- After this plan the Home header also holds a Discord button next to Controls, the Home body holds a card that says where to send bug reports and suggestions, and `README.md` has one plain text link to the same invitation.
- The footer, the session screens, the tagger guide and the Changelog do not change.
- No gameplay value, rule, `rulesVersion` or fingerprint changes.

## Recorded User Decisions - 2026-12-08

- **DC-V42-1. "The docs" is `README.md` only.** `docs/tagger-guide.md` does not change. (Question 1a.)
- **DC-V42-2. The button sits in the Home header, next to Controls.** It is not in the Home body. (Question 2a.)
- **DC-V42-3. The button is the classic Discord look.** A Blurple `#5865F2` background, the white Discord symbol (the owner's white file), and the text "Join our Discord". The Blurple value is the owner's; no other colour is invented. (Questions 4a and 5a, and the owner's instruction "use the discord icon to make the classic button".)
- **DC-V42-4. The accessible name says what the community is for.** The link's accessible name is "Join our Discord to report bugs and send suggestions". The visible text stays "Join our Discord". (Question 5a.)
- **DC-V42-5. The link opens in a new tab.** `target="_blank"` with `rel="noopener noreferrer"`. (Question 6a.)
- **DC-V42-6. No footer link.** (Question 3a.)
- **DC-V42-7. No Changelog entry.** (Question 7a.)
- **DC-V42-9. The header button stays.** The card is an extra. (Question 9a, 2026-12-08.)
- **DC-V42-10. The card holds a short text and the same button.** The text is "Found a bug or have a suggestion? Tell us on Discord." and the button is the `DiscordLink` component, reused unchanged. (Question 10a.)
- **DC-V42-11. The card sits under the phase selector,** below the main action, so it does not compete with starting a run. (Question 11a.)
- **DC-V42-8. The README link is plain text.** One line: "Join our Discord to report bugs and send suggestions", linking to the invitation. No image, no SVG file in the docs. (Question 8a.)

## Architecture

- A card component `DiscordCard` in `app/src/ui/DiscordCard.tsx`, with a test and a CSS Module rule, renders the text and a `DiscordLink`.
- A small component `DiscordLink` in `app/src/ui/DiscordLink.tsx` with a test and a CSS Module rule. It owns the URL as a named constant and the symbol as inline SVG, so the Home header renders `<DiscordLink />` and the Home body renders `<DiscordCard />`. No simulation, Phaser or storage code is touched.
- The symbol is the owner's white file, kept unchanged apart from sizing and `aria-hidden="true"`, because the link's text and name already describe it.

## Approved Scope And Review Gates

In scope: DC-V42-1 to DC-V42-11 only.

Out of scope: a footer link, a session-screen link, a Changelog entry, a tagger-guide link, a README image, a Discord widget or invite-count display, analytics on the click, any other social link.

Review gates:

- A failing-first test for the component and for the Home header, then the smallest change that passes.
- `npx tsc -b` passes, and `npm run verify` from `app/` passes at the end of the phase and is recorded in the phase file.
- Look at the Home screen in the running app, and check the button is easy to see at a narrow width.
- No commit, push or later phase without explicit authorization.

## Phase Index

| Phase | Title | Status | Dependencies |
| ----- | ----- | ------ | ------------ |
| 131 | Discord Link On Home And In The README | complete | none |

## Phase 131: Discord Link On Home And In The README

Status: complete. Outcome: the Home header, a Home card and the README link to the Discord invitation; `npm run verify` ran and failed only on the slow-test reporter (untouched Killer Bee Queen tests in `config.test.ts`, slow on a loaded host), which the owner accepted on SAFE-55; e2e and a look at the running app were not run.

Steps live in [phase 131](plan/phase-131.md).

- Step 131.1 - The Discord Button On Home: complete. Dependencies: none.
- Step 131.2 - The Home Card: complete. Dependencies: 131.1.
- Step 131.3 - The README Link: complete. Dependencies: none.
