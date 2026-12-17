# The bot

A deterministic player that beats the Challenge levels. It lives in `app/src/game/bot/`, imports only the simulation and configuration, and runs in Vitest. It is test tooling: the app never loads it.

## What it does

The simulation is plain data and deterministic, so the bot does not need to learn anything. It looks ahead.

1. **Look-ahead.** The bot keeps a copy of the fight that runs one second ahead of the real one along its current plan, and records where every projectile travels on every step (`bot.ts`, `extend`).
2. **Nothing to do.** While that copy takes no hit, the real fight replays the copy's inputs. This is the common case and costs one extra simulation step per real step.
3. **Path search.** When the copy takes a hit, the bot searches the recorded second for a walk that nothing touches (`path.ts`, `findPaths`). The search runs no simulation: it tests the player's body against the recorded projectile segments, bomb blasts and touch-damage bodies with the game's own collision functions. It is a best-first search over time and position, biased towards depth, with 6-step moves in 8 directions.
4. **Confirmation.** A path is a prediction, because shots aimed at the player land elsewhere once the player moves. The bot replays the path on a full copy and adopts it only if it scores better than the plan in force.
5. **Positioning.** A `Strategy` says where to stand while nothing threatens (`strategy.ts`). The generic one keeps away from enemies, walls and honey, and stays in weapon reach in a fight that has to be won. `profiles.ts` holds what each encounter changes.

## Use it in a test

```ts
import { playEntry, playPlaylist } from "./game/bot/play";
import { playlistOf } from "./game/config/playlists";

const run = playEntry({ encounterId: "miasma", difficulty: "hard" }, 1);
expect(run.outcome).toBe("cleared");

const { run: challenge } = playPlaylist(playlistOf("hard"), 1);
expect(challenge.status).toBe("complete");
```

`runBot(state, maxSeconds, options)` plays any simulation state, and `new Bot(options).next(state)` gives one input at a time. `run.inputs` holds the input of every step, so a run can be replayed.

## Commands

Run all of them from `app/`.

| Purpose | Command |
| --- | --- |
| Unit tests (about 8 s) | `npx vitest run --project node src/game/bot` |
| All three playlists, one run each (about 5 min) | `npx vitest run --project soak src/game/bot` |
| Tuning bench, one line per run | `BOT_LAB=1 BOT_PLAYLIST=hard BOT_ENCOUNTER=celestial BOT_SEEDS=10 npx vitest run --project node src/game/bot/bot.lab.test.ts` |
| Replay files for the app's "Load replay" | `BOT_REPLAY_DIR=test-results/bot-replays npx vitest run --project node src/game/bot/bot.lab.test.ts` |

The bench also reads `BOT_OPTIONS` and `BOT_FIELD` (JSON overrides of the bot and field-strategy options), `BOT_MAX_SECONDS`, `BOT_DRILL=<phase index>` to drill one phase, and `BOT_PLAYLIST=baseline` for the shipped encounters without a difficulty. The replay writer also reads `BOT_ENCOUNTER`, and `BOT_UNTIL_PHASE=<phase index>` to end the recording when the primary enemy enters that phase.

A replay file can only show a shipped encounter as the Home screen starts it, because the app replays a file from the encounter id and seed alone. It cannot show a Challenge level.

## Measured results (2026-12-14)

Levels cleared out of seeds tried, with the final code. The table was measured on Queen rules v21; on v24 all three playlists were re-run once and clear with the same times. Wall time is per level on a 16-thread desktop while other runs shared the machine.

| Level | Easy | Normal | Hard | Hard wall time |
| --- | --- | --- | --- | --- |
| Crystal Worm | 5/5 | 5/5 | 10/10 | 2 s |
| Loom | 5/5 | 5/5 | 10/10 | 6 s |
| Killer Bee Queen (phase 3 drill) | 5/5 | 5/5 | 10/10 | 14 s |
| Miasma | 5/5 | 5/5 | 10/10 | 12 s |
| Patience | 5/5 | 5/5 | 10/10 | 20 s |
| Celestial | 6/6 | 6/6 | 10/10 | 29 s |

- Every survive level on easy and normal ended at full health with no hit. On hard, Miasma took 2 hits on one seed and Celestial took 2 and 3 hits on two seeds.
- The Queen's hit count (19 to 52) is her armour-breaking glaive wave, which takes no HP and cannot be dodged at sword range. She dies in 43 s, 56 s and 78 s on easy, normal and hard.
- All three seven-fight playlists clear in one run each from seed 1 (`bot.soak.test.ts`, `bot-hard.soak.test.ts`; 2026-12-17). The two new survive fights took no hit on easy and normal; on hard Leucoryx took none and Kitsune Umi's Rage took 1.
- Leucoryx needs its own profile (horizon 120 steps, 3,000 expansions, 16 directions): with the defaults the bot died at 13.5 s on hard. The fight has no random draws, so one seed settles it.
- The Queen's fourth phase (the glaive circle, phase index 3), the second fight of every playlist since 2026-12-16, clears as a drill without a hit on easy, normal and hard, in 54 s, 86 s and 171 s (rules v24).
- The full Queen fight from the Home screen (all eight phases) is won on 3 seeds of 3, in 602 s to 625 s of fight and about 2 minutes of wall time, ending at full health (rules v24). No test runs it: it is too slow for the soak job.

## Known limits

- **The full Queen fight is measured on 3 seeds only.** On Queen rules v21 the bot died in her sixth phase; which of the later rule changes made the difference was not investigated.
- **Results are chaotic across seeds and code changes.** One changed input changes everything after it. Judge a change on ten seeds, never on one.
- **Hard Celestial is the weakest level.** An earlier setting of its search budget died on 1 seed in 10.
- **The bot plays with full knowledge of the simulation's future.** It shows a level can be cleared, not that a person can clear it.
- A run reproduces only on the same Node version: the search uses `Math.cos`, `Math.sin` and `Math.hypot`.
