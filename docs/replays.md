# Replays

A replay is a recording of one Training attempt of a full encounter, or of a whole Challenge run. It holds the seed and the player's inputs, and the game re-simulates the fight from them, so a file stays small and a playback is exact on the rules version it was recorded on. This page records what the replay system does and the decisions behind it. The user asked for it on 2026-12-14; it replaces plan V46 decisions D-46-2 and D-46-6 and ships deferred item D61 (replay playback controls), as [plan V46's execution record](plan-v46.md#execution-record) notes.

On 2026-12-15 the user asked for Challenge replays, the five shelves of the Replays screen, names taken from what was played and a new card icon. That ships most of deferred item D74 and replaces the "no challenge replays" part of plan V54 decision DC-V54-24 for the Replays screen; the results panel of a Challenge fight still offers no replay control, which is what [D74](deferred-work.md#d74---challenge-replay-controls-in-a-run) now records. The user decided three points that day: a Challenge replay holds the whole run, the best run is chosen by fights cleared, then hits, then time, and a run downloads and loads as one file.

## What a player can do

- **After a fight**, the results panel offers "Watch replay" (plays it at once), "Save replay" (adds it to the saved list) and "Download replay (.json)".
- **The Replays screen**, the Replays page of the header, has five shelves and a file loader that also takes a dropped file: "Your best challenges" (the best run of each difficulty), "Your best trainings" (the best run of each encounter), "Your saved replays", "Bot runs" and "Selected community runs".
- **A Challenge run** is recorded without any control: when a run ends, by a death or by clearing its last fight, it is offered as the best run of its difficulty. Watching it plays the first fight; when a fight's replay ends, "Next fight" plays the one after it. The title names the fight, for example "Loom - fight 2 of 4".
- **During playback**, a transport bar gives restart, play and pause, five seconds back and forth, one frame back and forth, a jump to the previous or next hit, five speeds (0.25x to 4x) and a timeline to drag. The timeline marks every hit the player took, taller for more damage, and every phase change.
- **The recorded aim** is drawn in a replay: the weapon zone follows the recorded aim, and a thin line with a ring at weapon length shows where the player pointed. Both follow the overlays toggle (`H`).

| Key | Action |
| --- | --- |
| `Space` or `K` | Play or pause (restarts at the end) |
| `Left` / `Right` | Five seconds back / forth |
| `Shift+Left` / `Shift+Right` | Previous / next hit |
| `,` / `.` | One frame back / forth |
| `Down` / `Up` | Slower / faster |
| `R` | Restart |
| `Esc` | Pause or resume |

## What is recorded and what is not

- A Training drill and a debug attempt record nothing.
- Every fight of a Challenge run is recorded, with the difficulty and the one-shot drill of its playlist entry. A run in which one fight could not be recorded keeps no replay.
- A replay never writes attempt history, best times or medals (plan V46, D-46-8).
- The camera rotation and zoom of the recorded player are not stored; the viewer controls both.
- A fight's file is format version 1. It gained two optional fields, so files recorded before them still load: `outcome` (`"death"` or `"cleared"`; a file without it shows "Recording" where the outcome would be) and `challenge` (`difficulty` and, for a drilled entry, `drillPhaseIndices`), which says the fight ran on a Challenge entry's configuration instead of the encounter's own.
- A Training fight played at a speed other than 41 SPD also stores the optional `playerSpeedStat` (a whole number from 0 to 75), and always replays at it. A Challenge fight may not carry it.
- A replay's menu has an Options button, without a hotkey because `K` plays and pauses there. Opening it pauses the playback.
- A Challenge run's file is format version 2: `playlistId`, `rulesVersion` and `fights`, the fight files in the order played. Its `rulesVersion` joins the encounter and the rules version of every entry of the playlist, so it changes when any fight of the playlist changes. A build from before version 2 refuses the file by its version.

## How seeking works

The simulation cannot run backwards, so playback keeps copies of it. When a replay opens, a background scan re-simulates the whole recording in slices of four milliseconds per frame. It stores a copy of the simulation every two seconds and collects the hit and phase marks. A seek restores the nearest copy at or before its target and steps silently to the target, which is at most two seconds of simulation. A seek cannot go beyond what the scan has read; the timeline draws that part as "not read yet" until the scan arrives. A ten-minute Killer Bee Queen recording takes about ten seconds to read on the development PC.

When the scan finishes, the playback is compared with the file: the same number of hits and the same length. A recording from an older rules version usually differs; the screen then says so and playback continues.

## Where replays are kept

| Shelf | Where | Notes |
| --- | --- | --- |
| Your best challenges | IndexedDB database `dodge-hell-training.replays`, one entry per difficulty (`challenge:<playlistId>`) | Saved automatically when a run beats the stored one |
| Your best trainings | The same database, one entry per encounter (`best:<encounterId>`) | Saved automatically when an attempt beats the stored one |
| Your saved replays | The same database (`saved:<id>`) | No limit; the player renames and deletes them. A loaded Challenge run can be saved here too |
| Bot runs | The folder [`app/replays/`](../app/replays/README.md), files named `bot-*` | Bundled with the app |
| Selected community runs | The same folder, every other file | Bundled with the app; drop a `.json` file in and it is listed. A fight or a Challenge run |

IndexedDB is used because a recording is 0.1 to 4 MB of JSON and `localStorage` holds about 5 MB in total. When the database is unavailable, the Replays screen says so and everything else keeps working; downloading a file always works.

**Which run is best.** A cleared run beats one that was not cleared. Between two cleared runs, fewer hits wins, then the shorter time. Between two runs that were not cleared, the longer survival wins. A run on the current rules version always replaces a best run from another rules version, because the older one can no longer be played back exactly. This is a rule for which replay to keep, not the "Personal best" time of the history panel, which is unchanged.

**Which Challenge run is best.** The run with more fights cleared wins. Between two runs with the same number, fewer hits in the whole run wins. After that, a completed run wins by the shorter total time, and a run that ended in a death wins by the longer last fight. A run always replaces a stored one whose `rulesVersion` differs. This too is only a rule for which replay to keep: the "Best run" line of the Challenge page still comes from its own store.

## Names

A replay is named after what was played: the encounter for a fight, the difficulty for a Challenge run ("Easy", "Normal", "Hard"). The player can rename a saved replay. A card whose name is not that default also shows the encounter or the difficulty in its facts.

Until 2026-12-15 a saved replay got a two-word name derived from its seed. The user found those names unclear, so a saved replay that still carries its seed name is shown under its encounter's name; a name the player typed is kept.
