# House replays

Every `*.json` file in this folder is bundled with the app and listed under the house replays of the Replays screen. No manifest or code change is needed: drop a file here and it appears. The files are loaded only when the screen opens.

A file must be a replay that the game itself downloaded, or one that the bot recorded (format version 1). A bad file fails the test `src/ui/replays/houseReplays.test.ts`. A recording from an older rules version still plays, but the screen labels it as such.

Each file is shipped to players, so keep them small. The ceiling is 400 KB per file.

To regenerate the bot recordings after a rules change, run this from `app/` once per encounter (`crystal-worm`, `loom`, `patience`):

```
BOT_REPLAY_DIR=replays BOT_MAX_SECONDS=30 BOT_ENCOUNTER=crystal-worm npx vitest run --project node src/game/bot/bot.lab.test.ts
```
