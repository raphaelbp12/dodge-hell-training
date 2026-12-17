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

## Recorded Decisions - 2026-12-16, Training Groups And The Seven-Fight Challenge

Decided by the owner from three rounds of mockups; the visual identity is unchanged.

- **DC-V58-11.** The Training page is a wide arena stage with Start on its left and the phases on its right, above the bosses as dungeon portals ("6B, dungeon portals"). The bosses are grouped as **RotMG** and **Custom**; Custom is Loom and Orrery.
- **DC-V58-12.** Miasma, Leucoryx and Celestial are the phases of one boss card, **Oryx 3**. It is a grouping of the interface only: exactly one is picked and played, and each keeps its own encounter, arena, records and replays. There is no full fight across the three, because an encounter has one arena.
- **DC-V58-13.** The Killer Bee Queen is labelled **Unpolished**: all her phases exist, and they still need tuning. No other boss is labelled.
- **DC-V58-14.** Every Challenge is seven fights: Queen phase 3, Queen phase 4, Leucoryx, Miasma, Patience, Celestial, Kitsune Umi phase 2 (Rage). This replaces the six entries of DC-V54 and, for Leucoryx, the rule that it is in no playlist. Crystal Worm, Loom and Orrery are Training only.
- **DC-V58-15.** A playlist entry may drill a survive encounter, for Umi's Rage. It is still won at the difficulty's survive time. On Hard that time and the phase's own 60-second clock end on the same step, which is a clear.
- **DC-V58-16.** Stored best runs are reset (Challenge storage schema 2): a count of the old six fights means nothing for the new seven.
- **DC-V58-17.** The Challenge landing is the same stage with the difficulties on its right, above the run as a trail of dungeons ("7B, dungeon trail"). Its line is solid as far as the best run got. The Discord card and the WASD and Esc hints leave the landing (amends DC-V58-8): the navbar has Discord and Controls.
- **DC-V58-18.** The menus draw the RotMG bosses and portals as pixel grids generated from the wiki sprites ([boss art source](boss-art-source.md)); enemies in a fight keep their own bodies.

## Not Done, Offered For Later

- Store the last-picked difficulty.
- Separate Discord invite codes per placement, to measure which one converts.
- A mouse row in the Controls dialog ("Aim the sword with the mouse" is only in a Challenge goal text today).
- Rename the run-outcome button `Playlists`.
- `R` after a cleared Challenge fight starts a new run and so abandons the run. This is existing behaviour, found by review, and not changed.
