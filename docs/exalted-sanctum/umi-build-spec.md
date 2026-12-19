# Kitsune Umi: The Corrections, Step By Step (C4)

> **Note:** this spec's pixel scales 1057 (8x8 sheets) and 2079 (16x16 sheets) were replaced by 1000 and 2000 after the recreation's client settled the scale (MV-19, [the plan](moonlight-village-plan.md#decisions)). The built data uses `pixelsPerTile` 1000 / Size and 2000 / Size; read every 1057 and 2079 below as those. The spin has also moved: `spinDegreesPerSecond` is now on the appearance, not on the motion, so read each `motion: { ... spinDegreesPerSecond ...}` below as the appearance's.

Written 2026-12-19 for unit C4 of [the Moonlight Village plan](moonlight-village-plan.md). It turns [the review](umi-review.md) into eleven steps. Every value is decided here; if a step leaves a choice open, stop and report it instead of choosing. The reasons are in the review rows that each step names.

The steps were tried, one after the other, on a copy of the work branch at commit `8fdbca5`. After each step the tests that touch this fight, the type check and the lint passed. After step 9 the whole unit suite passed, except `lint/test-presence` and `scripts/mutation-shards`: the first fails on Windows on `main` too, the second because the copy had no `.github` folder. No browser test was run and nobody has looked at the fight on screen.

## Before Step 1

1. Work on a branch that contains commit `8fdbca5`. It has `restSeconds` (a phase field), `path` motion and `hitSquareHalfTiles` (a projectile field). `docs/mechanics.md` describes the first and the last.
2. `hitSquareHalfTiles` is refused beside `body` and on a `staged` shot, so the harmless markers do not get it.
3. `drawGroup`, `playerWithinDegrees` and `body.offsetYTiles` are not used: no source of this fight calls for them. Her position is at her feet, and `positionShare` 1 in `looks.ts` draws her there.

## How To Read The Steps

- A path such as `phases › phase-3-rage › attacks › periodic-ring › cadence` names entries of a list by their `id`; `[0]` is the first entry of a list without ids.
- "Old" is there to check that you are in the right place. Replace the whole value of the field with "New".
- Positions are in tiles; y grows to the south. An attack's places are offsets from the enemy that fires it, which is the room's centre for the controller. A path (`offsetsTiles`) is an offset from the spawn place of the one that walks it.
- The three `umi-*.json` enemy files must stay exactly as `JSON.stringify(data, null, 2)` writes them. The other JSON files keep their present style, short objects on one line.
- Diffs show only the changed lines and one line around them.
- Change a test and its data in the same step. Run the new tests before the data change once: they must fail.
- Use the repository's edit tools, never a shell rewrite. Do not run `npm run verify`, the browser suite or a mutation run; the coordinator does that once at the end.

## Step 1. The room, the real conditions and her size

Review rows 4, 30, 32, 47 and 51. The controller, the boss and the lantern stand at offsets from the spawn place, and the authored places of the attacks are offsets from the same point, so they all move with it; steps 6 to 9 set the ones that were off. Her body is only a size for the walls and the drawing code: nothing strikes her and she hurts nobody by touch. The old one would stop her 1 tile from the walls of the smaller room. It must not fall under 0.1 tiles, or her sprite is not drawn.

### Data

`app/src/game/data/arena.json`:

| Field | Old | New |
| --- | --- | --- |
| `arenas › umi-room › halfWidthTiles` | `10` | `7.5` |
| `arenas › umi-room › halfHeightTiles` | `11` | `9.5` |

`app/src/game/data/encounter.json`:

| Field | Old | New |
| --- | --- | --- |
| `encounters › kitsune-umi › rulesVersion` | `"kitsune-umi-paladin-v6"` | `"kitsune-umi-paladin-v7"` |
| `encounters › kitsune-umi › permanentConditions` | `["sick"]` | `["sick", "silenced", "drought", "petStasis"]` |
| `encounters › kitsune-umi › surviveZone › radiusTiles` | `3` | `2.4` |
| `encounters › kitsune-umi › spawns › placement › offsetTiles › x` | `-0.5` | `0` |
| `encounters › kitsune-umi › spawns › placement › offsetTiles › y` | `-1` | `0` |

`encounters › kitsune-umi › spawns › comment` (old: the present text):

```json
"Four danmaku phases of Kitsune Umi as one fight, 72 s of the survive clock each. Sources and their order: docs/exalted-sanctum/umi-review.md. Coordinates are relative to the centre of the room, 15 x 19 tiles, where the controller stands. The controller spawns each phase's boss and lantern and removes them when the phase ends, so 2 minions are alive at once. The fight clears at 288 s of the survive clock, double speed while the lantern is lit."
```

`app/src/game/data/enemies/umi-boss.json`:

| Field | Old | New |
| --- | --- | --- |
| `body › shape` | `"beveled-octagon"` | `"rectangle"` |
| `body › widthTiles` | `2.375` | `0.2` |
| `body › heightTiles` | `2` | `0.2` |

### Code

`app/src/game/phaser/fx/decor/looks.ts`:

```diff
@@ in: "umi-controller": { kind: "none", accent: c.ink },
   "umi-controller": { kind: "none", accent: c.ink },
-  "umi-boss": boss("kitsune-umi", 7.5),
+  // The extract's idle figure is 16 cells high at 7.83 cells a tile; ours has 17 rows. Her position is at her feet.
+  "umi-boss": boss("kitsune-umi", 8.32, 1),
   "umi-lantern": { kind: "none", accent: c.ink },
```

### Tests

`app/src/game/simulation/survive-zone.test.ts`:

```diff
@@ in: test("only Orrery, Kitsune Umi, Switchyard and Dancer Miko ship zones, and they are their 
     archetype: "umi-lantern",
-    radiusTiles: 3,
+    radiusTiles: 2.4,
     chargeSeconds: 3,
```

Replace the whole of `app/src/game/simulation/kitsune-umi-encounter.test.ts` with:

```ts
import { expect, test } from "vitest";
import { archetypeOf, encounterConfigOf } from "../config/encounter";
import { advanceSimulation, createSimulation } from "./simulation";

// Every expected value is typed from a source named in docs/exalted-sanctum/umi-review.md.
const config = encounterConfigOf("kitsune-umi");
const step = config.simulation.fixedStepSeconds;
const idle = { north: false, south: false, east: false, west: false } as const;
type State = ReturnType<typeof createSimulation>;

/** A looped drill of one phase with a player that cannot be hurt, `seconds` in. */
const drilled = (phaseIndex: number, seed: number, seconds = 0): State => {
  const state = createSimulation(config, seed, { drill: { phaseIndices: [phaseIndex], loop: true } });
  state.debugSettings = { ...state.debugSettings, godMode: true };
  run(state, seconds);
  return state;
};
const run = (state: State, seconds: number) => {
  for (let index = 0; index < Math.round(seconds / step); index++) advanceSimulation(state, step, idle);
};
const enemy = (state: State, id: string) => state.enemies.find((candidate) => candidate.archetypeId === id)!;

test("the fight stands in the centre of the real floor, 15 x 19 tiles, with the real conditions", () => {
  expect(config.arena.shape).toEqual({ kind: "rectangle", centerTiles: { x: 0, y: 0 }, halfWidthTiles: 7.5, halfHeightTiles: 9.5 });
  expect(config.player.spawnTiles).toEqual({ x: 0, y: 3 });
  expect(config.permanentConditions).toEqual(["sick", "silenced", "drought", "petStasis"]);
  expect(enemy(createSimulation(config, 1), "umi-controller").positionTiles).toEqual({ x: 0, y: 0 });
});

test.each([0, 1, 2, 3])("a drill of phase %i spawns the boss and the lantern once, and draws neither helper", (phaseIndex) => {
  expect(drilled(phaseIndex, 1).enemies.map((candidate) => candidate.archetypeId)).toEqual(["umi-controller", "umi-boss", "umi-lantern"]);
  for (const id of ["umi-controller", "umi-lantern"]) expect(archetypeOf(config, id).drawAs).toBe("hidden");
});
```

### Fingerprint

In `app/src/game/config/rules-fingerprint.json`, entry `kitsune-umi`, copy the `sha256` that the failing test prints, and set `rulesVersion` to `kitsune-umi-paladin-v7`. With this specification's data it was `a0dbabec55c5dbedae458dc38850579c2bf48b0df359cee3c43ec00faed382b2`.

### Check and commit

From `app/`:

```sh
npx vitest run --project node src/game/simulation/kitsune-umi-encounter.test.ts src/game/config/kitsune-umi-data.test.ts src/game/config/rules-fingerprint.test.ts src/game/simulation/survive-zone.test.ts src/game/phaser/fx/decor/looks.test.ts src/game/config/probabilistic-bounds.test.ts
npx tsc -b
```

Commit: `fix(umi): centre the fight in the real room and draw Umi at her real size`

The comment of `spawns` already names 72 s and 288 s; step 2 sets them.

## Step 2. Order, length, rests and no pause

Review rows 8, 45, 53 and 55. **First**, in each of `umi-controller.json`, `umi-boss.json` and `umi-lantern.json`, swap the second and the third entry of `phases` (Rage and Remembrance), whole and unchanged. Then make the changes below; the ids in the tables are the new ones. The three playlists drill Rage, which is now index 2.

### Data

`app/src/game/data/encounter.json`:

| Field | Old | New |
| --- | --- | --- |
| `encounters › kitsune-umi › surviveSeconds` | `240` | `288` |

`app/src/game/data/enemies/umi-controller.json`:

| Field | Old | New |
| --- | --- | --- |
| `phases › phase-1-procession › exitAfterClockSeconds`<br>`phases › phase-2-remembrance › exitAfterClockSeconds`<br>`phases › phase-3-rage › exitAfterClockSeconds`<br>`phases › phase-4-finale › exitAfterClockSeconds` | `60` | `72` |
| `phases › phase-1-procession › restSeconds`<br>`phases › phase-2-remembrance › restSeconds`<br>`phases › phase-3-rage › restSeconds` | absent | `4.5` |
| `phases › phase-2-remembrance › id` | `"phase-3-remembrance"` | `"phase-2-remembrance"` |
| `phases › phase-2-remembrance › telegraphSeconds`<br>`phases › phase-3-rage › telegraphSeconds`<br>`phases › phase-4-finale › telegraphSeconds` | `3` | `0` |
| `phases › phase-2-remembrance › spawns › [0] › startPhaseIndex`<br>`phases › phase-2-remembrance › spawns › [1] › startPhaseIndex` | `2` | `1` |
| `phases › phase-3-rage › id` | `"phase-2-rage"` | `"phase-3-rage"` |
| `phases › phase-3-rage › spawns › [0] › startPhaseIndex`<br>`phases › phase-3-rage › spawns › [1] › startPhaseIndex` | `1` | `2` |

`app/src/game/data/enemies/umi-boss.json`:

| Field | Old | New |
| --- | --- | --- |
| `phases › phase-2-remembrance › id` | `"phase-3-remembrance"` | `"phase-2-remembrance"` |
| `phases › phase-2-remembrance › enterAtHpFraction` | `0.5` | `0.75` |
| `phases › phase-2-remembrance › telegraphSeconds`<br>`phases › phase-3-rage › telegraphSeconds`<br>`phases › phase-4-finale › telegraphSeconds` | `3` | `0` |
| `phases › phase-3-rage › id` | `"phase-2-rage"` | `"phase-3-rage"` |
| `phases › phase-3-rage › enterAtHpFraction` | `0.75` | `0.5` |

`app/src/game/data/enemies/umi-lantern.json`:

| Field | Old | New |
| --- | --- | --- |
| `phases › phase-2-remembrance › id` | `"phase-3-remembrance"` | `"phase-2-remembrance"` |
| `phases › phase-2-remembrance › enterAtHpFraction` | `0.5` | `0.75` |
| `phases › phase-3-rage › id` | `"phase-2-rage"` | `"phase-3-rage"` |
| `phases › phase-3-rage › enterAtHpFraction` | `0.75` | `0.5` |

`app/src/game/data/playlists/easy.json`:

| Field | Old | New |
| --- | --- | --- |
| `entries › [6] › drillPhaseIndices` | `[1]` | `[2]` |

`app/src/game/data/playlists/normal.json`:

| Field | Old | New |
| --- | --- | --- |
| `entries › [6] › drillPhaseIndices` | `[1]` | `[2]` |

`app/src/game/data/playlists/hard.json`:

| Field | Old | New |
| --- | --- | --- |
| `entries › [6] › drillPhaseIndices` | `[1]` | `[2]` |

### Tests

`app/src/game/config/kitsune-umi-data.test.ts`:

```diff
@@ in: test("the three cage rings past the sources' four are labelled as ours", () => {
 test("the three cage rings past the sources' four are labelled as ours", () => {
-  const cage = umiController.phases[1]!.attacks.filter((attack) => attack.id.startsWith("cage-"));
+  const cage = umiController.phases[2]!.attacks.filter((attack) => attack.id.startsWith("cage-"));
   expect(cage.map((attack) => [attack.pattern.emitterRadiusTiles, attack.tuningSource])).toEqual([
```

`app/src/game/simulation/survive-zone.test.ts`:

```diff
@@ in: test("only Orrery, Kitsune Umi, Leucoryx, Switchyard and Dancer Miko carry their own norma
     expect(config.surviveSeconds, id).toBe(
-      id === "orrery" ? 210 : id === "kitsune-umi" || id === "switchyard" ? 240 : id === "leucoryx" || id === "dancer-miko" ? 60 : undefined,
+      id === "orrery" ? 210 : id === "kitsune-umi" ? 288 : id === "switchyard" ? 240 : id === "leucoryx" || id === "dancer-miko" ? 60 : undefined,
     );
```

`app/src/game/config/playlists.test.ts`:

```diff
@@ in: const ENTRY_ORDER = [
   ["celestial", undefined],
-  ["kitsune-umi", [1]],
+  ["kitsune-umi", [2]],
 ];
@@ in: test.each([
     ["killer-bee-queen", 3, "phase-4-glaive-circle"],
-    ["kitsune-umi", 1, "phase-2-rage"],
+    ["kitsune-umi", 2, "phase-3-rage"],
   ])("the drilled phase of %s at index %i is %s", (encounterId, index, phaseId) => {
```

`app/src/game/config/challenge-entry.test.ts`:

```diff
@@ in: test("every entry of every shipped playlist resolves with the right goal, drill and a new 
 
-  // On hard the phase's own clock exit and the survive goal fall on the same step: either way it is a clear.
+  // The survive goal (at most 60 s) comes before the phase's own clock exit (72 s).
   test.each(DIFFICULTY_IDS)("the Umi Rage drill on %s stays in Rage and clears at its survive time", (difficulty) => {
-    const { config, drill } = resolveChallengeEntry({ encounterId: "kitsune-umi", difficulty, drillPhaseIndices: [1] });
+    const { config, drill } = resolveChallengeEntry({ encounterId: "kitsune-umi", difficulty, drillPhaseIndices: [2] });
     const state = createSimulation(config, SEED, { drill });
@@ in: test.each(DIFFICULTY_IDS)("the Umi Rage drill on %s stays in Rage and clears at its surviv
     for (let step = 0; step <= steps && state.phase === "playing"; step++) {
-      expect(umi.phaseIndex).toBe(1);
+      expect(umi.phaseIndex).toBe(2);
       // The player stands still and is hit several times a step; this test is about the clock.
```

`app/src/ui/challenge/goal.test.ts`:

```diff
@@ in: test("a drilled survive entry keeps its survive time and names the phase", () => {
 test("a drilled survive entry keeps its survive time and names the phase", () => {
-  const goal = challengeGoalOf({ encounterId: "kitsune-umi", difficulty: "easy", drillPhaseIndices: [1] });
+  const goal = challengeGoalOf({ encounterId: "kitsune-umi", difficulty: "easy", drillPhaseIndices: [2] });
   const seconds = difficultySpecOf("kitsune-umi", "easy").surviveSeconds;
-  expect(goal).toMatchObject({ title: `Survive ${seconds} s`, health: null, detail: "Phase 2 - Rage" });
+  expect(goal).toMatchObject({ title: `Survive ${seconds} s`, health: null, detail: "Phase 3 - Rage" });
 });
```

`app/src/game/replay/replay.test.ts`:

```diff
@@ in: test("a Challenge fight's difficulty and drill are checked", () => {
   expect(() =>
-    validateReplayFile(validFile({ encounterId: "kitsune-umi", challenge: { difficulty: "hard", drillPhaseIndices: [1] } })),
+    validateReplayFile(validFile({ encounterId: "kitsune-umi", challenge: { difficulty: "hard", drillPhaseIndices: [2] } })),
   ).not.toThrow();
```

At the end of `app/src/game/simulation/kitsune-umi-encounter.test.ts` add:

```ts
test("Rage comes next to last, each phase lasts 72 s of the survive clock, and 4.5 s of rest lies between two phases", () => {
  const state = createSimulation(config, 19);
  state.debugSettings = { ...state.debugSettings, godMode: true };
  const rests: number[] = [];
  const entered: string[] = [];
  let restSteps = 0;
  // The player stays on the lantern: the clock runs twice as fast after 3 s, so a phase lasts (72 + 3) / 2 = 37.5 s.
  for (let index = 0; index < 400 * 60 && state.phase === "playing"; index++) {
    const lantern = enemy(state, "umi-lantern") as ReturnType<typeof enemy> | undefined;
    if (lantern) state.player.positionTiles = { ...lantern.positionTiles };
    advanceSimulation(state, step, idle);
    if (enemy(state, "umi-boss")) {
      const { id } = archetypeOf(config, "umi-controller").phases[enemy(state, "umi-controller").phaseIndex]!;
      if (entered.at(-1) !== id) entered.push(id);
      if (restSteps > 0) rests.push(restSteps);
      restSteps = 0;
    } else restSteps++;
  }
  expect(entered).toEqual(["phase-1-procession", "phase-2-remembrance", "phase-3-rage", "phase-4-finale"]);
  for (const rest of rests) expect(Math.abs(rest * step - 4.5)).toBeLessThanOrEqual(2 * step);
  expect(rests).toHaveLength(3);
  expect(state.phase).toBe("cleared");
  expect(config.surviveSeconds).toBe(4 * 72);
  expect(Math.abs(state.elapsedSeconds - (4 * 37.5 + 3 * 4.5))).toBeLessThan(0.5);
});
```

### Fingerprint

In `app/src/game/config/rules-fingerprint.json`, entry `kitsune-umi`, copy the `sha256` that the failing test prints. With this specification's data it was `188e5eccab18c8cbedaf0e417db709fd515bc38d35ac1b5e866e93b14ef36e9f`.

### Check and commit

From `app/`:

```sh
npx vitest run --project node src/game/simulation/kitsune-umi-encounter.test.ts src/game/config/kitsune-umi-data.test.ts src/game/config/rules-fingerprint.test.ts src/game/simulation/survive-zone.test.ts src/game/config/playlists.test.ts src/game/config/challenge-entry.test.ts src/ui/challenge/goal.test.ts src/game/replay/replay.test.ts src/game/config/data-contract.test.ts src/game/config/probabilistic-bounds.test.ts
npx tsc -b
```

Commit: `fix(umi): put Rage next to last, and rest between phases`

In a saved replay or a link, drill index 1 of this fight now means Remembrance. The new rules version already sets such records apart.

## Step 3. Delete the shots that do not exist

Review rows 1, 5 and 19.

### Data

`app/src/game/data/enemies/umi-controller.json`:

- In `phases › phase-2-remembrance › attacks` delete `cage-12-5`, `cage-13-5`, `cage-14-5`, `cage-15-5`.
- In `phases › phase-3-rage › attacks` delete `cage-12-5`, `cage-13-5`, `cage-14-5`, `cage-15-5`.
- In `phases › phase-4-finale › attacks` delete `flame-12`, `flame-10`.

`app/src/game/data/projectiles.json`:

- In `projectiles` delete `umi-cage-12-5`, `umi-cage-13-5`, `umi-cage-14-5`, `umi-cage-15-5`, `umi-flame-12`, `umi-flame-10`.

### Tests

`app/src/game/config/kitsune-umi-data.test.ts`:

```diff
@@ in: "umi-foxfire": {
     appearance: "umi-foxfire",
-    rotationOffset: 45,
-  },
-  "umi-cage-12-5": {
-    from: "Umi Simulator Rage",
-    damage: 100,
-    speed: 6.544984694978735,
-    conditions: [],
-    motion: { kind: "turning", rangeTiles: 19.634954084936204, turnRateDegreesPerSecond: -30 },
-    appearance: "umi-cage",
     rotationOffset: 45,
@@ in: test.each([
 
-test.each([["umi-flame-12", 12], ["umi-flame-10", 10]] as const)("%s circles at its radius, 24 deg/s clockwise, for 3 s", (id, radius) => {
-  const projectile = AUTHORED_PROJECTILES[id]!;
-  if (projectile.type !== "bullet" || projectile.motion.kind !== "turning") throw new Error("a flame must turn");
-  expect(projectile.damageHp).toBe(100);
-  expect(projectile.motion.turnRateDegreesPerSecond).toBe(24);
-  expect(projectile.speedTilesPerSecond).toBeCloseTo((radius * 24 * Math.PI) / 180, 12);
-  expect(projectile.motion.rangeTiles).toBeCloseTo(projectile.speedTilesPerSecond * 3, 12);
-});
-
 test("only the harmless marker flame stays upright whatever its heading", () => {
@@ in: test("the lanes that close a safe place in Procession and Finale are labelled as ours", ()
     [["fence-south-corners", "trainer-authored"], ["fence-north-corners", "trainer-authored"]],
-  ]);
-});
-
-test("the three cage rings past the sources' four are labelled as ours", () => {
-  const cage = umiController.phases[2]!.attacks.filter((attack) => attack.id.startsWith("cage-"));
-  expect(cage.map((attack) => [attack.pattern.emitterRadiusTiles, attack.tuningSource])).toEqual([
-    [9, "fan-game-extracted"],
-    [10, "fan-game-extracted"],
-    [11, "fan-game-extracted"],
-    [12.5, "fan-game-extracted"],
-    [13.5, "trainer-authored"],
-    [14.5, "trainer-authored"],
-    [15.5, "trainer-authored"],
   ]);
```

`app/src/game/phaser/shard-sprite.test.ts`:

```diff
@@ in: test.each([
   "umi-cage-10",
-  "umi-cage-14-5",
+  "umi-cage-11",
   "umi-mine",
@@ in: test.each([
   "umi-explosion-rainbow",
-  "umi-flame-12",
-  "umi-flame-10",
   "umi-star-fast",
```

### Fingerprint

In `app/src/game/config/rules-fingerprint.json`, entry `kitsune-umi`, copy the `sha256` that the failing test prints. With this specification's data it was `b49fecfc2cc6b993cd639fb38a1ce3009830e5e7dfce3d248542dbfd0739041c`.

### Bounds

`app/src/game/config/probabilistic-bounds.test.ts`: copy the two numbers that each failing line prints as "received". They change for every encounter because the bound counts the whole catalog of shots. Add one comment line above `loom:`: `// Kitsune Umi takes the real fight's shots (rules version v7), which changed every figure below; no other encounter's data or behaviour changed.`

### Check and commit

From `app/`:

```sh
npx vitest run --project node src/game/simulation/kitsune-umi-encounter.test.ts src/game/config/kitsune-umi-data.test.ts src/game/config/rules-fingerprint.test.ts src/game/phaser/shard-sprite.test.ts src/game/config/probabilistic-bounds.test.ts
npx tsc -b
```

Commit: `fix(umi): remove the four outer cage rings and the two circling flames`

## Step 4. Draw each shot at its Size

Review rows 3 and 37. Values are `1000 / Size`, and `2000 / Size` for the two curse pictures, rounded to four places. The marker is not in the extract; its 10 was measured. Add the six new appearances **at the end** of `appearances`, in this order; each is a copy of the one its `source` names with another `pixelsPerTile`.

### Data

`app/src/game/data/projectile-appearances.json`:

| Field | Old | New |
| --- | --- | --- |
| `appearances › umi-foxfire › pixelsPerTile`<br>`appearances › umi-wall › pixelsPerTile` | `8` | `10.57` |
| `appearances › umi-cage › pixelsPerTile` | `8` | `8.8083` |
| `appearances › umi-marker › pixelsPerTile` | `8` | `10` |
| `appearances › umi-mine › pixelsPerTile` | `11.428571428571429` | `12.4353` |
| `appearances › umi-fourway › pixelsPerTile`<br>`appearances › umi-rain › pixelsPerTile`<br>`appearances › umi-scythe › pixelsPerTile` | `8` | `9.6091` |
| `appearances › umi-curse › pixelsPerTile` | `11.428571428571429` | `12.2294` |
| `appearances › umi-rain-small › pixelsPerTile` | `11.428571428571429` | `11.1263` |
| `appearances › umi-rain-small › source` | `"umi-rain at the Umi Simulator's image scale 0.7"` | `"umi-rain at Size 95"` |
| `appearances › umi-cage-small › pixelsPerTile` | `10` | `13.2125` |
| `appearances › umi-cage-small › source` | `"umi-cage at the Umi Simulator's image scale 0.8"` | `"umi-cage at Size 80"` |
| `appearances › umi-star › pixelsPerTile` | `8.88888888888889` | `9.6091` |

`appearances › umi-star › source` (old: the present text):

```json
"RealmEye Kitsune Umi page, MV Firework Vortex, https://www.realmeye.com/wiki/kitsune-umi, read 2026-12-16; pixel grid copied exactly; its three shades in grey so that tintCycle colours them, as the page calls these colourful stars"
```

In `appearances` add `umi-foxfire-90`, after `genji-ice-shard-105`:

```json
{"template": "umi-foxfire", "pixelsPerTile": 11.7444, "rotationOffsetDegrees": 45, "palette": {"A": "#F7FF71", "B": "#FF0000", "C": "#FF7426", "D": "#FFBC38", "E": "#FFFFFF"}, "source": "umi-foxfire at Size 90"}
```

In `appearances` add `umi-foxfire-80`, after `umi-foxfire-90`:

```json
{"template": "umi-foxfire", "pixelsPerTile": 13.2125, "rotationOffsetDegrees": 45, "palette": {"A": "#F7FF71", "B": "#FF0000", "C": "#FF7426", "D": "#FFBC38", "E": "#FFFFFF"}, "source": "umi-foxfire at Size 80"}
```

In `appearances` add `umi-wall-110`, after `umi-foxfire-80`:

```json
{"template": "umi-wall", "pixelsPerTile": 9.6091, "rotationOffsetDegrees": 45, "palette": {"A": "#FF7426", "B": "#FFBC38", "C": "#FFFF5E", "D": "#FFFFFF", "E": "#FF0000"}, "source": "umi-wall at Size 110"}
```

In `appearances` add `umi-cage-90`, after `umi-wall-110`:

```json
{"template": "umi-cage", "pixelsPerTile": 11.7444, "rotationOffsetDegrees": 45, "palette": {"A": "#F7FF71", "B": "#FF7426", "C": "#FFBC38"}, "source": "umi-cage at Size 90"}
```

In `appearances` add `umi-star-125`, after `umi-cage-90`:

```json
{"template": "umi-star", "pixelsPerTile": 8.456, "tintCycle": {"secondsPerColor": 0.5, "colors": ["#E8FF7F", "#FF7F8E", "#D97FFF", "#7FBBFF", "#7FFFAC"]}, "palette": {"A": "#A0A0A0", "B": "#D6D6D6", "C": "#FFFFFF"}, "source": "umi-star at Size 125"}
```

In `appearances` add `umi-curse-180`, after `umi-star-125`:

```json
{"template": "umi-curse", "pixelsPerTile": 11.55, "rotationOffsetDegrees": 45, "tintCycle": {"secondsPerColor": 0.5, "colors": ["#E8FF7F", "#FF7F8E", "#D97FFF", "#7FBBFF", "#7FFFAC"]}, "palette": {"A": "#A0A0A0", "B": "#D6D6D6", "C": "#FFFFFF"}, "source": "umi-curse at Size 180"}
```

`app/src/game/data/projectiles.json`:

| Field | Old | New |
| --- | --- | --- |
| `projectiles › umi-foxfire › appearance`<br>`projectiles › umi-explosion-fast › appearance` | `"umi-foxfire"` | `"umi-foxfire-90"` |
| `projectiles › umi-fence › appearance` | `"umi-cage-small"` | `"umi-cage-90"` |
| `projectiles › umi-explosion-slow › appearance` | `"umi-foxfire"` | `"umi-foxfire-80"` |
| `projectiles › umi-explosion-rainbow › appearance` | `"umi-curse"` | `"umi-curse-180"` |
| `projectiles › umi-star-spiral › appearance` | `"umi-star"` | `"umi-star-125"` |

### Code

`app/src/game/config/validate/appearance.ts`:

```diff
@@
 
-const expectedAppearanceCount = 158;
+const expectedAppearanceCount = 164;
 const expectedAppearanceTemplateCount = 65;
```

### Tests

`app/src/game/config/data.test.ts`:

```diff
@@ in: test("the projectile catalog contains the shipped crystal worm shard", () => {
 
-test("the appearance catalog covers 158 families with 65 templates at 9.0 pixels per tile", () => {
+test("the appearance catalog covers 164 families with 65 templates at 9.0 pixels per tile", () => {
   expect(AUTHORED_APPEARANCES.pixelsPerTile).toBe(9.0);
-  expect(Object.keys(AUTHORED_APPEARANCES.appearances)).toHaveLength(158);
+  expect(Object.keys(AUTHORED_APPEARANCES.appearances)).toHaveLength(164);
   expect(Object.keys(AUTHORED_APPEARANCES.templates)).toHaveLength(65);
```

`app/src/research/taggingOptions.test.ts`:

```diff
@@ in: describe("appearanceOptions", () => {
 describe("appearanceOptions", () => {
-  test("lists exactly the 158 catalog appearances in catalog order", () => {
+  test("lists exactly the 164 catalog appearances in catalog order", () => {
     const options = appearanceOptions();
-    expect(options).toHaveLength(158);
+    expect(options).toHaveLength(164);
     expect(options.map((option) => option.id)).toEqual([
@@ in: test("lists exactly the 158 catalog appearances in catalog order", () => {
       "genji-ice-shard-105",
+      "umi-foxfire-90",
+      "umi-foxfire-80",
+      "umi-wall-110",
+      "umi-cage-90",
+      "umi-star-125",
+      "umi-curse-180",
     ]);
@@ in: test("flags exactly the six bombs", () => {
     ]);
-    expect(options.filter((option) => !option.isBomb)).toHaveLength(152);
+    expect(options.filter((option) => !option.isBomb)).toHaveLength(158);
   });
```

`app/src/game/config/kitsune-umi-data.test.ts`:

```diff
@@ in: "umi-foxfire": {
     motion: { kind: "accelerating", rangeTiles: 20.5, delaySeconds: 0.75, accelerationTilesPerSecondSquared: 1, finalSpeedTilesPerSecond: 4 },
-    appearance: "umi-foxfire",
+    appearance: "umi-foxfire-90",
     rotationOffset: 45,
@@ in: "umi-fence": {
     motion: { kind: "linear", rangeTiles: 15 },
-    appearance: "umi-cage-small",
+    appearance: "umi-cage-90",
     rotationOffset: 45,
@@ in: "umi-explosion-slow": {
     motion: { kind: "accelerating", rangeTiles: 3.39625, delaySeconds: 0.1, accelerationTilesPerSecondSquared: 1, finalSpeedTilesPerSecond: 0.05 },
-    appearance: "umi-foxfire",
+    appearance: "umi-foxfire-80",
     rotationOffset: 45,
@@ in: "umi-explosion-fast": {
     motion: { kind: "accelerating", rangeTiles: 6.256, delaySeconds: 0.2, accelerationTilesPerSecondSquared: 0.7, finalSpeedTilesPerSecond: 0.05 },
-    appearance: "umi-foxfire",
+    appearance: "umi-foxfire-90",
     rotationOffset: 45,
@@ in: "umi-explosion-rainbow": {
     motion: { kind: "linear", rangeTiles: 12 },
-    appearance: "umi-curse",
+    appearance: "umi-curse-180",
     rotationOffset: 45,
@@ in: "umi-star-spiral": {
     motion: { kind: "linear", rangeTiles: 12, spinDegreesPerSecond: -60 },
-    appearance: "umi-star",
+    appearance: "umi-star-125",
   },
@@ in: "umi-spirit-11": {
 
-/** 8 px per tile divided by the fan game's image scale. */
+/** The drawing rule of docs/exalted-sanctum ("Sprite Sizes"): a constant per sheet divided by the extract's Size. */
 const PIXELS_PER_TILE: Record<string, number> = {
-  "umi-mine": 8 / 0.7,
-  "umi-curse": 8 / 0.7,
-  "umi-rain-small": 8 / 0.7,
-  "umi-cage-small": 8 / 0.8,
-  "umi-star": 8 / 0.9,
+  "umi-foxfire": 1057 / 100,
+  "umi-foxfire-90": 1057 / 90,
+  "umi-foxfire-80": 1057 / 80,
+  "umi-cage": 1057 / 120,
+  "umi-cage-90": 1057 / 90,
+  "umi-cage-small": 1057 / 80,
+  "umi-mine": 1057 / 85,
+  "umi-fourway": 1057 / 110,
+  "umi-curse": 2079 / 170,
+  "umi-curse-180": 2079 / 180,
+  "umi-wall": 1057 / 100,
+  "umi-wall-110": 1057 / 110,
+  "umi-rain": 1057 / 110,
+  "umi-rain-small": 1057 / 95,
+  "umi-star": 1057 / 110,
+  "umi-star-125": 1057 / 125,
+  "umi-scythe": 1057 / 110,
+  // Measured in the recordings: the marker is not in the extract.
+  "umi-marker": 10,
 };
@@ in: test.each(Object.entries(SHEET))("%s matches its source", (id, row) => {
   expect(spec.appearance?.id).toBe(row.appearance);
-  expect(spec.appearance?.pixelsPerTile).toBeCloseTo(PIXELS_PER_TILE[row.appearance] ?? 8, 12);
+  expect(spec.appearance?.pixelsPerTile).toBeCloseTo(PIXELS_PER_TILE[row.appearance]!, 3);
   expect(spec.appearance?.rotationOffsetDegrees).toBe(
@@ in: test.each(Object.entries(SHEET))("%s matches its source", (id, row) => {
   const { source } = AUTHORED_APPEARANCES.appearances[row.appearance]!;
-  const copied = /^(umi-[a-z]+) at the Umi Simulator's image scale/.exec(source)?.[1];
+  const copied = /^(umi-[a-z]+) at Size \d+$/.exec(source)?.[1];
   expect(copied === undefined ? source : AUTHORED_APPEARANCES.appearances[copied]!.source).toContain("realmeye.com/wiki/kitsune-umi");
```

### Check and commit

From `app/`:

```sh
npx vitest run --project node src/game/simulation/kitsune-umi-encounter.test.ts src/game/config/kitsune-umi-data.test.ts src/game/config/rules-fingerprint.test.ts src/game/config/data.test.ts src/research/taggingOptions.test.ts src/game/config/validate/appearance.test.ts src/game/phaser/shard-sprite.test.ts src/game/config/probabilistic-bounds.test.ts
npx tsc -b
```

Commit: `fix(umi): draw each shot at the size the extract gives`

The counts in the diffs (158 and 152 before, in code and in two test names) are those of commit `8fdbca5`. If another lane has added appearances since, add 6 to whatever number stands there. The rules fingerprint does not change in this step.

## Step 5. Speeds, ranges, paths, spin and the hit square

Review rows 2, 14, 21, 22, 33 and 54. `umi-row` is new; no attack uses it before step 9. None of these shots has a `body`, and none may get one: the hit square replaces it. The harmless `umi-marker-*` get no hit square. The test that a shot hits exactly where its pixels are drawn goes: after this step no shot that hurts and is drawn turned from its heading still hits by its drawing.

### Data

`app/src/game/data/projectiles.json`:

- In `projectiles › umi-cage-9 › motion` delete `rangeTiles`, `turnRateDegreesPerSecond`.
- In `projectiles › umi-cage-10 › motion` delete `rangeTiles`, `turnRateDegreesPerSecond`.
- In `projectiles › umi-cage-11 › motion` delete `rangeTiles`, `turnRateDegreesPerSecond`.
- In `projectiles › umi-spiral-five › motion` delete `rangeTiles`, `turnRateDegreesPerSecond`.
- In `projectiles › umi-spiral-six › motion` delete `rangeTiles`, `turnRateDegreesPerSecond`.

| Field | Old | New |
| --- | --- | --- |
| `projectiles › umi-foxfire-slow › hitSquareHalfTiles`<br>`projectiles › umi-foxfire › hitSquareHalfTiles`<br>`projectiles › umi-cage-9 › hitSquareHalfTiles`<br>`projectiles › umi-cage-10 › hitSquareHalfTiles`<br>`projectiles › umi-cage-11 › hitSquareHalfTiles`<br>`projectiles › umi-mine › hitSquareHalfTiles`<br>`projectiles › umi-fourway › hitSquareHalfTiles`<br>`projectiles › umi-curse › hitSquareHalfTiles`<br>`projectiles › umi-foxfire-fast › hitSquareHalfTiles`<br>`projectiles › umi-wall › hitSquareHalfTiles`<br>`projectiles › umi-rain-slow › hitSquareHalfTiles`<br>`projectiles › umi-rain-fast › hitSquareHalfTiles`<br>`projectiles › umi-spiral-five › hitSquareHalfTiles`<br>`projectiles › umi-spiral-six › hitSquareHalfTiles`<br>`projectiles › umi-fence › hitSquareHalfTiles`<br>`projectiles › umi-explosion-slow › hitSquareHalfTiles`<br>`projectiles › umi-explosion-fast › hitSquareHalfTiles`<br>`projectiles › umi-explosion-rainbow › hitSquareHalfTiles`<br>`projectiles › umi-star-fast › hitSquareHalfTiles`<br>`projectiles › umi-star-middle › hitSquareHalfTiles`<br>`projectiles › umi-star-slow › hitSquareHalfTiles`<br>`projectiles › umi-star-spiral › hitSquareHalfTiles`<br>`projectiles › umi-wave › hitSquareHalfTiles`<br>`projectiles › umi-wave-short-wait › hitSquareHalfTiles`<br>`projectiles › umi-wave-long-wait › hitSquareHalfTiles`<br>`projectiles › umi-scythe › hitSquareHalfTiles`<br>`projectiles › umi-spirit-13 › hitSquareHalfTiles`<br>`projectiles › umi-spirit-12 › hitSquareHalfTiles`<br>`projectiles › umi-spirit-11 › hitSquareHalfTiles` | absent | `0.5` |
| `projectiles › umi-cage-9 › speedTilesPerSecond` | `4.502282465335691` | `4` |
| `projectiles › umi-cage-9 › motion › kind`<br>`projectiles › umi-cage-10 › motion › kind`<br>`projectiles › umi-cage-11 › motion › kind`<br>`projectiles › umi-spiral-five › motion › kind`<br>`projectiles › umi-spiral-six › motion › kind` | `"turning"` | `"path"` |
| `projectiles › umi-cage-10 › speedTilesPerSecond` | `4.44481133784634` | `4` |
| `projectiles › umi-cage-11 › speedTilesPerSecond` | `4.399989710910074` | `4` |
| `projectiles › umi-mine › motion › spinDegreesPerSecond`<br>`projectiles › umi-star-fast › motion › spinDegreesPerSecond`<br>`projectiles › umi-star-middle › motion › spinDegreesPerSecond`<br>`projectiles › umi-star-slow › motion › spinDegreesPerSecond`<br>`projectiles › umi-star-spiral › motion › spinDegreesPerSecond` | `-60` | `159` |
| `projectiles › umi-wall › source` | the present text | `"Exalted Sanctum snapshot 2026-12-18, MV Pattern Helper 3 projectile 28: 80 damage, 4 tiles/s, 5 s, Size 100. Spin: Rotation 240, read as milliseconds a radian"` |
| `projectiles › umi-wall › speedTilesPerSecond` | `3.5` | `4` |
| `projectiles › umi-wall › motion › rangeTiles` | `22.5` | `20` |
| `projectiles › umi-wall › motion › spinDegreesPerSecond` | `-60` | `239` |
| `projectiles › umi-rain-slow › source` | the present text | `"RealmEye wiki, Kitsune Umi, Procession (read 2026-12-17): 60 damage, Curse 2.4 s, 2 tiles/s, range 20 tiles"` |
| `projectiles › umi-rain-slow › motion › rangeTiles`<br>`projectiles › umi-rain-fast › motion › rangeTiles` | `22` | `20` |
| `projectiles › umi-rain-fast › source` | the present text | `"RealmEye wiki, Kitsune Umi, Procession (read 2026-12-17): 60 damage, Curse 2.4 s, 3.5 tiles/s, range 20 tiles"` |
| `projectiles › umi-fence › source` | the present text | `"RealmEye wiki, Kitsune Umi, Finale (read 2026-12-17): 60 damage, Curse 1 s, 4 tiles/s, range 12 tiles"` |
| `projectiles › umi-fence › motion › rangeTiles` | `15` | `12` |

`projectiles › umi-cage-9 › source` (old: the present text):

```json
"RealmEye wiki, Kitsune Umi, Rage (read 2026-12-17): 70 damage, 4 tiles/s, range 12.6 tiles, turning -45 deg. Path: the Exalted Sanctum snapshot 2026-12-18, MV Pattern Helper 4 projectile 13, fitted with four legs to within 0.05 tiles"
```

`projectiles › umi-cage-9 › motion › legs` (old: absent (put it after `kind`)):

```json
[{"seconds": 0.7833333333, "turnRateDegreesPerSecond": -28.4831, "endSpeedTilesPerSecond": 4.0761}, {"seconds": 0.7833333333, "turnRateDegreesPerSecond": -27.4965, "endSpeedTilesPerSecond": 4.2962}, {"seconds": 0.7833333333, "turnRateDegreesPerSecond": -25.8824, "endSpeedTilesPerSecond": 4.6398}, {"seconds": 0.7833333333, "turnRateDegreesPerSecond": -24.0844, "endSpeedTilesPerSecond": 5.0821}]
```

`projectiles › umi-cage-10 › source` (old: the present text):

```json
"RealmEye wiki, Kitsune Umi, Rage (read 2026-12-17): 100 damage, 4 tiles/s, range 14.1 tiles, turning 45 deg. Path: the Exalted Sanctum snapshot 2026-12-18, MV Pattern Helper 4 projectile 14, fitted with four legs to within 0.05 tiles"
```

`projectiles › umi-cage-10 › motion › legs` (old: absent (put it after `kind`)):

```json
[{"seconds": 0.8833333333, "turnRateDegreesPerSecond": 25.307, "endSpeedTilesPerSecond": 4.0763}, {"seconds": 0.8833333333, "turnRateDegreesPerSecond": 24.4273, "endSpeedTilesPerSecond": 4.2973}, {"seconds": 0.8833333333, "turnRateDegreesPerSecond": 22.9892, "endSpeedTilesPerSecond": 4.6422}, {"seconds": 0.8833333333, "turnRateDegreesPerSecond": 21.3886, "endSpeedTilesPerSecond": 5.0859}]
```

`projectiles › umi-cage-11 › source` (old: the present text):

```json
"RealmEye wiki, Kitsune Umi, Rage (read 2026-12-17): 100 damage, 4 tiles/s, range 15.7 tiles, turning -45 deg. Path: the Exalted Sanctum snapshot 2026-12-18, MV Pattern Helper 4 projectile 15, fitted with four legs to within 0.05 tiles"
```

`projectiles › umi-cage-11 › motion › legs` (old: absent (put it after `kind`)):

```json
[{"seconds": 0.9833333333, "turnRateDegreesPerSecond": -22.7739, "endSpeedTilesPerSecond": 4.0766}, {"seconds": 0.9833333333, "turnRateDegreesPerSecond": -21.9796, "endSpeedTilesPerSecond": 4.2983}, {"seconds": 0.9833333333, "turnRateDegreesPerSecond": -20.6821, "endSpeedTilesPerSecond": 4.6443}, {"seconds": 0.9833333333, "turnRateDegreesPerSecond": -19.2391, "endSpeedTilesPerSecond": 5.0893}]
```

`projectiles › umi-mine › source` (old: `"RealmEye wiki, Kitsune Umi, Rage (read 2026-12-17): 40 damage, Exposed 5 s, 0.5 tiles/s, range 2.5 tiles. Spin from Umi Simulator (1 deg a step, counter-clockwise)"`):

```json
"RealmEye wiki, Kitsune Umi, Rage (read 2026-12-17): 40 damage, Exposed 5 s, 0.5 tiles/s, range 2.5 tiles. Spin: Rotation 360 of the Exalted Sanctum snapshot 2026-12-18, read as milliseconds a radian"
```

`projectiles › umi-spiral-five › source` (old: the present text):

```json
"RealmEye wiki, Kitsune Umi, Finale (read 2026-12-17): 50 damage, Curse 2.4 s, 1.3 tiles/s, range 13 tiles, turning 65 deg. Path: the Exalted Sanctum snapshot 2026-12-18, fitted with six legs to within 0.05 tiles"
```

`projectiles › umi-spiral-five › motion › legs` (old: absent (put it after `kind`)):

```json
[{"seconds": 1.6666666667, "turnRateDegreesPerSecond": 12.9242, "endSpeedTilesPerSecond": 1.323}, {"seconds": 1.6666666667, "turnRateDegreesPerSecond": 12.5044, "endSpeedTilesPerSecond": 1.3898}, {"seconds": 1.6666666667, "turnRateDegreesPerSecond": 11.8094, "endSpeedTilesPerSecond": 1.4946}, {"seconds": 1.6666666667, "turnRateDegreesPerSecond": 11.0224, "endSpeedTilesPerSecond": 1.6299}, {"seconds": 1.6666666667, "turnRateDegreesPerSecond": 10.2748, "endSpeedTilesPerSecond": 1.789}, {"seconds": 1.6666666667, "turnRateDegreesPerSecond": 9.6276, "endSpeedTilesPerSecond": 1.966}]
```

`projectiles › umi-spiral-six › source` (old: `"RealmEye wiki, Kitsune Umi, Finale (read 2026-12-17): 50 damage, Curse 2.4 s, 1.5 tiles/s, range 15 tiles, turning -65 deg, read as umi-spiral-five's"`):

```json
"RealmEye wiki, Kitsune Umi, Finale (read 2026-12-17): 50 damage, Curse 2.4 s, 1.5 tiles/s, range 15 tiles, turning -65 deg. Path: the Exalted Sanctum snapshot 2026-12-18, fitted with six legs to within 0.05 tiles"
```

`projectiles › umi-spiral-six › motion › legs` (old: absent (put it after `kind`)):

```json
[{"seconds": 1.6666666667, "turnRateDegreesPerSecond": -12.9242, "endSpeedTilesPerSecond": 1.5266}, {"seconds": 1.6666666667, "turnRateDegreesPerSecond": -12.5044, "endSpeedTilesPerSecond": 1.6037}, {"seconds": 1.6666666667, "turnRateDegreesPerSecond": -11.8094, "endSpeedTilesPerSecond": 1.7245}, {"seconds": 1.6666666667, "turnRateDegreesPerSecond": -11.0224, "endSpeedTilesPerSecond": 1.8807}, {"seconds": 1.6666666667, "turnRateDegreesPerSecond": -10.2748, "endSpeedTilesPerSecond": 2.0642}, {"seconds": 1.6666666667, "turnRateDegreesPerSecond": -9.6276, "endSpeedTilesPerSecond": 2.2684}]
```

`projectiles › umi-star-fast › source` (old: `"RealmEye wiki, Kitsune Umi, Finale (read 2026-12-17): 30 damage, Exposed 3 s, 2.3 tiles/s, range 24 tiles. Spin from Umi Simulator (1 deg a step, counter-clockwise)"`):

```json
"RealmEye wiki, Kitsune Umi, Finale (read 2026-12-17): 30 damage, Exposed 3 s, 2.3 tiles/s, range 24 tiles. Spin: Rotation 360 of the Exalted Sanctum snapshot 2026-12-18, read as milliseconds a radian"
```

`projectiles › umi-star-middle › source` (old: `"RealmEye wiki, Kitsune Umi, Finale (read 2026-12-17): 30 damage, Exposed 3 s, 2 tiles/s, range 24 tiles. Spin from Umi Simulator (1 deg a step, counter-clockwise)"`):

```json
"RealmEye wiki, Kitsune Umi, Finale (read 2026-12-17): 30 damage, Exposed 3 s, 2 tiles/s, range 24 tiles. Spin: Rotation 360 of the Exalted Sanctum snapshot 2026-12-18, read as milliseconds a radian"
```

`projectiles › umi-star-slow › source` (old: `"RealmEye wiki, Kitsune Umi, Finale (read 2026-12-17): 30 damage, Exposed 3 s, 1.7 tiles/s, range 24.1 tiles. Spin from Umi Simulator (1 deg a step, counter-clockwise)"`):

```json
"RealmEye wiki, Kitsune Umi, Finale (read 2026-12-17): 30 damage, Exposed 3 s, 1.7 tiles/s, range 24.1 tiles. Spin: Rotation 360 of the Exalted Sanctum snapshot 2026-12-18, read as milliseconds a radian"
```

`projectiles › umi-star-spiral › source` (old: the present text):

```json
"RealmEye wiki, Kitsune Umi, Remembrance (read 2026-12-17): 40 damage, Exposed 4 s, 2.7 tiles/s, range 12 tiles. Spin: Rotation 360 of the Exalted Sanctum snapshot 2026-12-18, read as milliseconds a radian"
```

In `projectiles` add `umi-row`, after `genji-twirl-moving`:

```json
{"source": "Exalted Sanctum snapshot 2026-12-18, MV Pattern Helper 3 projectile 27: 80 damage, 3.5 tiles/s, 6 s, Size 110. Spin: Rotation 240, read as milliseconds a radian", "damageHp": 80, "speedTilesPerSecond": 3.5, "armorPiercing": true, "conditions": [], "appearance": "umi-wall-110", "expiration": "lifetime-only", "hitPolicy": "once-per-shard", "motion": {"kind": "linear", "rangeTiles": 21, "spinDegreesPerSecond": 239}, "hitSquareHalfTiles": 0.5}
```

### Tests

`app/src/game/config/kitsune-umi-data.test.ts`:

```diff
@@ in: "umi-foxfire": {
   },
+  "umi-cage-9": { from: "RealmEye wiki, Kitsune Umi, Rage", damage: 70, speed: 4, conditions: [], appearance: "umi-cage", rotationOffset: 45 },
+  "umi-cage-10": { from: "RealmEye wiki, Kitsune Umi, Rage", damage: 100, speed: 4, conditions: [], appearance: "umi-cage", rotationOffset: 45 },
+  "umi-cage-11": { from: "RealmEye wiki, Kitsune Umi, Rage", damage: 100, speed: 4, conditions: [], appearance: "umi-cage", rotationOffset: 45 },
   "umi-marker-6": { from: "Umi Simulator Rage", damage: 0, speed: 0, conditions: [], staged: 2, next: "umi-mine", appearance: "umi-marker" },
@@ in: "umi-mine": {
     conditions: [{ key: "exposed", seconds: 5 }],
-    motion: { kind: "linear", rangeTiles: 2.5, spinDegreesPerSecond: -60 },
+    motion: { kind: "linear", rangeTiles: 2.5, spinDegreesPerSecond: 159 },
     appearance: "umi-mine",
@@ in: "umi-foxfire-slow": {
   },
-  "umi-wall": {
-    from: "RealmEye wiki, Kitsune Umi, Procession",
+  "umi-row": {
+    from: "Exalted Sanctum snapshot 2026-12-18, MV Pattern Helper 3 projectile 27",
     damage: 80,
@@ in: "umi-wall": {
     conditions: [],
-    motion: { kind: "linear", rangeTiles: 22.5, spinDegreesPerSecond: -60 },
+    motion: { kind: "linear", rangeTiles: 21, spinDegreesPerSecond: 239 },
+    appearance: "umi-wall-110",
+    rotationOffset: 45,
+  },
+  "umi-wall": {
+    from: "Exalted Sanctum snapshot 2026-12-18, MV Pattern Helper 3 projectile 28",
+    damage: 80,
+    speed: 4,
+    conditions: [],
+    motion: { kind: "linear", rangeTiles: 20, spinDegreesPerSecond: 239 },
     appearance: "umi-wall",
@@ in: "umi-rain-slow": {
     conditions: [{ key: "cursed", seconds: 2.4 }],
-    motion: { kind: "linear", rangeTiles: 22 },
+    motion: { kind: "linear", rangeTiles: 20 },
     appearance: "umi-rain",
@@ in: "umi-rain-fast": {
     conditions: [{ key: "cursed", seconds: 2.4 }],
-    motion: { kind: "linear", rangeTiles: 22 },
+    motion: { kind: "linear", rangeTiles: 20 },
     appearance: "umi-rain-small",
@@ in: "umi-spiral-five": {
     conditions: [{ key: "cursed", seconds: 2.4 }],
-    motion: { kind: "turning", rangeTiles: 13, turnRateDegreesPerSecond: 13 },
     appearance: "umi-cage-small",
@@ in: "umi-spiral-six": {
     conditions: [{ key: "cursed", seconds: 2.4 }],
-    motion: { kind: "turning", rangeTiles: 15, turnRateDegreesPerSecond: -13 },
     appearance: "umi-cage-small",
@@ in: "umi-fence": {
     conditions: [{ key: "cursed", seconds: 1 }],
-    motion: { kind: "linear", rangeTiles: 15 },
+    motion: { kind: "linear", rangeTiles: 12 },
     appearance: "umi-cage-90",
@@ in: "umi-star-fast": {
     conditions: [{ key: "exposed", seconds: 3 }],
-    motion: { kind: "linear", rangeTiles: 24, spinDegreesPerSecond: -60 },
+    motion: { kind: "linear", rangeTiles: 24, spinDegreesPerSecond: 159 },
     appearance: "umi-star",
@@ in: "umi-star-middle": {
     conditions: [{ key: "exposed", seconds: 3 }],
-    motion: { kind: "linear", rangeTiles: 24, spinDegreesPerSecond: -60 },
+    motion: { kind: "linear", rangeTiles: 24, spinDegreesPerSecond: 159 },
     appearance: "umi-star",
@@ in: "umi-star-slow": {
     conditions: [{ key: "exposed", seconds: 3 }],
-    motion: { kind: "linear", rangeTiles: 24.1, spinDegreesPerSecond: -60 },
+    motion: { kind: "linear", rangeTiles: 24.1, spinDegreesPerSecond: 159 },
     appearance: "umi-star",
@@ in: "umi-star-spiral": {
     conditions: [{ key: "exposed", seconds: 4 }],
-    motion: { kind: "linear", rangeTiles: 12, spinDegreesPerSecond: -60 },
+    motion: { kind: "linear", rangeTiles: 12, spinDegreesPerSecond: 159 },
     appearance: "umi-star-125",
@@ in: test.each(Object.entries(SHEET))("%s matches its source", (id, row) => {
     });
+  } else if ("motion" in row) {
+    expect(projectile.motion).toEqual(row.motion);
   } else {
-    expect(projectile.motion).toEqual(row.motion);
+    // A shot on a path of the extract: kitsune-umi-encounter.test.ts checks where it ends.
+    expect(projectile.motion.kind).toBe("path");
   }
+  expect(projectile.hitSquareHalfTiles).toBe(id.startsWith("umi-marker") ? undefined : 0.5);
   const spec = projectileOf(encounterConfigOf("kitsune-umi"), id);
@@ in: test.each(Object.entries(SHEET))("%s matches its source", (id, row) => {
   expect(copied === undefined ? source : AUTHORED_APPEARANCES.appearances[copied]!.source).toContain("realmeye.com/wiki/kitsune-umi");
-});
-
-// The wiki gives 4 tiles/s, a 45 degree turn and these damages and ranges; a range is the straight line from start to end.
-test.each([
-  ["umi-cage-9", 9, 70, 12.6, -1],
-  ["umi-cage-10", 10, 100, 14.1, 1],
-  ["umi-cage-11", 11, 100, 15.7, -1],
-] as const)("%s runs a quarter circle of its radius in the wiki's lifetime", (id, radius, damage, wikiRange, direction) => {
-  const projectile = AUTHORED_PROJECTILES[id]!;
-  if (projectile.type !== "bullet" || projectile.motion.kind !== "turning") throw new Error("a cage shot must turn");
-  expect(projectile.source.startsWith("RealmEye wiki, Kitsune Umi, Rage")).toBe(true);
-  expect(projectile.damageHp).toBe(damage);
-  expect(projectile.conditions).toEqual([]);
-  expect(projectile.motion.rangeTiles).toBeCloseTo((radius * Math.PI) / 2, 9);
-  expect(Math.abs(projectile.motion.rangeTiles / projectile.speedTilesPerSecond - wikiRange / 4)).toBeLessThan(0.02);
-  expect(projectile.motion.turnRateDegreesPerSecond * (projectile.motion.rangeTiles / projectile.speedTilesPerSecond)).toBeCloseTo(90 * direction, 6);
-  expect(Math.abs(radius * Math.SQRT2 - wikiRange)).toBeLessThan(0.2);
 });
@@ in: test("staged projectiles must point at an existing non-staged bullet", () => {
   delete bombEntry.motion;
+  delete bombEntry.hitSquareHalfTiles;
   bombEntry.type = "bomb";
@@ in: test("staged projectiles must point at an existing non-staged bullet", () => {
   const chain = clone();
+  delete chain.projectiles["umi-mine"]!.hitSquareHalfTiles;
   chain.projectiles["umi-mine"]!.motion = {
```

`app/src/game/phaser/shard-sprite.test.ts`:

```diff
@@
 import { expect, test } from "vitest";
-import { bulletOf, encounterConfigOf } from "../config/encounter";
-import { advanceShard, createShard, shardOverlapsPlayer } from "../simulation/projectiles";
 import { shardSpriteRotation, shardSpriteTint } from "./shard-sprite";
@@ in: test("a tint cycle takes its colours in turn and starts again; without one the sprite keep
 
-// The fan game's art is drawn turned from its heading, and the mine spins: what hits must be what is drawn.
-test.each([
-  "umi-foxfire-slow",
-  "umi-foxfire",
-  "umi-cage-9",
-  "umi-cage-10",
-  "umi-cage-11",
-  "umi-mine",
-  "umi-fourway",
-  "umi-curse",
-  "umi-foxfire-fast",
-  "umi-wall",
-  "umi-rain-slow",
-  "umi-rain-fast",
-  "umi-spiral-five",
-  "umi-spiral-six",
-  "umi-fence",
-  "umi-explosion-slow",
-  "umi-explosion-fast",
-  "umi-explosion-rainbow",
-  "umi-star-fast",
-  "umi-star-spiral",
-  "umi-wave",
-  "umi-wave-long-wait",
-  "umi-scythe",
-  "umi-spirit-12",
-])("%s hits exactly where its pixels are drawn", (id) => {
-  const umi = encounterConfigOf("kitsune-umi");
-  const projectile = bulletOf(umi, id);
-  const appearance = projectile.appearance!;
-  const dot = 0.01;
-  const config = {
-    ...umi,
-    player: {
-      ...umi.player,
-      verticesTiles: [{ x: -dot, y: -dot }, { x: dot, y: -dot }, { x: dot, y: dot }, { x: -dot, y: dot }],
-    },
-  };
-  const context = { config, collisionBoundingRadiusTiles: 2 };
-  const away = { x: 50, y: 50 };
-  for (const heading of [0, 0.4, Math.PI / 2, 2.5, -1.9]) {
-    const shard = createShard(projectile, 1, { x: 3, y: -2 }, heading);
-    for (let step = 0; step < 70; step++) advanceShard(context, shard, 1 / 60, away, away);
-    const rotation = shardSpriteRotation(appearance, shard.orientationRadians, 0);
-    const at = shard.positionTiles;
-    appearance.pixels.forEach((row, rowIndex) =>
-      row.forEach((colour, column) => {
-        const x = (column + 0.5 - appearance.nativeWidthPixels / 2) / appearance.pixelsPerTile;
-        const y = (rowIndex + 0.5 - appearance.nativeHeightPixels / 2) / appearance.pixelsPerTile;
-        const player = {
-          x: at.x + x * Math.cos(rotation) - y * Math.sin(rotation),
-          y: at.y + x * Math.sin(rotation) + y * Math.cos(rotation),
-        };
-        expect(
-          shardOverlapsPlayer(context, at, at, player, player, shard),
-          `heading ${heading}, pixel ${column},${rowIndex}`,
-        ).toBe(colour !== null);
-      }),
-    );
-  }
-});
-
```

`app/src/research/previewModel.test.ts`:

```diff
@@ in: test("poseAtAge spins a spinning bullet from world angle 0 and leaves its path alone", () 
   const pose = poseAtAge(mine, { x: 1, y: 2 }, Math.PI / 2, 1)!;
-  expect(pose.orientationRadians).toBeCloseTo(-Math.PI / 3, 9);
+  expect(pose.orientationRadians).toBeCloseTo((159 * Math.PI) / 180, 9);
   expect(pose.positionTiles.x).toBeCloseTo(1, 9);
```

In `app/src/game/simulation/kitsune-umi-encounter.test.ts` replace the import lines with:

```ts
import { expect, test } from "vitest";
import { archetypeOf, encounterConfigOf, type BulletSpec } from "../config/encounter";
import { advanceShard, createShard, shardOverlapsPlayer } from "./projectiles";
import { advanceSimulation, createSimulation } from "./simulation";
```

At the end of `app/src/game/simulation/kitsune-umi-encounter.test.ts` add:

```ts
test("every Umi shot that hurts hits within 0.5 tiles of the player on both axes, whatever its drawing", () => {
  const ids = Object.keys(config.projectiles).filter((id) => id.startsWith("umi-") && !id.startsWith("umi-marker"));
  expect(ids).toHaveLength(30);
  const context = { config, collisionBoundingRadiusTiles: 2 };
  const player = { x: 1, y: 2 };
  for (const id of ids)
    for (const [dx, dy, hits] of [
      [0.49, 0, true], [-0.49, 0, true], [0, 0.49, true], [0, -0.49, true], [0.49, 0.49, true],
      [0.51, 0, false], [-0.51, 0, false], [0, 0.51, false], [0, -0.51, false],
    ] as const) {
      const at = { x: player.x + dx, y: player.y + dy };
      const shard = createShard(config.projectiles[id] as BulletSpec, 1, at, 0.7);
      expect(shardOverlapsPlayer(context, at, at, player, player, shard), `${id} at ${dx}, ${dy}`).toBe(hits);
    }
});

// The extract's shots sweep 45 and 65 degrees seen from where they started, at the launch speed times their life.
test.each([
  ["umi-cage-9", -45, 12.56],
  ["umi-cage-10", 45, 14.14],
  ["umi-cage-11", -45, 15.71],
  ["umi-spiral-five", 65, 13],
  ["umi-spiral-six", -65, 15],
] as const)("%s swings %i degrees and ends %f tiles from its start", (id, sweep, distance) => {
  const shard = createShard(config.projectiles[id] as BulletSpec, 1, { x: 0, y: 0 }, 0);
  const far = { x: 99, y: 99 };
  const context = { config, collisionBoundingRadiusTiles: 2 };
  const steps = Math.round(shard.lifetimeSeconds / step);
  for (let index = 0; index < steps; index++) advanceShard(context, shard, step, far, far);
  expect(Math.abs(Math.hypot(shard.positionTiles.x, shard.positionTiles.y) - distance)).toBeLessThan(0.1);
  expect(Math.abs((Math.atan2(shard.positionTiles.y, shard.positionTiles.x) * 180) / Math.PI - sweep)).toBeLessThan(0.5);
});
```

### Fingerprint

In `app/src/game/config/rules-fingerprint.json`, entry `kitsune-umi`, copy the `sha256` that the failing test prints. With this specification's data it was `a6f4b4dc1165e6d50e32d3145d52b6a66380561fd77939486dd5b4294d57a954`.

### Bounds

`app/src/game/config/probabilistic-bounds.test.ts`: copy the two numbers that each failing line prints as "received". They change for every encounter because the bound counts the whole catalog of shots.

### Check and commit

From `app/`:

```sh
npx vitest run --project node src/game/simulation/kitsune-umi-encounter.test.ts src/game/config/kitsune-umi-data.test.ts src/game/config/rules-fingerprint.test.ts src/game/phaser/shard-sprite.test.ts src/research/previewModel.test.ts src/game/config/probabilistic-bounds.test.ts
npx tsc -b
```

Commit: `fix(umi): give each shot the extract's path, speed, range and hit`

## Step 6. Procession

Review rows 14, 15, 17, 24 and 25.

### Data

`app/src/game/data/enemies/umi-controller.json`:

- In `phases › phase-1-procession › attacks` delete `wall-b-edge`.

| Field | Old | New |
| --- | --- | --- |
| `phases › phase-1-procession › attacks › wall-a › tuningSource`<br>`phases › phase-1-procession › attacks › wall-b › tuningSource`<br>`phases › phase-1-procession › attacks › rain-slow › tuningSource`<br>`phases › phase-1-procession › attacks › rain-fast › tuningSource` | `"fan-game-extracted"` | `"footage-measured"` |
| `phases › phase-1-procession › attacks › wall-a › cadence › cooldownAfterLastShotSeconds`<br>`phases › phase-1-procession › attacks › wall-b › cadence › cooldownAfterLastShotSeconds` | `1` | `0.613` |
| `phases › phase-1-procession › attacks › wall-a › cadence › initialDelaySeconds` | `0.6` | `0` |
| `phases › phase-1-procession › attacks › wall-a › volleyOrigins › positionsTiles` | `[{"x": -9, "y": 11}, {"x": -7, "y": 11}, {"x": -5, "y": 11}, {"x": 4, "y": 11}, {"x": 6, "y": 11}, {"x": 8, "y": 11}]` | `[{"x": -8.5, "y": 10}, {"x": -6.5, "y": 10}, {"x": -4.5, "y": 10}, {"x": 4.5, "y": 10}, {"x": 6.5, "y": 10}, {"x": 8.5, "y": 10}]` |
| `phases › phase-1-procession › attacks › wall-b › cadence › initialDelaySeconds` | `1` | `0.4` |
| `phases › phase-1-procession › attacks › wall-b › volleyOrigins › positionsTiles` | `[{"x": -8, "y": 11}, {"x": -6, "y": 11}, {"x": 5, "y": 11}, {"x": 7, "y": 11}]` | `[{"x": -7.5, "y": 10}, {"x": -5.5, "y": 10}, {"x": 5.5, "y": 10}, {"x": 7.5, "y": 10}]` |
| `phases › phase-1-procession › attacks › rain-slow › cadence › cooldownAfterLastShotSeconds`<br>`phases › phase-1-procession › attacks › rain-fast › cadence › cooldownAfterLastShotSeconds` | `1` | `0.86` |
| `phases › phase-1-procession › attacks › rain-slow › cadence › initialDelaySeconds` | `0.6` | `7.5` |
| `phases › phase-1-procession › attacks › rain-fast › cadence › initialDelaySeconds` | `1` | `7.98` |
| `phases › phase-1-procession › spawns › [0] › placement › instances › [0] › offsetTiles › y` | `-9.125` | `-10` |
| `phases › phase-1-procession › spawns › [1] › placement › instances › [0] › offsetTiles › x` | `0.5` | `0` |
| `phases › phase-1-procession › spawns › [1] › placement › instances › [0] › offsetTiles › y` | `0` | `-0.8` |

`phases › phase-1-procession › attacks › rain-slow › volleyOrigins › positionsTiles`, `phases › phase-1-procession › attacks › rain-fast › volleyOrigins › positionsTiles` (old: a list of 9, from {"x": -4, "y": -11} to {"x": 4, "y": -11}):

```json
[{"x": -4, "y": -9.5}, {"x": -3, "y": -9.5}, {"x": -2, "y": -9.5}, {"x": -1, "y": -9.5}, {"x": 0, "y": -9.5}, {"x": 1, "y": -9.5}, {"x": 2, "y": -9.5}, {"x": 3, "y": -9.5}, {"x": 4, "y": -9.5}]
```

In `phases › phase-1-procession › attacks` add `rain-fast-opening`, after `rain-slow`:

```json
{"id": "rain-fast-opening", "projectile": "umi-rain-fast", "tuningSource": "footage-measured", "pattern": {"kind": "spread", "shots": 1, "arcDegrees": 0, "aim": "fixed", "fixedBearingDegrees": 90, "emitterRadiusTiles": 0}, "marks": {"bursts": [[0]], "periodSeconds": 0.614, "stopAfterSeconds": 7.5}, "volleyOrigins": {"positionsTiles": [{"x": -4, "y": -9.5}, {"x": -3, "y": -9.5}, {"x": -2, "y": -9.5}, {"x": -1, "y": -9.5}, {"x": 0, "y": -9.5}, {"x": 1, "y": -9.5}, {"x": 2, "y": -9.5}, {"x": 3, "y": -9.5}, {"x": 4, "y": -9.5}], "jitterTiles": 0, "jitterSteps": 1, "randomSets": [{"weight": 3, "indices": [0, 1, 5]}, {"weight": 3, "indices": [1, 2, 6]}, {"weight": 3, "indices": [2, 3, 7]}, {"weight": 3, "indices": [3, 4]}, {"weight": 2, "indices": [0, 4, 5]}, {"weight": 2, "indices": [1, 5, 6]}, {"weight": 2, "indices": [2, 6, 7]}, {"weight": 2, "indices": [3, 7, 8]}, {"weight": 4, "indices": [0, 4]}, {"weight": 4, "indices": [1, 5]}, {"weight": 4, "indices": [2, 6]}, {"weight": 4, "indices": [3, 7]}]}}
```

`app/src/game/data/enemies/umi-boss.json`:

| Field | Old | New |
| --- | --- | --- |
| `phases › phase-1-procession › movement › offsetsTiles` | `[{"x": 4, "y": 4}, {"x": -4, "y": 12}, {"x": 4, "y": 20}, {"x": -4, "y": 20}, {"x": 4, "y": 12}, {"x": -4, "y": 4}]` | `[{"x": -4, "y": 4}, {"x": 4, "y": 12}, {"x": -4, "y": 20}, {"x": 4, "y": 20}, {"x": -4, "y": 12}, {"x": 4, "y": 4}]` |

`app/src/game/data/enemies/umi-lantern.json`:

| Field | Old | New |
| --- | --- | --- |
| `phases › phase-1-procession › movement › speedTilesPerSecond` | `1.875` | `2.48` |
| `phases › phase-1-procession › movement › offsetsTiles` | `[{"x": 0, "y": -7}, {"x": 0, "y": 9}]` | `[{"x": 0, "y": -7.2}, {"x": 0, "y": 8.8}]` |

### Tests

`app/src/game/config/kitsune-umi-data.test.ts`:

```diff
@@ in: test("only the harmless marker flame stays upright whatever its heading", () => {
 
-test("the lanes that close a safe place in Procession and Finale are labelled as ours", () => {
-  const ours = [umiController.phases[0]!, umiController.phases[3]!].map((phase) =>
-    phase.attacks.filter((attack) => attack.tuningSource !== "fan-game-extracted").map((attack) => [attack.id, attack.tuningSource]),
-  );
-  expect(ours).toEqual([
-    [["wall-b-edge", "trainer-authored"]],
-    [["fence-south-corners", "trainer-authored"], ["fence-north-corners", "trainer-authored"]],
-  ]);
+test("only the corner lanes of the Finale are still labelled as ours", () => {
+  const ours = umiController.phases.flatMap((phase) => phase.attacks.filter((attack) => attack.tuningSource === "trainer-authored").map((attack) => attack.id));
+  expect(ours).toEqual(["fence-south-corners", "fence-north-corners"]);
 });
```

At the end of `app/src/game/simulation/kitsune-umi-encounter.test.ts` add:

```ts
type Point = { x: number; y: number };
/** Runs a drilled phase from its start; returns, per projectile id, every volley with its time and shots. */
const volleysOf = (phaseIndex: number, seed: number, seconds: number, player: Point = { x: 0, y: 3 }) => {
  const state = drilled(phaseIndex, seed);
  const volleys: { at: number; shots: State["shards"] }[] = [];
  // Shots fired as the phase starts are already in the air. Copies, because a marker turns into a mine later.
  if (state.shards.length > 0) volleys.push({ at: 0, shots: state.shards.map((shard) => ({ ...shard })) });
  let nextId = state.nextShardId;
  for (let index = 0; index < Math.round(seconds / step); index++) {
    state.player.positionTiles = { ...player };
    advanceSimulation(state, step, idle);
    const shots = state.shards.filter((shard) => shard.id >= nextId).map((shard) => ({ ...shard }));
    nextId = state.nextShardId;
    if (shots.length > 0) volleys.push({ at: state.elapsedSeconds, shots });
  }
  return (id: string) =>
    volleys.flatMap(({ at, shots }) => {
      const own = shots.filter((shard) => shard.projectileId === id);
      return own.length > 0 ? [{ at, shots: own }] : [];
    });
};
type Volleys = ReturnType<ReturnType<typeof volleysOf>>;
/** Every volley leaves on its beat, to within two steps. */
const expectBeat = (volleys: Volleys, first: number, period: number, fewest: number) => {
  expect(volleys.length).toBeGreaterThanOrEqual(fewest);
  volleys.forEach(({ at }, index) => expect(Math.abs(at - first - period * index), `volley ${index}`).toBeLessThanOrEqual(2 * step + 1e-9));
};
const bearingOf = (shard: State["shards"][number]) => ((((shard.spawnOrientationRadians * 180) / Math.PI) % 360) + 360) % 360;

test("the Procession boss goes left first, bounces at 7.5 tiles/s and fires 12 fast and 4 slow shots at every bounce", () => {
  const state = drilled(0, 23);
  const boss = enemy(state, "umi-boss");
  const points = [[0, -10], [-4, -6], [4, 2], [-4, 10], [4, 10], [-4, 2], [4, -6]] as const;
  const times = [0, 0.754, 2.263, 3.771, 4.838, 6.346, 7.855];
  const seen = times.map(() => Infinity);
  for (let index = 0; index < Math.floor(6 * 8.609 * 60) - 2; index++) {
    advanceSimulation(state, step, idle);
    const late = state.elapsedSeconds - 5 * 8.609139;
    times.forEach((time, point) => {
      if (Math.abs(late - time) <= step)
        seen[point] = Math.min(seen[point]!, Math.hypot(boss.positionTiles.x - points[point]![0], boss.positionTiles.y - points[point]![1]));
    });
  }
  // The wall of our room stops her 0.6 tiles before the ends of the path, which lie on the real room's border.
  seen.forEach((distance, point) => expect(distance, `point ${point}`).toBeLessThan(Math.abs(points[point]![1]) === 10 ? 0.75 : 0.15));
  const of = volleysOf(0, 23, 17);
  for (const [id, count] of [["umi-foxfire-fast", 12], ["umi-foxfire-slow", 4]] as const) {
    const rings = of(id);
    expect(rings).toHaveLength(14);
    rings.forEach(({ at, shots }, index) => {
      expect(shots).toHaveLength(count);
      expect(Math.abs(at - times[index % 7]! - Math.floor(index / 7) * 8.609)).toBeLessThanOrEqual(2 * step);
    });
  }
});

test("the Procession walls rise in ten lanes, every 0.613 s, the second set 0.4 s after the first, at 4 tiles/s", () => {
  const walls = volleysOf(0, 29, 12)("umi-wall");
  const first = walls.filter((_, index) => index % 2 === 0);
  const second = walls.filter((_, index) => index % 2 === 1);
  expectBeat(first, 0, 0.613, 19);
  expectBeat(second, 0.4, 0.613, 19);
  for (const [set, lanes] of [[first, [-8.5, -6.5, -4.5, 4.5, 6.5, 8.5]], [second, [-7.5, -5.5, 5.5, 7.5]]] as const)
    for (const { shots } of set) {
      expect(shots.map((shard) => shard.spawnPositionTiles.x).sort((a, b) => a - b)).toEqual(lanes);
      for (const shard of shots) {
        expect(shard.spawnPositionTiles.y).toBe(10);
        expect(bearingOf(shard)).toBeCloseTo(270, 6);
        expect(shard.lifetimeSeconds).toBeCloseTo(5, 6);
      }
    }
});

test("the Procession opens with fast rain alone, a row every 0.614 s, then drops both rains every 0.86 s", () => {
  const of = volleysOf(0, 31, 30);
  const fast = of("umi-rain-fast");
  const slow = of("umi-rain-slow");
  expectBeat(fast.slice(0, 13), 0, 0.614, 13);
  expectBeat(fast.slice(13), 7.98, 0.86, 25);
  expectBeat(slow, 7.5, 0.86, 26);
  for (const { shots } of [...fast, ...slow]) {
    expect(shots.length).toBeGreaterThanOrEqual(2);
    expect(shots.length).toBeLessThanOrEqual(3);
    for (const shard of shots) {
      expect([-4, -3, -2, -1, 0, 1, 2, 3, 4]).toContain(shard.spawnPositionTiles.x);
      expect(shard.spawnPositionTiles.y).toBe(-9.5);
      expect(bearingOf(shard)).toBeCloseTo(90, 6);
    }
  }
});

test("the Procession lantern goes up and down the middle, 8 tiles each way, at 2.48 tiles/s", () => {
  const state = drilled(0, 31);
  const lantern = enemy(state, "umi-lantern");
  run(state, 1);
  expect(lantern.positionTiles.y).toBeCloseTo(-0.8 - 2.48, 6);
  const ys: number[] = [];
  for (let index = 0; index < 13 * 60; index++) {
    advanceSimulation(state, step, idle);
    expect(lantern.positionTiles.x).toBe(0);
    ys.push(lantern.positionTiles.y);
  }
  expect(Math.min(...ys)).toBeCloseTo(-8, 1);
  expect(Math.max(...ys)).toBeCloseTo(8, 1);
});
```

### Fingerprint

In `app/src/game/config/rules-fingerprint.json`, entry `kitsune-umi`, copy the `sha256` that the failing test prints. With this specification's data it was `b28cca6423cef4259db660c1466ade8aba71e6b534b48d63e069659e33d4279a`.

### Check and commit

From `app/`:

```sh
npx vitest run --project node src/game/simulation/kitsune-umi-encounter.test.ts src/game/config/kitsune-umi-data.test.ts src/game/config/rules-fingerprint.test.ts src/game/config/probabilistic-bounds.test.ts
npx tsc -b
```

Commit: `fix(umi): play Procession as the recordings show it`

## Step 7. Remembrance

Review rows 26 and 27. The 30 places of the orange flame and its first angle are computed so that it is opposite the lantern at 8.1 s; the spirits' places only move by (+0.5, +1), to the new centre.

### Data

`app/src/game/data/enemies/umi-controller.json`:

| Field | Old | New |
| --- | --- | --- |
| `phases › phase-2-remembrance › attacks › cage-9 › tuningSource`<br>`phases › phase-2-remembrance › attacks › cage-10 › tuningSource`<br>`phases › phase-2-remembrance › attacks › cage-11 › tuningSource`<br>`phases › phase-2-remembrance › attacks › orange-flame-scythes › tuningSource`<br>`phases › phase-2-remembrance › attacks › spirits-13 › tuningSource`<br>`phases › phase-2-remembrance › attacks › spirits-12 › tuningSource`<br>`phases › phase-2-remembrance › attacks › spirits-11 › tuningSource` | `"fan-game-extracted"` | `"footage-measured"` |
| `phases › phase-2-remembrance › attacks › cage-9 › cadence › cooldownAfterLastShotSeconds`<br>`phases › phase-2-remembrance › attacks › cage-10 › cadence › cooldownAfterLastShotSeconds`<br>`phases › phase-2-remembrance › attacks › cage-11 › cadence › cooldownAfterLastShotSeconds` | `0.4` | `0.408` |
| `phases › phase-2-remembrance › attacks › cage-9 › cadence › initialDelaySeconds`<br>`phases › phase-2-remembrance › attacks › cage-11 › cadence › initialDelaySeconds` | `0.4` | `0` |
| `phases › phase-2-remembrance › attacks › cage-10 › cadence › initialDelaySeconds` | `0.2` | `0.204` |
| `phases › phase-2-remembrance › attacks › orange-flame-scythes › pattern › initialPhaseDegrees` | `29.6` | `122.6` |
| `phases › phase-2-remembrance › attacks › orange-flame-scythes › cadence › initialDelaySeconds` | `0.45` | `8.1` |
| `phases › phase-2-remembrance › attacks › spirits-13 › cadence › initialDelaySeconds`<br>`phases › phase-2-remembrance › attacks › spirits-12 › cadence › initialDelaySeconds`<br>`phases › phase-2-remembrance › attacks › spirits-11 › cadence › initialDelaySeconds` | `0.45` | `11` |

`phases › phase-2-remembrance › attacks › orange-flame-scythes › volleyOrigins › positionsTiles` (old: a list of 30, from {"x": -4.1704, "y": -4.3954} to {"x": -4.7961, "y": -3.5581}):

```json
[{"x": 3.5849, "y": -3.4854}, {"x": 4.2312, "y": -2.6639}, {"x": 4.6926, "y": -1.726}, {"x": 4.949, "y": -0.7126}, {"x": 4.989, "y": 0.3319}, {"x": 4.8109, "y": 1.3619}, {"x": 4.4227, "y": 2.3324}, {"x": 3.8411, "y": 3.201}, {"x": 3.0916, "y": 3.9296}, {"x": 2.2071, "y": 4.4865}, {"x": 1.226, "y": 4.8474}, {"x": 0.1914, "y": 4.9963}, {"x": -0.8516, "y": 4.9269}, {"x": -1.8573, "y": 4.6422}, {"x": -2.7819, "y": 4.1546}, {"x": -3.5849, "y": 3.4854}, {"x": -4.2312, "y": 2.6639}, {"x": -4.6926, "y": 1.726}, {"x": -4.949, "y": 0.7126}, {"x": -4.989, "y": -0.3319}, {"x": -4.8109, "y": -1.3619}, {"x": -4.4227, "y": -2.3324}, {"x": -3.8411, "y": -3.201}, {"x": -3.0916, "y": -3.9296}, {"x": -2.2071, "y": -4.4865}, {"x": -1.226, "y": -4.8474}, {"x": -0.1914, "y": -4.9963}, {"x": 0.8516, "y": -4.9269}, {"x": 1.8573, "y": -4.6422}, {"x": 2.7819, "y": -4.1546}]
```

`phases › phase-2-remembrance › attacks › spirits-13 › volleyOrigins › positionsTiles` (old: a list of 13, from {"x": 12.1789, "y": 2.9669} to {"x": 8.8831, "y": 8.4047}):

```json
[{"x": 12.6789, "y": 3.9669}, {"x": 13.0701, "y": -2.3797}, {"x": 10.4671, "y": -8.1811}, {"x": 5.4662, "y": -12.1083}, {"x": -0.7869, "y": -13.2616}, {"x": -6.8597, "y": -11.3769}, {"x": -11.3611, "y": -6.8859}, {"x": -13.2598, "y": -0.8174}, {"x": -12.1208, "y": 5.4384}, {"x": -8.2051, "y": 10.4483}, {"x": -2.4097, "y": 13.0646}, {"x": 3.9377, "y": 12.688}, {"x": 9.3831, "y": 9.4047}]
```

`phases › phase-2-remembrance › attacks › spirits-12 › volleyOrigins › positionsTiles` (old: a list of 13, from {"x": 11.2839, "y": 1.2672} to {"x": 8.8805, "y": 6.4837}):

```json
[{"x": 11.7839, "y": 2.2672}, {"x": 11.4877, "y": -3.4688}, {"x": 8.5599, "y": -8.41}, {"x": 3.671, "y": -11.4247}, {"x": -2.0588, "y": -11.8221}, {"x": -7.3169, "y": -9.5112}, {"x": -10.8989, "y": -5.0214}, {"x": -11.984, "y": 0.6188}, {"x": -10.3238, "y": 6.1172}, {"x": -6.2985, "y": 10.2142}, {"x": -0.8303, "y": 11.9712}, {"x": 4.8282, "y": 10.9858}, {"x": 9.3805, "y": 7.4837}]
```

`phases › phase-2-remembrance › attacks › spirits-11 › volleyOrigins › positionsTiles` (old: a list of 13, from {"x": 10.3889, "y": -0.4325} to {"x": 8.8779, "y": 4.5628}):

```json
[{"x": 10.8889, "y": 0.5675}, {"x": 9.9054, "y": -4.5578}, {"x": 6.6526, "y": -8.639}, {"x": 1.8758, "y": -10.7411}, {"x": -3.3307, "y": -10.3825}, {"x": -7.7741, "y": -7.6454}, {"x": -10.4367, "y": -3.1569}, {"x": -10.7083, "y": 2.0549}, {"x": -8.5268, "y": 6.7959}, {"x": -4.3919, "y": 9.9801}, {"x": 0.7492, "y": 10.8779}, {"x": 5.7186, "y": 9.2837}, {"x": 9.3779, "y": 5.5628}]
```

`app/src/game/data/enemies/umi-boss.json`:

| Field | Old | New |
| --- | --- | --- |
| `phases › phase-2-remembrance › attacks › star-spiral › tuningSource`<br>`phases › phase-2-remembrance › attacks › green-flame-wave › tuningSource`<br>`phases › phase-2-remembrance › attacks › green-flame-long-wait › tuningSource`<br>`phases › phase-2-remembrance › attacks › green-flame-short-wait › tuningSource` | `"fan-game-extracted"` | `"footage-measured"` |
| `phases › phase-2-remembrance › attacks › star-spiral › cadence › cooldownAfterLastShotSeconds`<br>`phases › phase-2-remembrance › attacks › green-flame-wave › cadence › cooldownAfterLastShotSeconds`<br>`phases › phase-2-remembrance › attacks › green-flame-long-wait › cadence › cooldownAfterLastShotSeconds`<br>`phases › phase-2-remembrance › attacks › green-flame-short-wait › cadence › cooldownAfterLastShotSeconds` | `0.4` | `0.408` |
| `phases › phase-2-remembrance › attacks › star-spiral › cadence › initialDelaySeconds` | `0.2` | `8.1` |
| `phases › phase-2-remembrance › attacks › green-flame-wave › pattern › perBurstAdvanceDegrees`<br>`phases › phase-2-remembrance › attacks › green-flame-long-wait › pattern › perBurstAdvanceDegrees`<br>`phases › phase-2-remembrance › attacks › green-flame-short-wait › pattern › perBurstAdvanceDegrees` | `28.6` | `28.95` |
| `phases › phase-2-remembrance › attacks › green-flame-wave › cadence › initialDelaySeconds`<br>`phases › phase-2-remembrance › attacks › green-flame-long-wait › cadence › initialDelaySeconds` | `0` | `1.3` |
| `phases › phase-2-remembrance › attacks › green-flame-short-wait › pattern › initialPhaseDegrees` | `107.2` | `107.4` |
| `phases › phase-2-remembrance › attacks › green-flame-short-wait › cadence › initialDelaySeconds` | `0.2` | `1.504` |

### Tests

At the end of `app/src/game/simulation/kitsune-umi-encounter.test.ts` add:

```ts
const degreesOf = (at: Point) => ((Math.atan2(at.y, at.x) * 180) / Math.PI + 360) % 360;
/** The turn from one bearing to another, -180 to 180 degrees, clockwise positive. */
const turnBetween = (from: number, to: number) => ((((to - from + 180) % 360) + 360) % 360) - 180;

/** The three rings of the cage: four shots each every 0.408 s from 9, 10 and 11 tiles, the middle ring the other way and half a beat later. */
const expectCage = (phaseIndex: number) => {
  const of = volleysOf(phaseIndex, 3, 8);
  for (const [id, radius, first, side] of [["umi-cage-9", 9, 0, -90], ["umi-cage-10", 10, 0.204, 90], ["umi-cage-11", 11, 0, -90]] as const) {
    const ring = of(id);
    expectBeat(ring, first, 0.408, 19);
    for (const { shots } of ring) {
      expect(shots).toHaveLength(4);
      for (const shard of shots) {
        expect(Math.hypot(shard.spawnPositionTiles.x, shard.spawnPositionTiles.y)).toBeCloseTo(radius, 6);
        expect(turnBetween(degreesOf(shard.spawnPositionTiles), bearingOf(shard))).toBeCloseTo(side, 6);
      }
    }
  }
  const cages = archetypeOf(config, "umi-controller").phases[phaseIndex]!.attacks.filter(({ id }) => id.startsWith("cage-"));
  expect(cages.map(({ id }) => id)).toEqual(["cage-9", "cage-10", "cage-11"]);
};

test("Remembrance builds up: the cage at once, waves at 1.3 s, stars and scythes at 8.1 s, spirits at 11 s", () => {
  expectCage(1);
  const of = volleysOf(1, 37, 25);
  expectBeat(of("umi-wave"), 1.3, 0.408, 50);
  expectBeat(of("umi-wave-long-wait"), 1.3, 0.408, 50);
  expectBeat(of("umi-wave-short-wait"), 1.504, 0.408, 50);
  expectBeat(of("umi-star-spiral"), 8.1, 0.408, 40);
  expectBeat(of("umi-scythe"), 8.1, 0.6, 28);
  for (const id of ["umi-spirit-13", "umi-spirit-12", "umi-spirit-11"]) expectBeat(of(id), 11, 0.8, 17);
});

test("in Remembrance the lantern and the orange flame circle clockwise at 20 deg/s, 5 tiles out, on opposite sides", () => {
  const state = drilled(1, 31);
  const lantern = enemy(state, "umi-lantern");
  const rings: { spawn: Point; bearings: number[]; lantern: number }[] = [];
  let nextId = state.nextShardId;
  let before = degreesOf(lantern.positionTiles);
  for (let index = 0; index < 40 * 60; index++) {
    advanceSimulation(state, step, idle);
    expect(Math.abs(Math.hypot(lantern.positionTiles.x, lantern.positionTiles.y) - 5)).toBeLessThan(0.03);
    const shots = state.shards.filter((shard) => shard.id >= nextId && shard.projectileId === "umi-scythe");
    nextId = state.nextShardId;
    if (shots.length > 0) rings.push({ spawn: shots[0]!.spawnPositionTiles, bearings: shots.map(bearingOf), lantern: degreesOf(lantern.positionTiles) });
    if (index % 60 === 59) {
      const now = degreesOf(lantern.positionTiles);
      expect(Math.abs(turnBetween(before, now) - 20)).toBeLessThan(0.1);
      before = now;
    }
  }
  expect(rings.length).toBeGreaterThanOrEqual(50);
  for (const ring of rings) {
    expect(Math.hypot(ring.spawn.x, ring.spawn.y)).toBeCloseTo(5, 3);
    expect(ring.bearings).toHaveLength(10);
    expect(Math.abs(Math.abs(turnBetween(ring.lantern, degreesOf(ring.spawn))) - 177.1)).toBeLessThan(1);
    expect(Math.abs(turnBetween(ring.lantern, ring.bearings[0]!) + 10.3)).toBeLessThan(1);
  }
});

test("the Remembrance stars turn 18 degrees a volley and the waves leave 2 tiles from her, 28.95 degrees a beat", () => {
  const of = volleysOf(1, 37, 14);
  const stars = of("umi-star-spiral");
  expect(stars.every(({ shots }) => shots.length === 3)).toBe(true);
  stars.slice(1).forEach(({ shots }, index) => expect(turnBetween(bearingOf(stars[index]!.shots[0]!), bearingOf(shots[0]!))).toBeCloseTo(-18, 6));
  for (const id of ["umi-wave", "umi-wave-long-wait", "umi-wave-short-wait"]) {
    const waves = of(id);
    waves.forEach(({ shots }, index) => {
      expect(shots).toHaveLength(1);
      const { spawnPositionTiles } = shots[0]!;
      expect(Math.hypot(spawnPositionTiles.x, spawnPositionTiles.y)).toBeCloseTo(2, 6);
      expect(turnBetween(degreesOf(spawnPositionTiles), bearingOf(shots[0]!))).toBeCloseTo(0, 6);
      if (index > 0) expect(turnBetween(degreesOf(waves[index - 1]!.shots[0]!.spawnPositionTiles), degreesOf(spawnPositionTiles))).toBeCloseTo(28.95, 6);
    });
  }
});

test("Remembrance rows of three spirits enter from outside and cross the centre, a thirteenth of a turn apart", () => {
  const of = volleysOf(1, 41, 35);
  const [outer, middle, inner] = (["umi-spirit-13", "umi-spirit-12", "umi-spirit-11"] as const).map(of) as [Volleys, Volleys, Volleys];
  expect(middle.length).toBeGreaterThan(26);
  middle.forEach(({ shots }, index) => {
    const shot = shots[0]!;
    expect(Math.hypot(shot.spawnPositionTiles.x, shot.spawnPositionTiles.y)).toBeCloseTo(12, 3);
    expect(Math.abs(Math.abs(turnBetween(degreesOf(shot.spawnPositionTiles), bearingOf(shot))) - 180)).toBeLessThan(0.1);
    if (index > 0) expect(turnBetween(bearingOf(middle[index - 1]!.shots[0]!), bearingOf(shot))).toBeCloseTo(-360 / 13, 6);
    for (const lane of [outer, inner]) {
      const from = lane[index]!.shots[0]!.spawnPositionTiles;
      expect(Math.hypot(from.x - shot.spawnPositionTiles.x, from.y - shot.spawnPositionTiles.y)).toBeCloseTo(Math.hypot(1.2, 1.5), 3);
    }
  });
});
```

### Fingerprint

In `app/src/game/config/rules-fingerprint.json`, entry `kitsune-umi`, copy the `sha256` that the failing test prints. With this specification's data it was `3098a74980e75131ab44d579f833e3e024fcc8dfc08e98df35012153d914744c`.

### Check and commit

From `app/`:

```sh
npx vitest run --project node src/game/simulation/kitsune-umi-encounter.test.ts src/game/config/kitsune-umi-data.test.ts src/game/config/rules-fingerprint.test.ts src/game/config/probabilistic-bounds.test.ts
npx tsc -b
```

Commit: `fix(umi): build Remembrance up over 11 seconds`

## Step 8. Rage

Review rows 10 to 13 and 23.

### Data

`app/src/game/data/enemies/umi-controller.json`:

| Field | Old | New |
| --- | --- | --- |
| `phases › phase-3-rage › attacks › cage-9 › tuningSource`<br>`phases › phase-3-rage › attacks › cage-10 › tuningSource`<br>`phases › phase-3-rage › attacks › cage-11 › tuningSource`<br>`phases › phase-3-rage › attacks › curse-rings › tuningSource` | `"fan-game-extracted"` | `"footage-measured"` |
| `phases › phase-3-rage › attacks › cage-9 › cadence › cooldownAfterLastShotSeconds`<br>`phases › phase-3-rage › attacks › cage-10 › cadence › cooldownAfterLastShotSeconds`<br>`phases › phase-3-rage › attacks › cage-11 › cadence › cooldownAfterLastShotSeconds` | `0.3` | `0.408` |
| `phases › phase-3-rage › attacks › cage-9 › cadence › initialDelaySeconds`<br>`phases › phase-3-rage › attacks › cage-11 › cadence › initialDelaySeconds` | `0.6` | `0` |
| `phases › phase-3-rage › attacks › cage-10 › cadence › initialDelaySeconds` | `0.6` | `0.204` |
| `phases › phase-3-rage › attacks › curse-rings › pattern › arms` | `12` | `15` |
| `phases › phase-3-rage › attacks › curse-rings › pattern › perVolleyAdvanceDegrees` | `-15` | `-12` |
| `phases › phase-3-rage › attacks › curse-rings › cadence › shotIntervalSeconds` | `0.6` | `0.78` |
| `phases › phase-3-rage › attacks › curse-rings › cadence › cooldownAfterLastShotSeconds` | `3.4` | `2.67` |
| `phases › phase-3-rage › attacks › curse-rings › cadence › initialDelaySeconds` | `8.1` | `7.7` |
| `phases › phase-3-rage › attacks › curse-rings › volleyOrigins › companion › chance` | `0.6666666666666666` | `0.7778` |
| `phases › phase-3-rage › attacks › curse-rings › volleyOrigins › companion › stepChoices` | `[1, 2, 3]` | `[4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]` |

`phases › phase-3-rage › attacks › curse-rings › volleyOrigins › positionsTiles` (old: a list of 8, from {"x": 9, "y": -1} to {"x": 6.125, "y": 5.625}):

```json
[{"x": 9.6, "y": 0}, {"x": 9.4542, "y": 1.667}, {"x": 9.021, "y": 3.2834}, {"x": 8.3138, "y": 4.8}, {"x": 7.354, "y": 6.1708}, {"x": 6.1708, "y": 7.354}, {"x": 4.8, "y": 8.3138}, {"x": 3.2834, "y": 9.021}, {"x": 1.667, "y": 9.4542}, {"x": 0, "y": 9.6}, {"x": -1.667, "y": 9.4542}, {"x": -3.2834, "y": 9.021}, {"x": -4.8, "y": 8.3138}, {"x": -6.1708, "y": 7.354}, {"x": -7.354, "y": 6.1708}, {"x": -8.3138, "y": 4.8}, {"x": -9.021, "y": 3.2834}, {"x": -9.4542, "y": 1.667}, {"x": -9.6, "y": 0}, {"x": -9.4542, "y": -1.667}, {"x": -9.021, "y": -3.2834}, {"x": -8.3138, "y": -4.8}, {"x": -7.354, "y": -6.1708}, {"x": -6.1708, "y": -7.354}, {"x": -4.8, "y": -8.3138}, {"x": -3.2834, "y": -9.021}, {"x": -1.667, "y": -9.4542}, {"x": 0, "y": -9.6}, {"x": 1.667, "y": -9.4542}, {"x": 3.2834, "y": -9.021}, {"x": 4.8, "y": -8.3138}, {"x": 6.1708, "y": -7.354}, {"x": 7.354, "y": -6.1708}, {"x": 8.3138, "y": -4.8}, {"x": 9.021, "y": -3.2834}, {"x": 9.4542, "y": -1.667}]
```

`app/src/game/data/enemies/umi-boss.json`:

- In `phases › phase-3-rage › attacks` delete `opening-ring`.

| Field | Old | New |
| --- | --- | --- |
| `phases › phase-3-rage › movement › holdSeconds` | `3` | `1.1` |
| `phases › phase-3-rage › movement › driftSpeedTilesPerSecond` | `1.5` | `3.2` |
| `phases › phase-3-rage › movement › driftSeconds` | `3` | `1.5625` |
| `phases › phase-3-rage › movement › restSeconds` | `2` | `2.1` |
| `phases › phase-3-rage › movement › orbitSeconds` | `4` | `3.97` |
| `phases › phase-3-rage › movement › orbitDegreesPerSecond` | `27` | `28.3` |
| `phases › phase-3-rage › movement › orbitRadiusTiles` | `4.5` | `5` |
| `phases › phase-3-rage › attacks › periodic-ring › tuningSource`<br>`phases › phase-3-rage › attacks › mine-ring-6 › tuningSource`<br>`phases › phase-3-rage › attacks › mine-ring-8 › tuningSource`<br>`phases › phase-3-rage › attacks › mine-ring-12 › tuningSource`<br>`phases › phase-3-rage › attacks › mine-ring-16 › tuningSource`<br>`phases › phase-3-rage › attacks › mine-ring-32 › tuningSource`<br>`phases › phase-3-rage › attacks › mine-ring-48 › tuningSource`<br>`phases › phase-3-rage › attacks › four-way-a › tuningSource`<br>`phases › phase-3-rage › attacks › four-way-b › tuningSource` | `"fan-game-extracted"` | `"footage-measured"` |
| `phases › phase-3-rage › attacks › periodic-ring › pattern › arms` | `12` | `15` |
| `phases › phase-3-rage › attacks › periodic-ring › pattern › initialPhaseDegrees` | `-12` | `0` |
| `phases › phase-3-rage › attacks › periodic-ring › pattern › aim` | absent (put it after `emitterRadiusTiles`) | `"player"` |
| `phases › phase-3-rage › attacks › periodic-ring › cadence › cooldownAfterLastShotSeconds` | `2.5` | `2.02` |
| `phases › phase-3-rage › attacks › periodic-ring › cadence › initialDelaySeconds` | `2.5` | `0` |
| `phases › phase-3-rage › attacks › mine-ring-6 › cadence › cooldownAfterLastShotSeconds`<br>`phases › phase-3-rage › attacks › mine-ring-8 › cadence › cooldownAfterLastShotSeconds`<br>`phases › phase-3-rage › attacks › mine-ring-12 › cadence › cooldownAfterLastShotSeconds`<br>`phases › phase-3-rage › attacks › mine-ring-16 › cadence › cooldownAfterLastShotSeconds`<br>`phases › phase-3-rage › attacks › mine-ring-32 › cadence › cooldownAfterLastShotSeconds`<br>`phases › phase-3-rage › attacks › mine-ring-48 › cadence › cooldownAfterLastShotSeconds` | `6` | `6.07` |
| `phases › phase-3-rage › attacks › mine-ring-6 › cadence › initialDelaySeconds`<br>`phases › phase-3-rage › attacks › mine-ring-8 › cadence › initialDelaySeconds`<br>`phases › phase-3-rage › attacks › mine-ring-12 › cadence › initialDelaySeconds`<br>`phases › phase-3-rage › attacks › mine-ring-16 › cadence › initialDelaySeconds`<br>`phases › phase-3-rage › attacks › mine-ring-32 › cadence › initialDelaySeconds`<br>`phases › phase-3-rage › attacks › mine-ring-48 › cadence › initialDelaySeconds` | `3` | `2.4` |
| `phases › phase-3-rage › attacks › four-way-a › pattern › initialPhaseDegrees` | `20` | `57.5` |
| `phases › phase-3-rage › attacks › four-way-a › pattern › perBurstAdvanceDegrees`<br>`phases › phase-3-rage › attacks › four-way-b › pattern › perBurstAdvanceDegrees` | `-20` | `-15` |
| `phases › phase-3-rage › attacks › four-way-a › cadence › cooldownAfterLastShotSeconds`<br>`phases › phase-3-rage › attacks › four-way-b › cadence › cooldownAfterLastShotSeconds` | `0.7` | `0.61` |
| `phases › phase-3-rage › attacks › four-way-a › cadence › initialDelaySeconds`<br>`phases › phase-3-rage › attacks › four-way-b › cadence › initialDelaySeconds` | `3` | `2.3` |
| `phases › phase-3-rage › attacks › four-way-b › pattern › initialPhaseDegrees` | `40` | `72.5` |

### Tests

In `app/src/game/simulation/kitsune-umi-encounter.test.ts` replace the import lines with:

```ts
import { expect, test } from "vitest";
import { archetypeOf, encounterConfigOf, type BulletSpec } from "../config/encounter";
import { enterPhase } from "./phases";
import { advanceShard, createShard, shardOverlapsPlayer } from "./projectiles";
import { advanceSimulation, createSimulation } from "./simulation";
```

At the end of `app/src/game/simulation/kitsune-umi-encounter.test.ts` add:

```ts
test("Rage has the three cage rings and the lantern in the middle", () => {
  expectCage(2);
  expect(enemy(drilled(2, 5, 10), "umi-lantern").positionTiles).toEqual({ x: 0, y: 0 });
});

test("the Rage boss waits 1.1 s, goes 5 tiles out at 3.2 tiles/s, rests 2.1 s, then circles at 28.3 deg/s counter-clockwise", () => {
  const state = drilled(2, 7);
  const at = () => enemy(state, "umi-boss").positionTiles;
  run(state, 1.1);
  expect(Math.hypot(at().x, at().y)).toBeLessThan(0.01);
  run(state, 1);
  expect(Math.hypot(at().x, at().y)).toBeCloseTo(3.2, 1);
  run(state, 0.6);
  const rest = { ...at() };
  expect(Math.hypot(rest.x, rest.y)).toBeCloseTo(5, 6);
  run(state, 2);
  expect(at()).toEqual(rest);
  // The rest ends at 1.1 + 1.5625 + 2.1 = 4.7625 s; 4.7 s have passed.
  run(state, 1.0625);
  expect(Math.hypot(at().x, at().y)).toBeCloseTo(5, 6);
  expect(Math.abs(turnBetween(degreesOf(rest), degreesOf(at())) + 28.3)).toBeLessThan(0.5);
});

test("Rage's foxfire ring has 15 shots, the first at the player, every 2.02 s from the start", () => {
  const player = { x: 3, y: 6 };
  const rings = volleysOf(2, 5, 20, player)("umi-foxfire");
  expectBeat(rings, 0, 2.02, 10);
  for (const { shots } of rings.slice(1)) {
    expect(shots).toHaveLength(15);
    const from = shots[0]!.spawnPositionTiles;
    const toPlayer = degreesOf({ x: player.x - from.x, y: player.y - from.y });
    expect(Math.abs(turnBetween(toPlayer, bearingOf(shots[0]!)))).toBeLessThan(0.01);
    expect(turnBetween(bearingOf(shots[0]!), bearingOf(shots[1]!))).toBeCloseTo(24, 6);
  }
});

test("Rage's four-way pairs are 15 degrees apart and turn 15 degrees counter-clockwise every 0.61 s from 2.3 s", () => {
  const volleys = volleysOf(2, 13, 10)("umi-fourway");
  expectBeat(volleys, 2.3, 0.61, 12);
  const bearings = volleys.map(({ shots }) => shots.map((shard) => Math.round(bearingOf(shard) * 10) / 10).sort((a, b) => a - b));
  expect(bearings[0]).toEqual([57.5, 72.5, 147.5, 162.5, 237.5, 252.5, 327.5, 342.5]);
  expect(bearings[1]).toEqual([42.5, 57.5, 132.5, 147.5, 222.5, 237.5, 312.5, 327.5]);
});

test("Rage's nova releases 122 harmless markers at 2.4 s and every 6.07 s, which become mines 2 s later, 2.25 tiles a ring", () => {
  const of = volleysOf(2, 11, 16);
  for (const count of [6, 8, 12, 16, 32, 48]) {
    const ring = of(`umi-marker-${count}`);
    expectBeat(ring, 2.4, 6.07, 3);
    for (const { shots } of ring) expect(shots).toHaveLength(count);
  }
  const state = drilled(2, 11, 2.4);
  run(state, 2 * step);
  const release = state.shards.find((shard) => shard.projectileId === "umi-marker-6")!.spawnPositionTiles;
  expect(state.shards.some((shard) => shard.projectileId === "umi-mine")).toBe(false);
  run(state, 2);
  const radii = state.shards
    .filter((shard) => shard.projectileId === "umi-mine")
    .map((mine) => Math.round(Math.hypot(mine.positionTiles.x - release.x, mine.positionTiles.y - release.y) / 2.25));
  expect([0, 1, 2, 3, 4, 5].map((ring) => radii.filter((radius) => radius === ring).length)).toEqual([6, 8, 12, 16, 32, 48]);
});

test("Rage's curse rings have 15 shots and leave from random points 9.6 tiles out every 3.45 s, the second ring 0.78 s later and half a gap on", () => {
  const places = new Set<string>();
  for (const seed of [17, 18, 19, 20]) {
    const rings = volleysOf(2, seed, 25)("umi-curse");
    expectBeat(rings.filter((_, index) => index % 2 === 0), 7.7, 3.45, 5);
    expectBeat(rings.filter((_, index) => index % 2 === 1), 8.48, 3.45, 5);
    rings.forEach(({ shots }, index) => {
      const from = new Set(shots.map(({ spawnPositionTiles: { x, y } }) => `${x},${y}`));
      expect(shots).toHaveLength(15 * from.size);
      expect(from.size).toBeLessThanOrEqual(2);
      for (const { spawnPositionTiles } of shots) expect(Math.hypot(spawnPositionTiles.x, spawnPositionTiles.y)).toBeCloseTo(9.6, 3);
      for (const place of from) places.add(place);
      if (index % 2 === 1) {
        expect(from).toEqual(new Set(rings[index - 1]!.shots.map(({ spawnPositionTiles: { x, y } }) => `${x},${y}`)));
        const offset = (((bearingOf(shots[0]!) - bearingOf(rings[index - 1]!.shots[0]!)) % 24) + 24) % 24;
        expect(offset).toBeCloseTo(12, 6);
      }
    });
  }
  expect(places.size).toBeGreaterThan(15);
});

test("re-entering Rage does not make the boss jump to another path", () => {
  const state = drilled(2, 7, 6.7);
  const boss = enemy(state, "umi-boss");
  const before = { ...boss.positionTiles };
  enterPhase(state, boss, archetypeOf(config, "umi-boss"), 2);
  run(state, step);
  expect(Math.hypot(boss.positionTiles.x - before.x, boss.positionTiles.y - before.y)).toBeLessThan(0.06);
});
```

### Fingerprint

In `app/src/game/config/rules-fingerprint.json`, entry `kitsune-umi`, copy the `sha256` that the failing test prints. With this specification's data it was `26dee9001f5bf0a9415f5da70ce26d8dcaf0c52368d19d0bb8e7e911384ce767`.

### Bounds

`app/src/game/config/probabilistic-bounds.test.ts`: copy the two numbers that each failing line prints as "received". They change for every encounter because the bound counts the whole catalog of shots.

### Check and commit

From `app/`:

```sh
npx vitest run --project node src/game/simulation/kitsune-umi-encounter.test.ts src/game/config/kitsune-umi-data.test.ts src/game/config/rules-fingerprint.test.ts src/game/config/probabilistic-bounds.test.ts
npx tsc -b
```

Commit: `fix(umi): play Rage as the recordings show it`

## Step 9. Finale

Review rows 6, 7, 18 and 20. The ten new attacks of the controller come first in its list, in the order below. The three `comment` texts of the enemy files describe the finished fight.

### Data

`app/src/game/data/enemies/umi-controller.json`:

- In `phases › phase-4-finale › attacks` delete `fence-south`, `fence-north`, `fence-south-corners`, `fence-north-corners`.

| Field | Old | New |
| --- | --- | --- |
| `phases › phase-4-finale › attacks › explosion-slow-a › tuningSource`<br>`phases › phase-4-finale › attacks › explosion-slow-b › tuningSource`<br>`phases › phase-4-finale › attacks › explosion-fast-a › tuningSource`<br>`phases › phase-4-finale › attacks › explosion-fast-b › tuningSource`<br>`phases › phase-4-finale › attacks › explosion-rainbow-a › tuningSource`<br>`phases › phase-4-finale › attacks › explosion-rainbow-b › tuningSource` | `"fan-game-extracted"` | `"footage-measured"` |
| `phases › phase-4-finale › attacks › explosion-slow-a › cadence › cooldownAfterLastShotSeconds`<br>`phases › phase-4-finale › attacks › explosion-slow-b › cadence › cooldownAfterLastShotSeconds`<br>`phases › phase-4-finale › attacks › explosion-fast-a › cadence › cooldownAfterLastShotSeconds`<br>`phases › phase-4-finale › attacks › explosion-fast-b › cadence › cooldownAfterLastShotSeconds`<br>`phases › phase-4-finale › attacks › explosion-rainbow-a › cadence › cooldownAfterLastShotSeconds`<br>`phases › phase-4-finale › attacks › explosion-rainbow-b › cadence › cooldownAfterLastShotSeconds` | `3` | `3.6` |
| `phases › phase-4-finale › attacks › explosion-slow-a › cadence › initialDelaySeconds`<br>`phases › phase-4-finale › attacks › explosion-slow-b › cadence › initialDelaySeconds`<br>`phases › phase-4-finale › attacks › explosion-fast-a › cadence › initialDelaySeconds`<br>`phases › phase-4-finale › attacks › explosion-fast-b › cadence › initialDelaySeconds` | `12` | `11.9` |
| `phases › phase-4-finale › attacks › explosion-slow-a › volleyOrigins › positionsTiles`<br>`phases › phase-4-finale › attacks › explosion-fast-a › volleyOrigins › positionsTiles`<br>`phases › phase-4-finale › attacks › explosion-rainbow-a › volleyOrigins › positionsTiles` | `[{"x": 7.5, "y": -1}, {"x": -0.5, "y": 7}]` | `[{"x": 7, "y": 0}, {"x": 0, "y": 7}]` |
| `phases › phase-4-finale › attacks › explosion-slow-a › volleyOrigins › warningSeconds`<br>`phases › phase-4-finale › attacks › explosion-slow-b › volleyOrigins › warningSeconds` | `1.5` | `1.2` |
| `phases › phase-4-finale › attacks › explosion-slow-b › volleyOrigins › positionsTiles`<br>`phases › phase-4-finale › attacks › explosion-fast-b › volleyOrigins › positionsTiles`<br>`phases › phase-4-finale › attacks › explosion-rainbow-b › volleyOrigins › positionsTiles` | `[{"x": -8.5, "y": -1}, {"x": -0.5, "y": -9}]` | `[{"x": -7, "y": 0}, {"x": 0, "y": -7}]` |
| `phases › phase-4-finale › attacks › explosion-rainbow-a › cadence › initialDelaySeconds`<br>`phases › phase-4-finale › attacks › explosion-rainbow-b › cadence › initialDelaySeconds` | `30` | `33.5` |

`comment` (old: the present text):

```json
"Hidden, stationary, unkillable and harmless: stands at the centre of the room, runs the four phases and spawns each phase's boss and lantern. Every value and its source: docs/exalted-sanctum/umi-review.md; the steps that set them: docs/exalted-sanctum/umi-build-spec.md. Procession: two walls of shots rise on the left and right while rainbow rain falls between them. Remembrance: a cage of three rings, the ten-shot rings of the orange flame opposite the lantern, and rows of three spirits from outside the room; neither flame is drawn. Rage: the cage and, every 3.45 s, curse rings from one or two random points 9.6 tiles out. Finale: rows of wall flames cross at the north and south, a fence of crossing lines closes in a diamond, and from 11.9 s a pair of explosions goes off every 3.6 s, with coloured rings from the seventh on."
```

In `phases › phase-4-finale › attacks` add `rows-east`, as the first one:

```json
{"id": "rows-east", "projectile": "umi-row", "tuningSource": "footage-measured", "pattern": {"kind": "spread", "shots": 1, "arcDegrees": 0, "aim": "fixed", "fixedBearingDegrees": 0, "emitterRadiusTiles": 0}, "cadence": {"shotsPerBurst": 1, "shotIntervalSeconds": 0.1, "cooldownAfterLastShotSeconds": 0.408, "initialDelaySeconds": 0}, "volleyOrigins": {"positionsTiles": [{"x": -8, "y": -10}, {"x": -8, "y": -8}, {"x": -8, "y": 7}, {"x": -8, "y": 9}], "jitterTiles": 0, "jitterSteps": 1, "randomSets": [{"weight": 1, "indices": [0, 1, 2, 3]}]}}
```

In `phases › phase-4-finale › attacks` add `rows-west`, after `rows-east`:

```json
{"id": "rows-west", "projectile": "umi-row", "tuningSource": "footage-measured", "pattern": {"kind": "spread", "shots": 1, "arcDegrees": 0, "aim": "fixed", "fixedBearingDegrees": 180, "emitterRadiusTiles": 0}, "cadence": {"shotsPerBurst": 1, "shotIntervalSeconds": 0.1, "cooldownAfterLastShotSeconds": 0.408, "initialDelaySeconds": 0}, "volleyOrigins": {"positionsTiles": [{"x": 8, "y": -9}, {"x": 8, "y": -7}, {"x": 8, "y": 8}, {"x": 8, "y": 10}], "jitterTiles": 0, "jitterSteps": 1, "randomSets": [{"weight": 1, "indices": [0, 1, 2, 3]}]}}
```

In `phases › phase-4-finale › attacks` add `fence-south-east-a`, after `rows-west`:

```json
{"id": "fence-south-east-a", "projectile": "umi-fence", "tuningSource": "footage-measured", "pattern": {"kind": "spread", "shots": 1, "arcDegrees": 0, "aim": "fixed", "fixedBearingDegrees": -38, "emitterRadiusTiles": 0}, "cadence": {"shotsPerBurst": 1, "shotIntervalSeconds": 0.1, "cooldownAfterLastShotSeconds": 0.6, "initialDelaySeconds": 2}, "volleyOrigins": {"positionsTiles": [{"x": -1.5, "y": 8}, {"x": 1.5, "y": 8}, {"x": 4.5, "y": 8}], "jitterTiles": 0, "jitterSteps": 1, "randomSets": [{"weight": 1, "indices": [0, 1, 2]}]}}
```

In `phases › phase-4-finale › attacks` add `fence-south-east-b`, after `fence-south-east-a`:

```json
{"id": "fence-south-east-b", "projectile": "umi-fence", "tuningSource": "footage-measured", "pattern": {"kind": "spread", "shots": 1, "arcDegrees": 0, "aim": "fixed", "fixedBearingDegrees": -38, "emitterRadiusTiles": 0}, "cadence": {"shotsPerBurst": 1, "shotIntervalSeconds": 0.1, "cooldownAfterLastShotSeconds": 0.6, "initialDelaySeconds": 2.3}, "volleyOrigins": {"positionsTiles": [{"x": 0, "y": 8}, {"x": 3, "y": 8}, {"x": 6, "y": 8}], "jitterTiles": 0, "jitterSteps": 1, "randomSets": [{"weight": 1, "indices": [0, 1, 2]}]}}
```

In `phases › phase-4-finale › attacks` add `fence-south-west-a`, after `fence-south-east-b`:

```json
{"id": "fence-south-west-a", "projectile": "umi-fence", "tuningSource": "footage-measured", "pattern": {"kind": "spread", "shots": 1, "arcDegrees": 0, "aim": "fixed", "fixedBearingDegrees": -142, "emitterRadiusTiles": 0}, "cadence": {"shotsPerBurst": 1, "shotIntervalSeconds": 0.1, "cooldownAfterLastShotSeconds": 0.6, "initialDelaySeconds": 2}, "volleyOrigins": {"positionsTiles": [{"x": 1.5, "y": 8}, {"x": -1.5, "y": 8}, {"x": -4.5, "y": 8}], "jitterTiles": 0, "jitterSteps": 1, "randomSets": [{"weight": 1, "indices": [0, 1, 2]}]}}
```

In `phases › phase-4-finale › attacks` add `fence-south-west-b`, after `fence-south-west-a`:

```json
{"id": "fence-south-west-b", "projectile": "umi-fence", "tuningSource": "footage-measured", "pattern": {"kind": "spread", "shots": 1, "arcDegrees": 0, "aim": "fixed", "fixedBearingDegrees": -142, "emitterRadiusTiles": 0}, "cadence": {"shotsPerBurst": 1, "shotIntervalSeconds": 0.1, "cooldownAfterLastShotSeconds": 0.6, "initialDelaySeconds": 2.3}, "volleyOrigins": {"positionsTiles": [{"x": 0, "y": 8}, {"x": -3, "y": 8}, {"x": -6, "y": 8}], "jitterTiles": 0, "jitterSteps": 1, "randomSets": [{"weight": 1, "indices": [0, 1, 2]}]}}
```

In `phases › phase-4-finale › attacks` add `fence-north-east-a`, after `fence-south-west-b`:

```json
{"id": "fence-north-east-a", "projectile": "umi-fence", "tuningSource": "footage-measured", "pattern": {"kind": "spread", "shots": 1, "arcDegrees": 0, "aim": "fixed", "fixedBearingDegrees": 38, "emitterRadiusTiles": 0}, "cadence": {"shotsPerBurst": 1, "shotIntervalSeconds": 0.1, "cooldownAfterLastShotSeconds": 0.6, "initialDelaySeconds": 2}, "volleyOrigins": {"positionsTiles": [{"x": -1.5, "y": -8}, {"x": 1.5, "y": -8}, {"x": 4.5, "y": -8}], "jitterTiles": 0, "jitterSteps": 1, "randomSets": [{"weight": 1, "indices": [0, 1, 2]}]}}
```

In `phases › phase-4-finale › attacks` add `fence-north-east-b`, after `fence-north-east-a`:

```json
{"id": "fence-north-east-b", "projectile": "umi-fence", "tuningSource": "footage-measured", "pattern": {"kind": "spread", "shots": 1, "arcDegrees": 0, "aim": "fixed", "fixedBearingDegrees": 38, "emitterRadiusTiles": 0}, "cadence": {"shotsPerBurst": 1, "shotIntervalSeconds": 0.1, "cooldownAfterLastShotSeconds": 0.6, "initialDelaySeconds": 2.3}, "volleyOrigins": {"positionsTiles": [{"x": 0, "y": -8}, {"x": 3, "y": -8}, {"x": 6, "y": -8}], "jitterTiles": 0, "jitterSteps": 1, "randomSets": [{"weight": 1, "indices": [0, 1, 2]}]}}
```

In `phases › phase-4-finale › attacks` add `fence-north-west-a`, after `fence-north-east-b`:

```json
{"id": "fence-north-west-a", "projectile": "umi-fence", "tuningSource": "footage-measured", "pattern": {"kind": "spread", "shots": 1, "arcDegrees": 0, "aim": "fixed", "fixedBearingDegrees": 142, "emitterRadiusTiles": 0}, "cadence": {"shotsPerBurst": 1, "shotIntervalSeconds": 0.1, "cooldownAfterLastShotSeconds": 0.6, "initialDelaySeconds": 2}, "volleyOrigins": {"positionsTiles": [{"x": 1.5, "y": -8}, {"x": -1.5, "y": -8}, {"x": -4.5, "y": -8}], "jitterTiles": 0, "jitterSteps": 1, "randomSets": [{"weight": 1, "indices": [0, 1, 2]}]}}
```

In `phases › phase-4-finale › attacks` add `fence-north-west-b`, after `fence-north-west-a`:

```json
{"id": "fence-north-west-b", "projectile": "umi-fence", "tuningSource": "footage-measured", "pattern": {"kind": "spread", "shots": 1, "arcDegrees": 0, "aim": "fixed", "fixedBearingDegrees": 142, "emitterRadiusTiles": 0}, "cadence": {"shotsPerBurst": 1, "shotIntervalSeconds": 0.1, "cooldownAfterLastShotSeconds": 0.6, "initialDelaySeconds": 2.3}, "volleyOrigins": {"positionsTiles": [{"x": 0, "y": -8}, {"x": -3, "y": -8}, {"x": -6, "y": -8}], "jitterTiles": 0, "jitterSteps": 1, "randomSets": [{"weight": 1, "indices": [0, 1, 2]}]}}
```

`app/src/game/data/enemies/umi-boss.json`:

- In `phases › phase-4-finale › attacks` delete `stars-12-fast`, `stars-12-middle`, `stars-12-slow`, `stars-10-fast`, `stars-10-middle`, `stars-10-slow`.

| Field | Old | New |
| --- | --- | --- |
| `phases › phase-4-finale › attacks › spiral-five › marks › bursts` | `[[3.1]]` | `[[0.1]]` |
| `phases › phase-4-finale › attacks › spiral-five › marks › stopAfterSeconds` | `15.1` | `12.1` |

`comment` (old: the present text):

```json
"Unkillable, harmless and non-blocking; the controller spawns her once per phase. Every value and its source: docs/exalted-sanctum/umi-review.md. Procession: bounces between the walls at 7.5 tiles/s on a closed 8.609 s path and fires a fast ring of 12 and a slow ring of 4 at every bounce. Remembrance: stands at the centre, fires a turning three-armed ring of stars and the waves of the green flame that circles her. Rage: waits, goes 5 tiles out, then rests and circles by turns; fires foxfire rings at the player, the six-ring mine field and the four-way volleys. Finale: stands at the centre, fires a five-armed ring, then from 12.6 s a six-armed ring turning the other way, and a star from a random point 12 tiles out every 1.16 s."
```

In `phases › phase-4-finale › attacks` add `stars-fast`, after `spiral-six`:

```json
{"id": "stars-fast", "projectile": "umi-star-fast", "tuningSource": "fan-game-extracted", "pattern": {"kind": "spread", "shots": 1, "arcDegrees": 0, "aim": "arena-center", "emitterRadiusTiles": 0}, "cadence": {"shotsPerBurst": 1, "shotIntervalSeconds": 0.1, "cooldownAfterLastShotSeconds": 3.48, "initialDelaySeconds": 0}, "volleyOrigins": {"positionsTiles": [{"x": 12, "y": 0}, {"x": 11.8177, "y": 2.0838}, {"x": 11.2763, "y": 4.1042}, {"x": 10.3923, "y": 6}, {"x": 9.1925, "y": 7.7135}, {"x": 7.7135, "y": 9.1925}, {"x": 6, "y": 10.3923}, {"x": 4.1042, "y": 11.2763}, {"x": 2.0838, "y": 11.8177}, {"x": 0, "y": 12}, {"x": -2.0838, "y": 11.8177}, {"x": -4.1042, "y": 11.2763}, {"x": -6, "y": 10.3923}, {"x": -7.7135, "y": 9.1925}, {"x": -9.1925, "y": 7.7135}, {"x": -10.3923, "y": 6}, {"x": -11.2763, "y": 4.1042}, {"x": -11.8177, "y": 2.0838}, {"x": -12, "y": 0}, {"x": -11.8177, "y": -2.0838}, {"x": -11.2763, "y": -4.1042}, {"x": -10.3923, "y": -6}, {"x": -9.1925, "y": -7.7135}, {"x": -7.7135, "y": -9.1925}, {"x": -6, "y": -10.3923}, {"x": -4.1042, "y": -11.2763}, {"x": -2.0838, "y": -11.8177}, {"x": 0, "y": -12}, {"x": 2.0838, "y": -11.8177}, {"x": 4.1042, "y": -11.2763}, {"x": 6, "y": -10.3923}, {"x": 7.7135, "y": -9.1925}, {"x": 9.1925, "y": -7.7135}, {"x": 10.3923, "y": -6}, {"x": 11.2763, "y": -4.1042}, {"x": 11.8177, "y": -2.0838}], "jitterTiles": 0, "jitterSteps": 1, "selection": "random"}}
```

In `phases › phase-4-finale › attacks` add `stars-middle`, after `stars-fast`:

```json
{"id": "stars-middle", "projectile": "umi-star-middle", "tuningSource": "fan-game-extracted", "pattern": {"kind": "spread", "shots": 1, "arcDegrees": 0, "aim": "arena-center", "emitterRadiusTiles": 0}, "cadence": {"shotsPerBurst": 1, "shotIntervalSeconds": 0.1, "cooldownAfterLastShotSeconds": 3.48, "initialDelaySeconds": 1.16}, "volleyOrigins": {"positionsTiles": [{"x": 12, "y": 0}, {"x": 11.8177, "y": 2.0838}, {"x": 11.2763, "y": 4.1042}, {"x": 10.3923, "y": 6}, {"x": 9.1925, "y": 7.7135}, {"x": 7.7135, "y": 9.1925}, {"x": 6, "y": 10.3923}, {"x": 4.1042, "y": 11.2763}, {"x": 2.0838, "y": 11.8177}, {"x": 0, "y": 12}, {"x": -2.0838, "y": 11.8177}, {"x": -4.1042, "y": 11.2763}, {"x": -6, "y": 10.3923}, {"x": -7.7135, "y": 9.1925}, {"x": -9.1925, "y": 7.7135}, {"x": -10.3923, "y": 6}, {"x": -11.2763, "y": 4.1042}, {"x": -11.8177, "y": 2.0838}, {"x": -12, "y": 0}, {"x": -11.8177, "y": -2.0838}, {"x": -11.2763, "y": -4.1042}, {"x": -10.3923, "y": -6}, {"x": -9.1925, "y": -7.7135}, {"x": -7.7135, "y": -9.1925}, {"x": -6, "y": -10.3923}, {"x": -4.1042, "y": -11.2763}, {"x": -2.0838, "y": -11.8177}, {"x": 0, "y": -12}, {"x": 2.0838, "y": -11.8177}, {"x": 4.1042, "y": -11.2763}, {"x": 6, "y": -10.3923}, {"x": 7.7135, "y": -9.1925}, {"x": 9.1925, "y": -7.7135}, {"x": 10.3923, "y": -6}, {"x": 11.2763, "y": -4.1042}, {"x": 11.8177, "y": -2.0838}], "jitterTiles": 0, "jitterSteps": 1, "selection": "random"}}
```

In `phases › phase-4-finale › attacks` add `stars-slow`, after `stars-middle`:

```json
{"id": "stars-slow", "projectile": "umi-star-slow", "tuningSource": "fan-game-extracted", "pattern": {"kind": "spread", "shots": 1, "arcDegrees": 0, "aim": "arena-center", "emitterRadiusTiles": 0}, "cadence": {"shotsPerBurst": 1, "shotIntervalSeconds": 0.1, "cooldownAfterLastShotSeconds": 3.48, "initialDelaySeconds": 2.32}, "volleyOrigins": {"positionsTiles": [{"x": 12, "y": 0}, {"x": 11.8177, "y": 2.0838}, {"x": 11.2763, "y": 4.1042}, {"x": 10.3923, "y": 6}, {"x": 9.1925, "y": 7.7135}, {"x": 7.7135, "y": 9.1925}, {"x": 6, "y": 10.3923}, {"x": 4.1042, "y": 11.2763}, {"x": 2.0838, "y": 11.8177}, {"x": 0, "y": 12}, {"x": -2.0838, "y": 11.8177}, {"x": -4.1042, "y": 11.2763}, {"x": -6, "y": 10.3923}, {"x": -7.7135, "y": 9.1925}, {"x": -9.1925, "y": 7.7135}, {"x": -10.3923, "y": 6}, {"x": -11.2763, "y": 4.1042}, {"x": -11.8177, "y": 2.0838}, {"x": -12, "y": 0}, {"x": -11.8177, "y": -2.0838}, {"x": -11.2763, "y": -4.1042}, {"x": -10.3923, "y": -6}, {"x": -9.1925, "y": -7.7135}, {"x": -7.7135, "y": -9.1925}, {"x": -6, "y": -10.3923}, {"x": -4.1042, "y": -11.2763}, {"x": -2.0838, "y": -11.8177}, {"x": 0, "y": -12}, {"x": 2.0838, "y": -11.8177}, {"x": 4.1042, "y": -11.2763}, {"x": 6, "y": -10.3923}, {"x": 7.7135, "y": -9.1925}, {"x": 9.1925, "y": -7.7135}, {"x": 10.3923, "y": -6}, {"x": 11.2763, "y": -4.1042}, {"x": 11.8177, "y": -2.0838}], "jitterTiles": 0, "jitterSteps": 1, "selection": "random"}}
```

`app/src/game/data/enemies/umi-lantern.json`:

| Field | Old | New |
| --- | --- | --- |
| `phases › phase-4-finale › movement › holdSeconds` | `3` | `0.5` |
| `phases › phase-4-finale › movement › driftSpeedTilesPerSecond` | `1.5` | `2.5` |
| `phases › phase-4-finale › movement › driftSeconds` | `3` | `2` |
| `phases › phase-4-finale › movement › orbitDegreesPerSecond` | `24` | `17.2` |
| `phases › phase-4-finale › movement › orbitRadiusTiles` | `4.5` | `5` |

`comment` (old: the present text):

```json
"Unkillable and harmless, hidden: the anchor of the survive zone, which the zone's own ring shows. The controller spawns it once per phase. Every value and its source: docs/exalted-sanctum/umi-review.md. Procession: up and down the middle, 8 tiles each way, at 2.48 tiles/s. Remembrance: circles the centre clockwise at 20 deg/s, 5 tiles out. Rage: stays at the centre. Finale: goes 5 tiles out in a random direction, then circles counter-clockwise at 17.2 deg/s."
```

### Tests

`app/src/game/config/kitsune-umi-data.test.ts`:

```diff
@@
 import projectilesData from "../data/projectiles.json";
+import umiBoss from "../data/enemies/umi-boss.json";
 import umiController from "../data/enemies/umi-controller.json";
@@ in: test("only the harmless marker flame stays upright whatever its heading", () => {
 
-test("only the corner lanes of the Finale are still labelled as ours", () => {
-  const ours = umiController.phases.flatMap((phase) => phase.attacks.filter((attack) => attack.tuningSource === "trainer-authored").map((attack) => attack.id));
-  expect(ours).toEqual(["fence-south-corners", "fence-north-corners"]);
+test("no attack of the fight is our own invention", () => {
+  for (const archetype of [umiController, umiBoss])
+    for (const attack of archetype.phases.flatMap((phase) => phase.attacks as { id: string; tuningSource: string }[]))
+      expect(["footage-measured", "fan-game-extracted"], attack.id).toContain(attack.tuningSource);
 });
```

In `app/src/game/simulation/kitsune-umi-encounter.test.ts` replace the import lines with:

```ts
import { expect, test } from "vitest";
import { archetypeOf, encounterConfigOf, type BulletSpec } from "../config/encounter";
import { enterPhase } from "./phases";
import { advanceShard, createShard, shardOverlapsPlayer } from "./projectiles";
import { advanceSimulation, createSimulation } from "./simulation";
import { volleyWarningsOf } from "./volley-warnings";
```

At the end of `app/src/game/simulation/kitsune-umi-encounter.test.ts` add:

```ts
const places = (shots: State["shards"]) => shots.map(({ spawnPositionTiles: { x, y } }) => `${x},${y}`).sort();

test("eight rows of wall flames cross the Finale at 7 to 10 tiles north and south, neighbours in opposite directions, all phase long", () => {
  const rows = volleysOf(3, 5, 30)("umi-row");
  expectBeat(rows, 0, 0.408, 73);
  for (const { shots } of rows) {
    expect(shots.filter((shard) => Math.abs(turnBetween(0, bearingOf(shard))) < 1e-6).map((shard) => shard.spawnPositionTiles.y).sort((a, b) => a - b)).toEqual([-10, -8, 7, 9]);
    expect(shots.filter((shard) => Math.abs(turnBetween(180, bearingOf(shard))) < 1e-6).map((shard) => shard.spawnPositionTiles.y).sort((a, b) => a - b)).toEqual([-9, -7, 8, 10]);
  }
  const row = config.projectiles["umi-row"] as BulletSpec;
  expect([row.speedTilesPerSecond, row.damageHp]).toEqual([3.5, 80]);
});

test("the Finale's fence crosses at 38 degrees: six lanes a side, each 0.6 s, neighbours half a beat apart, from 2 s", () => {
  const fence = volleysOf(3, 5, 8)("umi-fence");
  expectBeat(fence, 2, 0.3, 20);
  const crossings = (volley: number) =>
    fence[volley]!.shots
      .filter((shard) => Math.abs(turnBetween(-38, bearingOf(shard))) < 1e-6)
      .map(({ spawnPositionTiles: { x, y } }) => Math.round((y + x * Math.tan((38 * Math.PI) / 180)) * 10) / 10)
      .sort((a, b) => a - b);
  // Where the lanes cross the middle line, as measured in two recordings: 6.9, 8.0, 9.2, 10.4, 11.5 and 12.7.
  expect(crossings(0)).toEqual([6.8, 9.2, 11.5]);
  expect(crossings(1)).toEqual([8, 10.3, 12.7]);
  for (const { shots } of fence) {
    expect(shots).toHaveLength(12);
    // Mirrored left to right and top to bottom.
    for (const mirror of [(p: Point) => ({ x: -p.x, y: p.y }), (p: Point) => ({ x: p.x, y: -p.y })])
      expect(shots.map(({ spawnPositionTiles }) => mirror(spawnPositionTiles)).map(({ x, y }) => `${x + 0},${y + 0}`).sort()).toEqual(
        shots.map(({ spawnPositionTiles: { x, y } }) => `${x + 0},${y + 0}`).sort(),
      );
  }
});

test("the Finale boss turns a five-armed ring one way for 12 s, then a six-armed ring the other way", () => {
  const of = volleysOf(3, 37, 22);
  const five = of("umi-spiral-five");
  const six = of("umi-spiral-six");
  expect(five).toHaveLength(20);
  expectBeat(five, 0.1, 0.605, 20);
  expectBeat(six, 12.6, 0.605, 15);
  expect(five.every(({ shots }) => shots.length === 5)).toBe(true);
  expect(six.every(({ shots }) => shots.length === 6)).toBe(true);
  expect(turnBetween(bearingOf(five[0]!.shots[0]!), bearingOf(five[1]!.shots[0]!))).toBeCloseTo(-18.15, 6);
  expect(turnBetween(bearingOf(six[0]!.shots[0]!), bearingOf(six[1]!.shots[0]!))).toBeCloseTo(18.23, 6);
});

test("the Finale's stars come one every 1.16 s from random points 12 tiles out, straight at the centre, at three speeds in turn", () => {
  const of = volleysOf(3, 41, 35);
  (["umi-star-fast", "umi-star-middle", "umi-star-slow"] as const).forEach((id, index) => {
    const stars = of(id);
    expectBeat(stars, 1.16 * index, 3.48, 9);
    for (const { shots } of stars) {
      expect(shots).toHaveLength(1);
      expect(Math.hypot(shots[0]!.spawnPositionTiles.x, shots[0]!.spawnPositionTiles.y)).toBeCloseTo(12, 3);
      expect(Math.abs(Math.abs(turnBetween(degreesOf(shots[0]!.spawnPositionTiles), bearingOf(shots[0]!))) - 180)).toBeLessThan(0.01);
    }
    expect(new Set(stars.map(({ shots }) => places(shots)[0])).size).toBeGreaterThan(4);
  });
});

test("Finale explosions alternate sides 7 tiles out every 3.6 s from 11.9 s, warned 1.2 s before, with coloured shots from the seventh", () => {
  const warningsAt = (seconds: number) => volleyWarningsOf(drilled(3, 43, seconds)).map(({ positionTiles }) => `${positionTiles.x},${positionTiles.y}`).sort();
  expect(warningsAt(10.6)).toEqual([]);
  expect(warningsAt(10.8)).toEqual(["-7,0", "7,0"]);
  expect(warningsAt(14.4)).toEqual(["0,-7", "0,7"]);
  const of = volleysOf(3, 43, 40);
  for (const [id, first, count] of [["umi-explosion-slow", 11.9, 8], ["umi-explosion-fast", 11.9, 8], ["umi-explosion-rainbow", 33.5, 2]] as const) {
    const volleys = of(id);
    expect(volleys).toHaveLength(count);
    expectBeat(volleys, first, 3.6, count);
    volleys.forEach(({ shots }, index) => {
      expect(shots).toHaveLength(16);
      expect([...new Set(places(shots))]).toEqual(index % 2 === 0 ? ["-7,0", "7,0"] : ["0,-7", "0,7"]);
    });
  }
});

test("a player who stays on the lantern still sees the last stage of the Finale", () => {
  // Lit after 3 s, the phase lasts (72 + 3) / 2 = 37.5 s; the coloured shots start at 33.5 s.
  expect((archetypeOf(config, "umi-controller").phases[3]!.exitAfterClockSeconds! + 3) / 2).toBeGreaterThan(33.5);
});

test("the Finale lantern leaves after 0.5 s and circles at 5 tiles, 17.2 deg/s counter-clockwise", () => {
  const state = drilled(3, 31, 0.5);
  const at = () => enemy(state, "umi-lantern").positionTiles;
  expect(Math.hypot(at().x, at().y)).toBeLessThan(0.05);
  run(state, 2.1);
  expect(Math.hypot(at().x, at().y)).toBeCloseTo(5, 6);
  const start = degreesOf(at());
  run(state, 2);
  expect(Math.hypot(at().x, at().y)).toBeCloseTo(5, 6);
  expect(turnBetween(start, degreesOf(at()))).toBeCloseTo(-34.4, 1);
});

// A corner or an edge of the room must not be safe for long in any phase.
test.each([0, 1, 2, 3])("phase %i hits a player who stands still at any of the eight wall points at least every 12 s", (phaseIndex) => {
  for (const x of [-7.2, 0, 7.2])
    for (const y of [-9.2, 0, 9.2]) {
      if (x === 0 && y === 0) continue;
      const state = drilled(phaseIndex, 5, 12);
      state.debugSettings = { ...state.debugSettings, godMode: false };
      const hitTimes = [state.elapsedSeconds];
      const hits = new Set(state.shards.filter((shard) => shard.hasHitPlayer).map((shard) => shard.id));
      for (let index = 0; index < 40 * 60; index++) {
        state.player.healthHp = 700;
        state.player.positionTiles = { x, y };
        advanceSimulation(state, step, idle);
        for (const shard of state.shards)
          if (shard.hasHitPlayer && !hits.has(shard.id)) {
            hits.add(shard.id);
            hitTimes.push(state.elapsedSeconds);
          }
      }
      hitTimes.push(state.elapsedSeconds);
      expect(Math.max(...hitTimes.slice(1).map((time, index) => time - hitTimes[index]!)), `at ${x}, ${y}`).toBeLessThan(12);
    }
});
```

### Fingerprint

In `app/src/game/config/rules-fingerprint.json`, entry `kitsune-umi`, copy the `sha256` that the failing test prints. With this specification's data it was `fc17eb960e08eea8b2f99e690dd022b71614c0e53cc7bd30e95e318c2134e0ce`.

### Bounds

`app/src/game/config/probabilistic-bounds.test.ts`: copy the two numbers that each failing line prints as "received". They change for every encounter because the bound counts the whole catalog of shots.

### Check and commit

From `app/`:

```sh
npx vitest run --project node src/game/simulation/kitsune-umi-encounter.test.ts src/game/config/kitsune-umi-data.test.ts src/game/config/rules-fingerprint.test.ts src/game/config/probabilistic-bounds.test.ts
npx tsc -b
```

Commit: `fix(umi): add the Finale's wall rows and its real fence`

The test "hits a player who stands still at any of the eight wall points" is the check for safe spots. If it fails, look for a typing error in the data first.

## Step 10. Documents

1. In `docs/mechanics.md` replace everything from the heading `## The Kitsune Umi Encounter (Fan-Game Extraction)` up to, and not including, the heading ``### A Place Shared By Several Attacks (`drawGroup`)`` with:

````md
## The Kitsune Umi Encounter

Kitsune Umi is a survive encounter in the 15 x 19 tile `umi-room` rectangle; its player spawns at (0, 3) with `sick`, `silenced`, `drought` and `petStasis` for the whole attempt. The owner confirmed on 2026-12-16 that permission was given to use the fight, its name and the fan game's sprites, and on 2026-12-17 the same for a second fan game, Umi Practice. Since rules version `kitsune-umi-paladin-v7` every value follows one order of sources, set by the owner: the Exalted Sanctum extract, the RealmEye wiki, recordings of the real fight, Umi Practice, Umi Simulator. [The review](exalted-sanctum/umi-review.md) gives the source of each value and what still differs from the real fight; [the recordings](exalted-sanctum/umi-footage.md) give the measurements. Its goal is 288 s on the survive clock. Its `surviveZone` is the lantern: radius 2.4 tiles, charge 3 s, cap 4.5 s, clock multiplier 2. Only its Rage is in Challenge.

- **Phases.** **Procession**, **Remembrance**, **Rage**, **Finale**, each 72 s of the survive clock from its own entry (`exitAfterClockSeconds`), which is 37.5 s beside the lantern. Between two phases lies a rest of 4.5 s (`restSeconds`), in which the clock stands still. The hidden controller at the centre spawns each phase's boss and lantern and removes them when the rest after the phase ends, so the minion cap is 2; during a rest they stay where they were, idle and untouchable. Shots already in the air fly on. Attacks start with the phase, without a pause.
- **Every shot** hits within 0.5 tiles of the player on both axes, whatever its drawing (`hitSquareHalfTiles`), ignores defence and hits once. Its drawing has the extract's `Size`.
- **Procession.** The boss bounces between the walls at 7.5 tiles/s, left first, on a closed path of 8.609 s from (0, -10); at the start and at every bounce it fires 12 `umi-foxfire-fast` and 4 `umi-foxfire-slow`. `umi-wall` shots (80 HP, 4 tiles/s) rise from y = 10 every 0.613 s, at x = ±4.5, ±6.5 and ±8.5, and 0.4 s later at ±5.5 and ±7.5. For the first 7.5 s a row of `umi-rain-fast` falls every 0.614 s; then rows of both rains fall every 0.86 s, in two or three of the nine columns from x = -4 to 4. The lantern travels 8 tiles up and down at 2.48 tiles/s.
- **Remembrance** builds up: the cage at once, the waves at 1.3 s, the stars and scythes at 8.1 s, the spirits at 11 s. The boss stands at the centre and fires three `umi-star-spiral` every 0.408 s, each volley turned 18 deg counter-clockwise. A green flame, which is not drawn, circles her 2 tiles out and leaves three kinds of `umi-wave`, 28.95 deg further every 0.408 s: one starts at once, one waits 2.5 s, and half a beat later one waits 1.25 s. An orange flame, not drawn either, circles 5 tiles out opposite the lantern and throws ten `umi-scythe` every 0.6 s. Every 0.8 s a row of three `umi-spirit-*` comes in from outside the room, each row 1/13 of a turn counter-clockwise from the last. The lantern circles clockwise at 20 deg/s, 5 tiles out.
- **Rage.** The boss waits 1.1 s at the centre, goes 5 tiles out in a random direction at 3.2 tiles/s, rests 2.1 s, then circles counter-clockwise at 28.3 deg/s for 3.97 s, and repeats rest and circle. Every 2.02 s it fires 15 `umi-foxfire`, the first at the player. At 2.4 s and every 6.07 s it releases six rings of harmless `umi-marker-*` (122 in all), which become `umi-mine` after 2 s. From 2.3 s every 0.61 s it fires four pairs of `umi-fourway`, 15 deg apart, each volley turned 15 deg. From 7.7 s every 3.45 s two rings of 15 `umi-curse`, 0.78 s apart and half a gap turned, leave one or two random points 9.6 tiles out. The lantern stays at the centre.
- **The cage** of Remembrance and Rage has three rings, at 9, 10 and 11 tiles: four `umi-cage-*` each every 0.408 s, the middle ring the other way and half a beat later.
- **Finale.** Eight rows of `umi-row` (80 HP, 3.5 tiles/s) cross the room at 7, 8, 9 and 10 tiles north and south of the centre, neighbours in opposite directions, one shot each every 0.408 s. From 2 s six lanes of `umi-fence` on each side cross at 38 deg and fence in a diamond, each lane every 0.6 s. The boss stands at the centre and fires five `umi-spiral-five` every 0.605 s, then from 12.6 s six `umi-spiral-six` turning the other way. Every 1.16 s one `umi-star-*` comes from a random point 12 tiles out, straight at the centre, at three speeds in turn. From 11.9 s two explosions every 3.6 s, 7 tiles left and right of the centre and then below and above it, marked on the floor for 1.2 s; from the seventh on (33.5 s) eight `umi-explosion-rainbow` join them. The lantern leaves the centre after 0.5 s and circles 5 tiles out, counter-clockwise at 17.2 deg/s.
- **Paths.** The cage and spiral shots follow the extract's curves (`path` motion, fitted to within 0.05 tiles). The page's "turning" is the whole swing of a shot's bearing over its life, seen from where it started: 45 deg for the cage, 65 deg for the spirals.
- **Mechanics this fight brought.** `step` motion holds a straight shot's initial speed until `stepAfterSeconds` and then switches to `speedAfterTilesPerSecond`; an `accelerating` shot may start from rest, and slows down when its final speed is the lower one, which must stay above 0 (the explosion shots end at 0.05 tiles/s); `staged` motion is a harmless first stage that becomes another projectile in place; the ring pattern accepts `perVolleyAdvanceDegrees` and `shotHeadingOffsetDegrees`; `drift-rest-orbit-cycle` movement may wait at its spawn point first (`holdSeconds`); `waypoint-loop` movement follows a closed path of corners at a constant speed; and `volleyOrigins` may draw one place or one weighted set of places per burst group. A `linear` shot may set `spinDegreesPerSecond`: the wall, the mine and the stars spin clockwise. An appearance's `rotationOffsetDegrees` turns the sprite, and the hit area of a shot that has no `hitSquareHalfTiles`. `rotatesWithHeading: false` is allowed only on a harmless `staged` shot, the marker flame. `tintCycle` multiplies a sprite by each colour in turn.
- **Pictures.** The shot sprites are the RealmEye page's, pixel for pixel; those that the page calls rainbow or colourful keep only three shades, which `tintCycle` colours. The lantern is a hidden zone anchor: the floor disk marks the zone.
````

2. In `docs/itch-io/description.html` replace these three sentences

```html
You clear Kitsune Umi by surviving 240 seconds: 60 seconds each of Procession, Rage, Remembrance and Finale. Stay in the marked circle for 3 seconds and the clock runs twice as fast; the circle moves in every phase but Rage. In Finale a red mark on the floor shows where each explosion will burst.
```

with

```html
You clear Kitsune Umi by surviving 288 seconds: 72 seconds each of Procession, Remembrance, Rage and Finale, with a short rest between them. Stay in the marked circle for 3 seconds and the clock runs twice as fast; the circle moves in every phase but Rage. In Finale a red mark on the floor shows where each explosion will burst.
```

3. In `app/src/ui/Changelog.tsx` add this line at the end of the `items` of the newest entry (if its date is not the day of this change, add a new entry for that day above it):

```ts
      "Kitsune Umi now follows the real fight: a smaller room, three cage rings instead of seven, smaller shots that hit only close to you, walls of flames in the Finale, and Rage as the third phase. Her best runs start again from zero.",
```

4. Search the documents for what is left of the old fight: `git grep -n "umi-paladin-v6\|wall-b-edge\|cage-12-5" -- docs app/src`. The review, the recordings and old plans may keep their old names; nothing under `app/src` may.

Check, from `app/`: `npx vitest run --project dom src/ui` and `npx tsc -b`.

Commit: `docs(umi): describe the corrected fight`

## Step 11. Can It Be Dodged, And Is No Place Safe (No Commit)

The test of step 9 covers the safe spots. This throwaway test covers the other half: a bot that looks 1.4 s ahead and searches for a path without a hit, once free and once staying in the lantern's circle, in each phase.

1. Write the code below to `app/src/game/simulation/zz-umi-bot.test.ts`.
2. From `app/`, run the four phases side by side, with a time limit of 15 minutes:

   ```sh
   mkdir -p test-results
   for p in 0 1 2 3; do npx vitest run --project node src/game/simulation/zz-umi-bot.test.ts -t "phase $p:" > "test-results/umi-bot-$p.txt" 2>&1 & done; wait
   grep -hE '^\{|Tests' test-results/umi-bot-?.txt
   ```

3. Read the 16 lines that start with `{`. When this was written 13 lines had `"hits":0` and three had 1 (Remembrance twice, Rage once, all in free runs). The runs that stay in the lantern's circle held it 98 to 100% of the time and were never hit.
4. Accept up to 2 hits in a line: the bot moves only in steps of 0.1 s and checks a shot's place at the end of a step, while the engine checks the whole step. With more, compare the phase's data with this document. If the data is right, change nothing, report the phase and the numbers.
5. **Delete the file** and the four logs. Check with `git status --short` that nothing is left.

```ts
import { expect, test } from "vitest";
import { encounterConfigOf } from "../config/encounter";
import { advanceSimulation, createSimulation } from "./simulation";
const config = encounterConfigOf("kitsune-umi");
const step = 1 / 60;
const DIRS = [0, 1, -1].flatMap((x) => [0, 1, -1].map((y) => ({ x, y })));
const keys = (d: { x: number; y: number }) => ({ north: d.y < 0, south: d.y > 0, east: d.x > 0, west: d.x < 0 });
type S = ReturnType<typeof createSimulation>;
const HP = 1e7, LAYERS = 14, TICKS = 6, CELL = 0.3;
const clone = (s: S) => { const c = structuredClone({ ...s, config: undefined }) as unknown as S; (c as { config: unknown }).config = s.config; return c; };
/** Every 0.1 s: rolls the shots 1.4 s ahead, searches the player's moves on a grid, and takes the first move of the cheapest path. */
function bot(phaseIndex: number, zone: boolean, seed: number) {
  const s = createSimulation(config, seed, { drill: { phaseIndices: [phaseIndex], loop: false } });
  const sh = config.arena.shape as { halfWidthTiles: number; halfHeightTiles: number };
  const mx = sh.halfWidthTiles - 0.279, my = sh.halfHeightTiles - 0.234;
  const probe = clone(s); const x0 = probe.player.positionTiles.x;
  advanceSimulation(probe, step, keys({ x: 1, y: 0 }));
  const v = probe.player.positionTiles.x - x0;
  let hits = 0, live = 0; const by: Record<string, number> = {}; const times: number[] = []; let inZone = 0, ticks = 0;
  while (s.phase === "playing" && s.elapsedSeconds < 80) {
    const c = clone(s);
    const frames: Map<number, [number, number][]>[] = []; const lamps: { x: number; y: number }[] = [];
    for (let k = 0; k < LAYERS * TICKS; k++) {
      c.player.healthHp = HP; advanceSimulation(c, step, keys({ x: 0, y: 0 }));
      const f = new Map<number, [number, number][]>();
      for (const q of c.shards) { if (q.hasHitPlayer && s.shards.some((o) => o.id === q.id && o.hasHitPlayer)) continue; if (q.damageHp <= 0 || q.projectileId.startsWith("umi-marker")) continue;
        const { x, y } = q.positionTiles; if (Math.abs(x) > 8.1 || Math.abs(y) > 10.1) continue;
        for (const cx of [Math.floor(x - 0.5), Math.floor(x + 0.5)]) for (const cy of [Math.floor(y - 0.5), Math.floor(y + 0.5)]) { const key = cx * 100 + cy; const l = f.get(key); if (l) l.push([x, y]); else f.set(key, [[x, y]]); } }
      frames.push(f);
      const l = c.enemies.find((e) => e.archetypeId === "umi-lantern")?.positionTiles ?? { x: 0, y: 0 }; lamps.push({ ...l });
    }
    const p0 = s.player.positionTiles;
    let layer = new Map<string, { x: number; y: number; cost: number; first: number }>([["0", { x: p0.x, y: p0.y, cost: 0, first: -1 }]]);
    for (let t = 0; t < LAYERS; t++) {
      const next: typeof layer = new Map();
      const lamp = lamps[t * TICKS]!;
      for (const node of layer.values()) DIRS.forEach((d, i) => {
        const n = d.x && d.y ? Math.SQRT1_2 : 1; let { x, y } = node; let cost = node.cost;
        for (let k = 0; k < TICKS; k++) {
          x = Math.max(-mx, Math.min(mx, x + d.x * n * v)); y = Math.max(-my, Math.min(my, y + d.y * n * v));
          const l = frames[t * TICKS + k]!.get(Math.floor(x) * 100 + Math.floor(y));
          if (l) for (const [sx, sy] of l) { const e = Math.max(Math.abs(sx - x), Math.abs(sy - y)); if (e <= 0.5) cost += 10; else if (e < 0.6) cost += 0.2; }
        }
        cost += zone ? Math.max(0, Math.hypot(x - lamp.x, y - lamp.y) - 2.1) * 0.1 : Math.hypot(x, y) * 0.002;
        const key = `${Math.round(x / CELL)},${Math.round(y / CELL)}`; const old = next.get(key);
        if (!old || old.cost > cost) next.set(key, { x, y, cost, first: node.first < 0 ? i : node.first });
      });
      layer = next;
    }
    let best = { cost: Infinity, first: 0 }; for (const n of layer.values()) if (n.cost < best.cost) best = n;
    for (let k = 0; k < TICKS && s.phase === "playing"; k++) {
      s.player.healthHp = HP;
      const before = new Set(s.shards.filter((q) => q.hasHitPlayer).map((q) => q.id));
      advanceSimulation(s, step, keys(DIRS[best.first]!)); ticks++;
      const l = s.enemies.find((e) => e.archetypeId === "umi-lantern")?.positionTiles; if (l && Math.hypot(l.x - s.player.positionTiles.x, l.y - s.player.positionTiles.y) <= 2.4) inZone++;
      for (const q of s.shards) if (q.hasHitPlayer && !before.has(q.id)) { hits++; by[q.projectileId] = (by[q.projectileId] ?? 0) + 1; times.push(Math.round(s.elapsedSeconds * 10) / 10); }
      live = Math.max(live, s.shards.length);
    }
  }
  return { phase: config.archetypes[config.primaryArchetypeId].phases[phaseIndex]!.id, zone, seed, seconds: Math.round(s.elapsedSeconds * 10) / 10, inZone: Math.round((100 * inZone) / ticks), hits, by, live, times: times.slice(0, 12) };
}
for (const phaseIndex of [0, 1, 2, 3])
  test.each([[false, 1], [false, 2], [true, 1], [true, 2]] as const)(`phase ${phaseIndex}: stays in the circle %s, seed %i`, (zone, seed) => {
    console.log(JSON.stringify(bot(phaseIndex, zone, seed)));
    expect(true).toBe(true);
  }, 900000);
```

## What Stays Different After C4

Small: one field or function and its test. Medium: a feature of its own. Large: a plan of its own.

| What | Size | Needs |
| ---- | ---- | ----- |
| She and the lantern stay where they were for the 4.5 s of a rest; in the real fight she walks to the centre and speaks | small | engine: a movement during a rest, and a speech bubble |
| The scythe does not spin | small | engine: `spinDegreesPerSecond` on `accelerating` motion |
| The lantern's way out in Remembrance is always the same | small | engine: a random start angle for a path |
| Walls and rows start with the phase, not 1 s before it | small | engine: attacks during a rest |
| The four corner tiles of the room are safe floor | small | an arena shape with notches |
| Stars keep one of four fixed colours; ten tints of 0.2 s for the rainbow shots | small | more appearances, and the ten colours read from the extract |
| Every shot 5.7% smaller than recorded; the player too small next to everything | small to change, large in effect | the owner: both are shared by every fight |
| The triangles before the fence and the explosions | medium | engine: a warning shape |
| The lantern, the green and the orange flame, the cauldron as visible things | medium | drawings, and two companions in Remembrance |
| Her poses: a side view, the Finale's ribbons | medium | drawings, and a pose for each phase |
| The lantern's gradual speed-up and fade | medium | engine: a fractional clock multiplier with a ramp |
| Stage names of the Finale, and Climax | medium | a label on the HUD; no source gives Climax's rates |
| Fog that hurts at the edge of the room | medium | engine: a floor that hurts |
| 3 s of Healing and Energized after each phase; Stunned and In Combat | medium | engine: conditions |
| Random order of the phases (D46) | medium | engine: a phase pool |
| Spirited Away, Playful Chase, Light Show, Fireworks Display, Bright Flares, and True Umi | large | a study of each from the recordings; attacks and drawings |

## Risks

1. **The hit square is settled** (the owner, 2026-12-19; [evidence](hitbox-evidence.md)). Exalt's own run-time formula was not read, while its data fits the same square. It is one number in each shot.
2. **The Rage of the Challenge changes** with the fight. Its survive time stays; its best runs start again from zero because of the new rules version.
3. **The fight is longer:** 288 s of the clock instead of 240, plus 13.5 s of rests.
4. **Other lanes change the same shared files:** the count of appearances, the bounds of every encounter, the projectile catalog. Take the numbers that the tests print, not the ones in this document, when they differ.
5. **The lantern's circle is smaller,** 2.4 tiles instead of 3, on the word of Umi Practice alone.
