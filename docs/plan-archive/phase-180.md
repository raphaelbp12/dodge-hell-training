# Phase 180: One Options Store And One Mixer

> Part of [plan V63](../plan-v63.md). [The implementation plan](../../implementation-plan.md) is the authority for how to work; plan V63 is the authority for what this phase builds. Decisions cited as `DC-V63-n` are in that file.

### Step 180.1 - The Options Model And Its Storage

Status: complete. Dependencies: none.

**Implementation prompt**

Add the options as one typed, stored value (DC-V63-6, DC-V63-33). Nothing reads it yet.

- Create `app/src/game/config/options.ts`, with no React, Phaser, DOM or storage in it. It holds the `GameOptions` type of plan V63's Target Data Shapes without `keys` (phase 184 adds it), `DEFAULT_GAME_OPTIONS`, and the limits as named constants: player speed 0 to 75 with the default read from `PALADIN_STATS.speed`, volume 0 to 100.
- Add `parseGameOptions(value: unknown): GameOptions`. Each field is checked alone: a missing or invalid field takes its default and the others survive. Unknown fields are dropped.
- Add `shownGraphics(options)` and `heardSounds(options)`, the only readers of the raw switches. With "All effects" off, `shownGraphics` returns every switch false except `damageNumbers` and `healthBars`, which keep their value (DC-V63-20), and `heardSounds` returns every effect false and leaves `music` alone (DC-V63-23). Neither changes the stored values (DC-V63-21).
- Create `app/src/storage/stored-preference.ts`: a small generic class taking a storage getter, a key, a parser and a default, with `get` and `set`. Blocked or full storage keeps the value for the visit, as `ZoomPreference` does. Use it for the options under `dodge-hell-training.options`. Do not move the older classes yet; that is step 185.1.

**Focused checks:** write the failing tests first. One invalid field among valid ones falls back alone; a value that is not an object gives the defaults; a fractional or out-of-range speed or volume is invalid; both resolvers with "All effects" on and off; storage that throws on read and on write; a value written and read back.

**Acceptance:** the model, both resolvers and the store are tested, and nothing in the running game changed.

**Execution record (2026-12-20):** added `game/config/options.ts` and `storage/stored-preference.ts` with sibling tests (9 tests, seen failing first on the missing modules). Choice: corrupt stored text gives the default and is overwritten by the next change, unlike `ZoomPreference`, so one bad value cannot stop options being saved.

### Step 180.2 - One Mixer With Volume And Sound Switches

Status: complete. Dependencies: 180.1.

**Implementation prompt**

Make every sound leave through one output that carries volume and mute (DC-V63-22 to DC-V63-24).

- In `app/src/game/phaser/fx/audio/index.ts`, add an output gain node after the limiter and before the speakers. Its level is `volumePercent / 100`, or 0 when muted.
- Connect `HitAudio` (`app/src/game/phaser/hit-audio.ts`) to that output node instead of `context.destination`. It stays after the limiter, so its loudness at 100 percent is exactly today's. It keeps its voice cap of 4 and its `inspect()` fields: `tests/crystal-worm.spec.ts`, `tests/session.spec.ts` and `tests/soak.spec.ts` read them, and `requests` must still equal the hits taken while muted.
- Today the mixer is built on the first frame that has a running audio context. A hit can be the first sound, so the output must exist whenever either of them needs it. There is one mixer per audio context.
- Replace `setMuted` and `setMusicEnabled` of the audio layer with one setter that takes the result of `heardSounds` plus volume and mute. Map the switches to cues: `almostHit` to `graze`, `hitOnEnemy` to `weapon`, `enemyShots` to `volley`, `lowHealthHeartbeat` to the heartbeat, `hitOnPlayer` to `HitAudio`. With all effects off, every other cue is silent too.
- A switch turned off stops new sounds. Voices of at most a second may finish. Music keeps its present fade and stop.

**Focused checks:** extend `audio-fx.test.ts` and `hit-audio.test.ts` with failing tests first: volume 50 sets the output to 0.5; mute sets 0 and unmute restores the volume; each of the five switches silences its own sound and no other; all effects off silences the effects and leaves the music playing; the hit sound connects to the output node and not to the speakers.

**Acceptance:** no code outside the mixer connects to `context.destination`, the default options sound as before, and the voice caps hold.

**Execution record (2026-12-20):** `mixerOf(context)` in `fx/audio/index.ts` caches one limiter and output gain per context; both audio paths use it. `setSounds` replaces the two setters. Tests seen failing first (10), then 16 passing. The shared limiter and output are no longer disconnected on destroy.

### Step 180.3 - One Door From The Options To The Game

Status: complete. Dependencies: 180.1, 180.2.

**Implementation prompt**

- Create `app/src/ui/options/OptionsContext.tsx`: `App` owns the options in state, stores each change and provides the value with an `update` function. Screens read them with one hook.
- In `app/src/game/phaser/encounter.ts`, replace `setMuted`, `setMusicEnabled`, `initialMuted` and `initialMusicEnabled` with `setOptions(options)` and `initialOptions`. `setOptions` passes the sounds on and redraws a paused scene; phases 182 to 184 add to it. The file is at its 955-line limit, so it must end no longer than it began.
- Remove the `muted` and `music` props from `EncounterScreen` and `ChallengeScreen`. The existing checkboxes in `App.tsx` read and write the options until step 181.1 removes them.
- Update the seven test files whose fake handle has `setMuted` and `setMusicEnabled` (`grep -rln setMusicEnabled app/src`).

**Focused checks:** a test that a stored mute is applied to the first fight after a reload, and that a change during a fight reaches the handle once. Then the focused tests of the edited files and `npx tsc -b`.

**Acceptance:** mute and music survive a reload, no `muted` or `music` prop remains, and the two checkboxes work as before.

**Execution record (2026-12-20):** added `ui/options/OptionsContext.tsx` and `EncounterHandle.setOptions`; `encounter.ts` is 954 lines. The App test for reload and single delivery was rewritten first and the fake handles failed before the screen change. `npx tsc -b` and oxlint are clean; `src/App`, `src/ui`, `src/game/phaser`, `src/storage` and the options tests pass (1164). `npm run verify` and Playwright not run.
