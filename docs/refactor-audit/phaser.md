# Refactor audit: app/src/game/phaser, session, replay

All paths relative to repo root. Deferred-register check: only F4 (EncounterScene responsibility split, docs/deferred-work.md:88-94) is related; no other finding is listed there.

## PHA-1: Tile-to-pixel conversion and Phaser point lists written inline 12+ times
- Principle: DRY
- Tags: none
- Sites: `app/src/game/phaser/arena-renderer.ts:114-115`, `:159-160`, `:252-253`, `:324-330`, `:371-377`, `:453-463`, `:477-478`, `:521-524`; `app/src/game/phaser/encounter.ts:611-614`, `:688-691`, `:719-722`, `:737-741`; `app/src/game/phaser/ground-hazard.ts:35-36`; `app/src/game/phaser/phase-preview.ts:87-90`; `app/src/game/phaser/hit-zone-drawing.ts:13`
- Evidence:
  - arena-renderer.ts:371-377 `transformBodyVertices(vertices, position, orientation).map((vertex) => new Phaser.Math.Vector2(vertex.x * pixelsPerTile, vertex.y * pixelsPerTile))`
  - arena-renderer.ts:453-463 the same `.map((vertex) => new Phaser.Math.Vector2(vertex.x * pixelsPerTile, vertex.y * pixelsPerTile))` for the bomb keyline
  - encounter.ts:688-691 `const anchor = { x: player.positionTiles.x * pixelsPerTile, y: player.positionTiles.y * pixelsPerTile };` and again at 719-722 for `enemy.positionTiles`
  - hit-zone-drawing.ts:13 `(corner) => ({ x: corner.x * pixelsPerTile, y: corner.y * pixelsPerTile })`
- Fix: add `tilesToPixels(point: Vector2): Vector2` and `tilesToPixelPoints(points: readonly Vector2[]): Phaser.Math.Vector2[]` to `app/src/game/phaser/presentation.ts` (next to `pixelsPerTile`; presentation.ts is already Phaser-side). Call from: the two `.map(...Vector2)` blocks and `drawHazards` diamond (arena-renderer; the hazard one adds centre via a pre-translate), the anchor literals in `drawEntities`/`centerCamera`/`fitCamera`/`drawShardImage`/`ground-hazard.ts`, and `weaponZonePixels`. Keep a plain-object overload separate from the Phaser Vector2 one so `weaponZonePixels` output is unchanged (its test asserts plain objects).
- Tests covering the sites: `arena-renderer.test.ts`, `hit-zone-drawing.test.ts`, `ground-hazard.test.ts`, `app/tests/session.spec.ts`, `app/tests/crystal-worm.spec.ts`
- Size: M
- Confidence: high

## PHA-2: Octagon ground computes the same row rectangle twice, and the three shape painters repeat one skeleton
- Principle: DRY
- Tags: none
- Sites: `app/src/game/phaser/arena-renderer.ts:192-204`, `:206-235` (row bounds), `:110-151`, `:156-236`, `:248-269` (skeleton)
- Evidence:
  - 193-196: `const left = centerX - row.halfWidthTiles * pixelsPerTile; const right = centerX + row.halfWidthTiles * pixelsPerTile; const top = centerY + (row.rowCenterTiles - 0.5) * pixelsPerTile; const bottom = top + pixelsPerTile;`
  - 207-210: the identical four lines in the next loop.
  - circle 130-131 and octagon 190-191 and square 259-260 all run `this.drawHazards(centerX, centerY, this.getState().config.arena.hazards); this.ground.lineStyle(1, presentation.grid);`; all three begin with the `centerX`/`centerY` conversion and end with `lineStyle(3, presentation.boundary)`.
- Fix: in arena-renderer.ts add module function `staircaseRowBoundsPixels(row, centerX, centerY): { left; right; top; bottom }` and use it in both octagon loops (about 10 lines removed). Optionally a private `drawGroundFrame(shape, fillBody, drawGrid, strokeBoundary)` that owns centre conversion, hazards and the two `lineStyle` calls; do only the first part unless the second is wanted.
- Tests covering the sites: `arena-renderer.test.ts`, `arena-staircase.test.ts`, `app/tests/killer-bee-queen.spec.ts`, `app/tests/canvas-pixels.ts` users
- Size: S (bounds helper) / M (frame)
- Confidence: high

## PHA-3: Shard and bomb body colour ternary duplicated
- Principle: DRY
- Tags: none
- Sites: `app/src/game/phaser/arena-renderer.ts:421-431`, `:440-450`
- Evidence:
  - 425-429: `appearance?.bomb ? hexColourToNumber(appearance.bomb.bodyColor) : shard.hasHitPlayer ? presentation.spentShard : presentation.shard,`
  - 444-448: `appearance?.bomb ? hexColourToNumber(appearance.bomb.bodyColor) : bomb.hasHitPlayer ? presentation.spentShard : presentation.shard,`
- Fix: private module function `projectileBodyColor(appearance: ProjectileAppearanceSpec | undefined, hasHitPlayer: boolean): number` in arena-renderer.ts; both loops call it. Also hoist the `draw` closure in `drawWorld` to a private method `fillBody(graphics, vertices, position, color, heading?)` so the bomb keyline can reuse its transform (see PHA-1).
- Tests covering the sites: `arena-renderer.test.ts`, `app/tests/session.spec.ts`, `app/tests/canvas-pixels.ts` users
- Size: S
- Confidence: high

## PHA-4: Movement key table written three times, plus four copies of the "held and not suppressed" gate
- Principle: DRY
- Tags: DEFERRED-REGISTER (part of F4 EncounterScene split, docs/deferred-work.md:88-94; the key table alone is small enough to do separately, confirm with the user)
- Sites: `app/src/game/phaser/encounter.ts:221-229` (addKeys), `:240` and `:276-290` (`"KeyW"...` list), `:332-339` (`clearMovement` map), `:487-509` (four gates)
- Evidence:
  - 242: `if (["KeyW", "KeyA", "KeyS", "KeyD", "KeyQ", "KeyE"].includes(event.code)) this.suppressedMovement.add(event.code);`
  - 333-339: `north: "KeyW", south: "KeyS", east: "KeyD", west: "KeyA", rotateLeft: "KeyQ", rotateRight: "KeyE"`
  - 487-491: `north: gameplayFocused && this.keys.north.isDown && !this.suppressedMovement.has("KeyW"),` repeated for south/east/west with KeyS/KeyD/KeyA.
- Fix: add `const MOVEMENT_KEY_CODES = { north: "KeyW", south: "KeyS", east: "KeyD", west: "KeyA", rotateLeft: "KeyQ", rotateRight: "KeyE" } as const` to `app/src/game/phaser/camera-relative-input.ts` (or a new `movement-keys.ts`); derive the `includes` list from `Object.values`, loop it in `clearMovement`, and add a private `isHeld(direction)` method in EncounterScene replacing the four gates (about 20 lines removed). The `addKeys` letters ("W", "S"...) can derive from the same table by stripping "Key".
- Tests covering the sites: `camera-relative-input.test.ts`, `app/tests/controls.spec.ts`, `app/tests/session.spec.ts`
- Size: S
- Confidence: high

## PHA-5: Body bottom/top and X-range from vertices recomputed inline
- Principle: DRY
- Tags: none
- Sites: `app/src/game/phaser/encounter.ts:640`, `:660`, `:681-682`; `app/src/game/phaser/damage-numbers.ts:44-49`; `app/src/game/phaser/time-counter-text.ts` (top via `Math.min` of y, same shape)
- Evidence:
  - encounter.ts:640 `bottomTiles: Math.max(...vertices.map((vertex) => vertex.y)),`
  - encounter.ts:660 `(archetypeId) => Math.max(...vertices(archetypeId).map((v) => v.y)),`
  - encounter.ts:681 `const bottomOf = (vertices: readonly { y: number }[]) => Math.max(...vertices.map((vertex) => vertex.y));`
- Fix: export `hitboxBottomTiles(vertices): number` from `app/src/game/phaser/damage-numbers.ts` beside `hitboxXRangeTiles`; replace the three sites. Also fold `addPlayerHitNumber` and `addEnemyDamageNumbers` shared `range`/`bottomTiles` lookup into one `hitboxExtentOf(vertices)` returning `{ range, bottomTiles }` if wanted.
- Tests covering the sites: `damage-numbers.test.ts`, `health-bar.test.ts`, `app/tests/session.spec.ts`
- Size: S
- Confidence: high

## PHA-6: Replay vs live branch in `SessionController.advance` repeats callback dispatch and the "simulation finished" test
- Principle: DRY
- Tags: none
- Sites: `app/src/game/session/session.ts:206-231` (replay loop), `:233-247` (live), `:213-215`, `:249-252`
- Evidence:
  - 219-221 (replay): `for (const hit of advance.acceptedHits) onHit?.(hit); for (const event of advance.detonations) onDetonation?.(event); onEvents?.(advance.events);`
  - 239-241 (live): the same three lines.
  - 213-214: `this.simulation.phase !== "ended" && this.simulation.phase !== "cleared"` and again at 249-251.
- Fix: in session.ts add private `emit(advance, onHit, onDetonation, onEvents)` (or bundle the three callbacks in one object parameter internally) and a module function `isFinished(state: SimulationState): boolean`; use both at the four sites. Keep the public `advance` signature (callers pass positional callbacks). Also remove the orphan doc comment above `applyDrill` (lines 108-114 describe applyDrill but sit above a second comment) by merging the two.
- Tests covering the sites: `session.test.ts`, `replay.test.ts`, `app/tests/replay.spec.ts`, `app/tests/session.spec.ts`
- Size: S
- Confidence: high

## PHA-7: Three Text objects built with the same font recipe
- Principle: DRY
- Tags: none
- Sites: `app/src/game/phaser/encounter.ts:617-633`, `app/src/game/phaser/condition-chips.ts:23-33`, `app/src/game/phaser/time-counter-text.ts:14-25`
- Evidence:
  - encounter.ts:624-626 `fontFamily: '"Barlow Semi Condensed", sans-serif', fontStyle: "600", fontSize: \`${policy.fontSizeCssPixels}px\`,`
  - time-counter-text.ts:16-18 the identical three lines; condition-chips.ts:25-27 likewise.
- Fix: add `overlayTextStyle(fontSizeCssPixels: number): Phaser.Types.GameObjects.Text.TextStyle` (family, weight, size) to `app/src/game/phaser/presentation.ts` (or a `text-style.ts`); each site spreads it and adds `color`/`stroke`. Put the family string in a `presentation.fontFamily` constant so it matches CSS from one place.
- Tests covering the sites: `condition-chips.test.ts`, `time-counter-text.test.ts`, `app/tests/time-counter.spec.ts`
- Size: S
- Confidence: high

## PHA-8: Drawing health bar, chips and damage numbers each re-derive the upright anchor placement; post-mutation redraw triple repeated
- Principle: DRY
- Tags: DEFERRED-REGISTER (F4)
- Sites: `app/src/game/phaser/encounter.ts:706`, `:766` (identical `uprightPlacement(anchor, { x: 0, y: 0 }, this.cameraRotation)`); `:393-396`, `:412-414`, `:420-422` and `:497-499` (`drawEntities(); centerCamera(); publishView();`)
- Evidence:
  - 706: `const upright = uprightPlacement(anchor, { x: 0, y: 0 }, this.cameraRotation);`
  - 766: `const upright = uprightPlacement(anchor, { x: 0, y: 0 }, this.cameraRotation);`
  - 391-393 (retry) and 412-414 (applyDrill): `this.drawEntities(); this.centerCamera(); this.publishView();`
- Fix: add `placeUpright(object, anchor, cameraRotation)` to `app/src/game/phaser/camera-upright.ts` (sets position and `0 - cameraRotation` rotation; it can use the existing `uprightRotation`, which `uprightPlacement` itself reimplements as `0 - cameraRotation` and `cameraRotation` getter at encounter.ts:590 also hand-writes). In EncounterScene add private `redrawAndPublish()` for the repeated three calls.
- Tests covering the sites: `camera-upright.test.ts`, `health-bar.test.ts`, `app/tests/controls.spec.ts`, `app/tests/drill.spec.ts`
- Size: S
- Confidence: medium

## PHA-9: `uprightPlacement` hand-writes the rotation that `uprightRotation` already names
- Principle: DRY
- Tags: none
- Sites: `app/src/game/phaser/camera-upright.ts:23`, `:28-30`; `app/src/game/phaser/encounter.ts:590`
- Evidence:
  - camera-upright.ts:23 `rotation: 0 - cameraRotation,`
  - camera-upright.ts:29 `return 0 - cameraRotation;`
  - encounter.ts:590 `return 0 - this.rotation.angleRadians;`
- Fix: in camera-upright.ts declare `uprightRotation` before `uprightPlacement` and return `rotation: uprightRotation(cameraRotation)`. In encounter.ts the `cameraRotation` getter is a different sign convention (world rotation to Phaser rotation); leave it, or name it `phaserCameraRotation(angleRadians)` in camera-rotation.ts. Only the camera-upright change is behaviour-identical and worth doing.
- Tests covering the sites: `camera-upright.test.ts`
- Size: S
- Confidence: high

## PHA-10: Single-use exports and thin wrapper layers
- Principle: YAGNI
- Tags: none
- Sites: `app/src/game/phaser/arena-renderer.ts:493-496` (private `uprightOrientation` wrapper); `app/src/game/phaser/appearance-pixels.ts:18` (`BOMB_EXPLOSION_FRAME_SECONDS` consumed only by `presentation.ts:45`); `app/src/game/phaser/projectile-textures.ts:5` (`spentShadeMultiplier` exported, imported only inside the file besides the pixel function default)
- Evidence:
  - arena-renderer.ts:494-496 `private uprightOrientation(heading?: number): number { return uprightOrientation(this.cameraRotation, heading); }` (a one-line forwarding method with a stored `cameraRotation` field)
  - appearance-pixels.ts:18 `export const BOMB_EXPLOSION_FRAME_SECONDS = 0.04;` read only by presentation.ts
- Fix: low value; if touched, make the constant live in presentation.ts and drop the import cycle presentation -> appearance-pixels, and un-export `spentShadeMultiplier` if `git grep` shows no other importer (verify before editing; the grep across app/src and app/tests found only these uses). Leave the wrapper method: it removes a repeated argument at four call sites.
- Tests covering the sites: `appearance-pixels.test.ts`, `arena-renderer.test.ts`
- Size: S
- Confidence: medium

## PHA-11: Per-row `shardImagePools` pool bookkeeping inlined in the renderer
- Principle: SOLID-S
- Tags: NEEDS-DECISION
- Sites: `app/src/game/phaser/arena-renderer.ts:409`, `:483-487`, `:498-529`, `:585-587`
- Evidence:
  - 506-518: `let pool = this.shardImagePools.get(key); if (!pool) { pool = []; this.shardImagePools.set(key, pool); } let image = pool[index]; if (!image) { image = this.scene.add.image(0, 0, key)...; pool.push(image); }`
  - 483-486: `for (const [key, pool] of this.shardImagePools) { const used = this.shardImageUse.get(key) ?? 0; for (let index = used; index < pool.length; index++) pool[index]!.setVisible(false); }`
- Fix: extract class `ImagePool` in `app/src/game/phaser/image-pool.ts` with `acquire(key, configure)`, `beginFrame()`, `hideUnused()` and `destroy()`; ArenaRenderer holds one instance. Only one use exists today, so this is a SOLID-S split rather than reuse; do it only if the renderer is being split anyway (the file is the largest with encounter.ts). Needs a decision because it adds a file with a single caller.
- Tests covering the sites: `arena-renderer.test.ts`, `app/tests/session.spec.ts`
- Size: M
- Confidence: medium
