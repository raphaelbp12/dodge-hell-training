# Plan V58: Navigation Redesign - Challenge First, One Navbar

The owner asked for this on 2026-12-15: "feel free to change the whole navigation". Challenge is the main feature, then Training; there are too many buttons; Discord is the conversion goal and the navbar is a good place for it; keep the fight previews, especially Celestial and Patience; the Controls modal is important. The owner delegated the design questions to the agent while away. The decisions below were made by the agent after a three-proposal, three-critic design debate and **await the owner's review**. If the owner disagrees with one, stop and ask before building on it.

## Recorded Decisions - 2026-12-15

- **DC-V58-1.** Three pages only: Challenge (landing), Training and Replays; no separate Home page. This replaces the header mode switch of DC-V54-26; the rest of DC-V54-26 stands (no `?playlist=` link, header hidden during a fight).
- **DC-V58-2.** `?encounter=` and drill links open Training; everything else opens Challenge. The page is React state only, not stored and not in the URL (itch.io does not pass query parameters).
- **DC-V58-3.** The navbar holds the logo, the three tabs with `aria-current="page"`, Mute, Music, Controls and Discord last at the far right as the only filled control. Controls and Discord stay adjacent (plan V42, DC-V42-2).
- **DC-V58-4.** The Challenge page shows one Difficulty picker (Easy, Normal, Hard) and one `Start run` button instead of three playlist cards with three Start buttons. The six fights of the selected difficulty and its best run stay visible. The default difficulty is the first playlist not completed; it is not stored.
- **DC-V58-5.** The landing's live preview alternates O3: Celestial and Shatters: Patience every 25 seconds, one preview at a time, static under reduced motion.
- **DC-V58-6.** The Home shortcut strip (PR #165) is removed: the landing replaces it.
- **DC-V58-7.** The Replays `Back` button is removed: the navbar replaces it. A replay watched from Replays still returns there.
- **DC-V58-8.** Discord shows in the navbar, in a card on the Challenge landing under `Start run`, and in a card on every result screen. The result-screen card **overrides plan V42's scope line that excluded a session-screen link** (`docs/plan-v42.md`, "Out of scope"); it shows only after a fight has ended, never during play. The Training page body loses its card.
- **DC-V58-9.** The changelog and footer show at the bottom of all three pages.
- **DC-V58-10.** This is not deferred item D80 (the three mock-up design systems of plan V57): the visual system is unchanged and only the information architecture changed. D80 stays deferred.

## Not Done, Offered For Later

- Store the last-picked difficulty.
- Separate Discord invite codes per placement, to measure which one converts.
- A mouse row in the Controls dialog ("Aim the sword with the mouse" is only in a Challenge goal text today).
- Rename the run-outcome button `Playlists`.
- `R` after a cleared Challenge fight starts a new run and so abandons the run. This is existing behaviour, found by review, and not changed.
