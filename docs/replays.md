# Replays

A replay is a recording of one Training attempt of a full encounter. It holds the seed and the player's inputs, and the game re-simulates the fight from them, so a file stays small and a playback is exact on the rules version it was recorded on. This page records what the replay system does and the decisions behind it. The user asked for it on 2026-12-14; it replaces plan V46 decisions D-46-2 and D-46-6 and ships deferred item D61 (replay playback controls), as [plan V46's execution record](plan-v46.md#execution-record) notes.

## What a player can do

- **After a fight**, the results panel offers "Watch replay" (plays it at once), "Save replay" (adds it to the saved list) and "Download replay (.json)".
- **The Replays screen**, opened with the Replays button on Home, has four shelves: the best run of each encounter, the saved replays, the house replays and a file loader that also takes a dropped file.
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

- A drill, a debug attempt and a Challenge entry record nothing. Challenge replays stay deferred as [D74](deferred-work.md#d74---challenge-replays).
- A replay never writes attempt history, best times or medals (plan V46, D-46-8).
- The camera rotation and zoom of the recorded player are not stored; the viewer controls both.
- The file format is still version 1. It gained one optional field, `outcome` (`"death"` or `"cleared"`), so files recorded before it still load and show "Recording" where the outcome would be.

## How seeking works

The simulation cannot run backwards, so playback keeps copies of it. When a replay opens, a background scan re-simulates the whole recording in slices of four milliseconds per frame. It stores a copy of the simulation every two seconds and collects the hit and phase marks. A seek restores the nearest copy at or before its target and steps silently to the target, which is at most two seconds of simulation. A seek cannot go beyond what the scan has read; the timeline draws that part as "not read yet" until the scan arrives. A ten-minute Killer Bee Queen recording takes about ten seconds to read on the development PC.

When the scan finishes, the playback is compared with the file: the same number of hits and the same length. A recording from an older rules version usually differs; the screen then says so and playback continues.

## Where replays are kept

| Shelf | Where | Notes |
| --- | --- | --- |
| Best runs | IndexedDB database `dodge-hell-training.replays`, one entry per encounter (`best:<encounterId>`) | Saved automatically when an attempt beats the stored one |
| Saved replays | The same database (`saved:<id>`) | No limit; the player renames and deletes them |
| House replays | The folder [`app/replays/`](../app/replays/README.md) | Bundled with the app; drop a `.json` file in and it is listed |

IndexedDB is used because a recording is 0.1 to 4 MB of JSON and `localStorage` holds about 5 MB in total. When the database is unavailable, the Replays screen says so and everything else keeps working; downloading a file always works.

**Which run is best.** A cleared run beats one that was not cleared. Between two cleared runs, fewer hits wins, then the shorter time. Between two runs that were not cleared, the longer survival wins. A run on the current rules version always replaces a best run from another rules version, because the older one can no longer be played back exactly. This is a rule for which replay to keep, not the "Personal best" time of the history panel, which is unchanged.

## Names

A saved replay gets a two-word name derived from its seed, so the same fight always gets the same name and a list is easier to scan than one of seeds. The player can rename a saved replay.
