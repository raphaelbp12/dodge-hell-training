# Config audit (app/src/game/config)

All paths are relative to the repository root. Line ranges are as of this worktree.
No entry of docs/deferred-work.md matched any finding (grepped: validat, dry, primitive, ramp, cooldown).

## CFG-1: Optional-field spread `...(x === undefined ? {} : { k: fn(x, `${path}.k`) })` written about 20 times
- Principle: DRY
- Tags: none
- Sites: `app/src/game/config/validate/monster.ts:63-72,358-377,505-530` (10 uses), `app/src/game/config/validate/attack.ts:256-286` (5 uses), `app/src/game/config/validate/encounter-data.ts:200-217` (3 uses), `app/src/game/config/validate/movement.ts:90-108` (2 uses), `app/src/game/config/validate/monster.ts:236-262` (3 more, in `offsets-from-owner` instances)
- Evidence:
  - monster.ts:366-377: `...(phase.contactDamageHp === undefined ? {} : { contactDamageHp: nonnegativeNumber(phase.contactDamageHp, `${path}.contactDamageHp`) }),` then the same for `contactCooldownSeconds`.
  - attack.ts:268-275: `...(attack.minimumOwnerDistanceTiles === undefined ? {} : { minimumOwnerDistanceTiles: nonnegativeNumber(attack.minimumOwnerDistanceTiles, `${path}.minimumOwnerDistanceTiles`) }),`
  - movement.ts:101-107: `...(movement.initialPhaseDegrees === undefined ? {} : { initialPhaseDegrees: finiteNumber(movement.initialPhaseDegrees, `${path}.initialPhaseDegrees`) }),`
- Fix: add to `validate/primitives.ts`: `optionalField<T>(source: Record<string, unknown>, key: string, path: string, read: (value: unknown, path: string) => T): Partial<Record<string, T>>` returning `{}` when `source[key] === undefined`, else `{ [key]: read(source[key], `${path}.${key}`) }`. Use `...optionalField(phase, "contactDamageHp", path, nonnegativeNumber)`. Message text is unchanged because the path is built identically. Note: keep `undefined` (not `in`) semantics; sites that use `"key" in obj` (pattern.ts `validateRingOptions`, `validateArmPattern` phaseOffsetDegrees) stay as they are or get a second `optionalIn` variant only if wanted. Callers afterwards: validateAttack, validatePhase, validateArchetype, validateEncounterEntry, movement validator, validateSpawnPlacement instances.
- Tests covering the sites: `app/src/game/config/validate/monster.mutation-kill.test.ts`, `app/src/game/config/validate/movement.mutation-kill.test.ts`, `app/src/game/config/data.mutation-kill.test.ts`, `app/src/game/config/encounter.mutation-kill.test.ts`
- Size: M
- Confidence: high

## CFG-2: `cooldownRamp` and `cooldownStepRamp` validated by copy-paste blocks
- Principle: DRY
- Tags: none
- Sites: `app/src/game/config/validate/attack.ts:156-190` (authoring), `app/src/game/config/encounter/validate-attack.ts:262-277` (runtime)
- Evidence:
  - attack.ts:165-170 / 178-184: `if (cooldownRamp.maxShortenSeconds >= Math.min(...(choices ?? [fixed!]))) reject(`${path}.cooldownRamp.maxShortenSeconds`, "must stay below the shortest cooldown");` and the same line with `cooldownStepRamp`.
  - validate-attack.ts:262-277: `assertNonnegative(ramp.startSeconds, "cooldownRamp.startSeconds"); assertPositive(...); ... if (shortestCooldownSeconds(cadence) <= 0) throw new RangeError("cooldownRamp could bring a cooldown to zero or below");` then the same with `stepRamp`.
- Fix: in attack.ts extract `rampBelowShortestCooldown(ramp, shortest, path)` (the `maxShortenSeconds` check) and a small `readRamp(cadence, key, shape: Record<field, "positive"|"nonnegative">, path)`; in validate-attack.ts extract `assertRampFields(name: string, ramp: Record<string, number>, nonnegativeKeys: readonly string[])` plus one shared `shortestCooldownSeconds(cadence) <= 0` check parameterised by the ramp name. Same files; `validateCooldowns` and `cooldownFields` call them twice.
- Tests covering the sites: `app/src/game/config/validate/attack.test.ts` (if present), `app/src/game/config/encounter.mutation-kill.test.ts`, `app/src/game/config/data.mutation-kill.test.ts`
- Size: S
- Confidence: high

## CFG-3: "array must be nonempty" then `map` with indexed path repeated in about 12 places
- Principle: DRY
- Tags: none
- Sites: `app/src/game/config/validate/monster.ts:133-153,296-308,416-427`, `app/src/game/config/validate/attack.ts:289-301,332-338,353-366`, `app/src/game/config/validate/spawn-wave.ts:19-50`, `app/src/game/config/validate/pattern.ts:273-291,372-390`, `app/src/game/config/validate/appearance.ts:108,171`
- Evidence:
  - monster.ts:139-142 (sub-phases): `if (value === undefined || value === null) return null; if (!Array.isArray(value)) reject(path, "must be an array of sub-phases"); if (value.length === 0) reject(path, "must define at least one sub-phase"); return Object.freeze(value.map((x, index) => f(x, `${path}[${index}]`, ...)));`
  - monster.ts:300-306 (spawns): identical shape with "must be an array of spawns" / "must define at least one spawn".
  - attack.ts:333-336: `if (!Array.isArray(value) || value.length === 0) reject(path, "must be a nonempty array of speeds"); const speeds = value.map((entry, index) => positiveNumber(entry, `${path}[${index}]`));`
- Fix: in `validate/primitives.ts` add `frozenList<T>(value: unknown, path: string, notArrayReason: string, emptyReason: string | null, read: (item: unknown, itemPath: string) => T): readonly T[]` that checks `Array.isArray`, optionally non-empty, maps with `${path}[${index}]`, and freezes. Pass the existing reason strings verbatim (they differ per site, so they are parameters, not derived). Optional-null wrapper `nullableList` for the two `null` cases in monster.ts. Callers: validateSubPhases, validatePhaseSpawns, validatePhases, validateVolleyOrigins, validateSpeedChoices, spawn-wave, validateScatterForm, validateAttackPattern one-of.
- Tests covering the sites: `app/src/game/config/validate/monster.mutation-kill.test.ts`, `app/src/game/config/data.mutation-kill.test.ts`, `app/src/game/config/encounter.mutation-kill.test.ts`
- Size: M
- Confidence: medium (the error reasons differ per site, so each caller keeps its own strings; the saving is the loop and freeze boilerplate)

## CFG-4: Runtime spec validator repeats the pattern checks for spread/scatter (arm vs top-level) and the aim checks twice
- Principle: DRY
- Tags: none
- Sites: `app/src/game/config/encounter/validate-attack.ts:63-95` (arm spread/scatter), `app/src/game/config/encounter/validate-attack.ts:278-329` (top-level spread/scatter), same file `:321-327` vs `:305-311` (aim checks)
- Evidence:
  - validate-attack.ts:309-311 (spread) and :325-327 (scatter): `if (pattern.aim === "fixed" && !Number.isFinite(pattern.fixedBearingDegrees)) throw new RangeError("fixedBearingDegrees must be finite"); if (pattern.aim === "front" && !Number.isFinite(pattern.offsetDegrees)) throw new RangeError("offsetDegrees must be finite");`
  - validate-attack.ts:72-74 and :304-306 (spread): `assertNonnegative(... arcDegrees ...); if (... arcDegrees >= 360) throw new RangeError(...)` with message differing ("An arm spread's" vs "A spread's").
- Fix: in `encounter/validate-attack.ts` extract `assertAimFinite(pattern: { aim?: string; fixedBearingDegrees?: number; offsetDegrees?: number }): void` and call it from the spread and scatter branches (and the `assertNonnegative(emitterRadiusTiles, ...)` line). The arm/top-level message differences must stay as parameters, or leave those two out.
- Tests covering the sites: `app/src/game/config/encounter.mutation-kill.test.ts`
- Size: S
- Confidence: high for the aim helper; medium for merging arm checks (messages differ)

## CFG-5: Authoring `validateAim` / ring `aim: front` check duplicated in `validateAttackPattern`
- Principle: DRY
- Tags: none
- Sites: `app/src/game/config/validate/pattern.ts:124-141`, `app/src/game/config/validate/pattern.ts:394-408`
- Evidence:
  - pattern.ts:134-137: `if (pattern.aim !== "front" && "offsetDegrees" in pattern) reject(`${path}.offsetDegrees`, "must only be authored when aim is front");` and `if (pattern.aim === "front") { return { aim: "front", offsetDegrees: finiteNumber(pattern.offsetDegrees, `${path}.offsetDegrees`) }; }`
  - pattern.ts:396-405: `if (pattern.aim !== "front" && "offsetDegrees" in pattern) reject(`${path}.offsetDegrees`, "must only be authored when aim is front"); const frontOptions = pattern.aim === "front" ? { aim: "front" as const, offsetDegrees: finiteNumber(pattern.offsetDegrees, `${path}.offsetDegrees`) } : {};`
- Fix: extract `readFrontAim(pattern, path): { aim: "front"; offsetDegrees: number } | undefined` (does the `in` rejection and the front read) in `validate/pattern.ts`; `validateAim` returns it when defined, the ring branch spreads `readFrontAim(...) ?? {}` after its own `aim` check.
- Tests covering the sites: `app/src/game/config/validate/pattern.test.ts` (if present), `app/src/game/config/data.mutation-kill.test.ts`
- Size: S
- Confidence: high

## CFG-6: `rejectIfAuthored`-style "field must not be authored on X" loops written in four shapes
- Principle: DRY
- Tags: none
- Sites: `app/src/game/config/validate/pattern.ts:293-301` (`rejectAuthoredFields`, the shared helper), `app/src/game/config/validate/projectile.ts:160-168` (`rejectIfAuthored`), `app/src/game/config/validate/projectile.ts:243-247,276-281` (inline loops), `app/src/game/config/validate/monster.ts:178-186` (inline loop), `app/src/game/config/validate/pattern.ts:318-323` (inline `Object.keys(arm)` loop), `app/src/game/config/validate/encounter-data.ts:117-140` (four inline `if (x !== undefined) reject(...)`)
- Evidence:
  - projectile.ts:243-246: `for (const field of ["speedTilesPerSecond", "motion"] as const) if (field in projectile) reject(`${path}.${field}`, "must not be authored on a bomb");`
  - pattern.ts:293-300: `function rejectAuthoredFields(pattern, path, fields, reason) { for (const field of fields) if (field in pattern) reject(`${path}.${field}`, reason); }`
  - encounter-data.ts:120-127: `if (placement.ringRadiusFraction !== undefined) reject(`${path}.ringRadiusFraction`, 'must not be present when rule is "arena-offset"'); if (placement.goldenAngleDegrees !== undefined) reject(...)`
- Fix: move `rejectAuthoredFields` from `validate/pattern.ts` to `validate/primitives.ts` (exported), delete `rejectIfAuthored` in projectile.ts (its reason string is built per field: `rejectAuthoredFields(motion, path, ["reversalAgeSeconds","lifetimeSeconds"], `must not be authored on a ${kindLabel} projectile`)`), and use it at the projectile bomb/bullet loops and monster.ts:178. Semantics: existing sites use `in` except monster.ts and encounter-data.ts, which use `!== undefined`; keep two flavours or decide to unify (would change behaviour for an explicit `undefined`, which JSON cannot hold, so low risk).
- Tests covering the sites: `app/src/game/config/validate/projectile.test.ts`, `app/src/game/config/validate/monster.mutation-kill.test.ts`, `app/src/game/config/data.mutation-kill.test.ts`
- Size: S
- Confidence: medium

## CFG-7: Duplicated `spawnPlacement` ring-radius rule (`ringRadiusFraction` positive and below 1) in three validators
- Principle: DRY
- Tags: none
- Sites: `app/src/game/config/validate/monster.ts:188-197`, `app/src/game/config/validate/encounter-data.ts:141-157`, `app/src/game/config/encounter/validate.ts:292-297`
- Evidence:
  - monster.ts:190-195: `const ringRadiusFraction = positiveNumber(placement.ringRadiusFraction, `${path}.ringRadiusFraction`); if (ringRadiusFraction >= 1) reject(`${path}.ringRadiusFraction`, "must be inside the arena, below 1");`
  - encounter-data.ts:146-151: identical lines.
  - encounter/validate.ts:292-297: `assertPositive(spawn.placement.ringRadiusFraction, "ringRadiusFraction"); if (spawn.placement.ringRadiusFraction >= 1) throw new RangeError("ringRadiusFraction must be inside the arena, below 1");`
- Fix: add `ringRadiusFraction(value: unknown, path: string): number` to `validate/primitives.ts` (positive, below 1, same message) and call it from the first two sites. The runtime check (RangeError, no path) stays separate.
- Tests covering the sites: `app/src/game/config/validate/monster.mutation-kill.test.ts`, `app/src/game/config/data.mutation-kill.test.ts`
- Size: S
- Confidence: high

## CFG-8: Phase and sub-phase validators repeat telegraph/invulnerable/spawns blocks
- Principle: DRY
- Tags: none
- Sites: `app/src/game/config/validate/monster.ts:87-131` vs `app/src/game/config/validate/monster.ts:329-414`; `app/src/game/config/encounter/validate.ts:252-269` vs `app/src/game/config/encounter/validate.ts:302-332`
- Evidence:
  - monster.ts:101-108 (sub-phase) and 357-364 (phase): `telegraphSeconds: nonnegativeNumber(x.telegraphSeconds, `${path}.telegraphSeconds`), invulnerableOnEnterSeconds: nonnegativeNumber(x.invulnerableOnEnterSeconds, `${path}.invulnerableOnEnterSeconds`),`
  - encounter/validate.ts:256-262 and 304-311: `assertNonnegative(subPhase.telegraphSeconds, "telegraphSeconds"); assertNonnegative(subPhase.invulnerableOnEnterSeconds, "invulnerableOnEnterSeconds");` then `if (subPhase.spawns !== null) { if (subPhase.spawns.length === 0) throw new RangeError("spawns must not be an empty array"); for (const spawn of ...) validateSpawnSpec(config, spawn); }`, same for phase.
  - monster.ts:92-127 and 335-345,379-392: the `attacks` array check and `attacks.map(validateAttack(...))` are written twice.
- Fix: in monster.ts extract `validateScopeCommon(scope: Record<string,unknown>, path, projectileIds, seenAttackIds, maxConcurrentMinions)` returning `{ telegraphSeconds, invulnerableOnEnterSeconds, attacks, spawns }`; in encounter/validate.ts extract `validateScopeSpec(config, scope: { attacks, telegraphSeconds, invulnerableOnEnterSeconds, spawns })`. Both phase and sub-phase validators call them. Key order in the frozen result objects must be preserved if any test snapshots it.
- Tests covering the sites: `app/src/game/config/validate/monster.mutation-kill.test.ts`, `app/src/game/config/encounter.mutation-kill.test.ts`
- Size: M
- Confidence: medium

## CFG-9: "positive safe integer" and "nonempty list" checks reimplemented inline in the runtime validators
- Principle: DRY
- Tags: none
- Sites: `app/src/game/config/encounter/validate.ts:36-41,73-82,275-276`, `app/src/game/config/encounter/validate-attack.ts:170-176,184-188,196-201`
- Evidence:
  - validate.ts:76-81: `assertPositive(spawns.maxConcurrent, "maxConcurrentEnemies"); if (!Number.isSafeInteger(spawns.maxConcurrent)) throw new RangeError("maxConcurrentEnemies must be a safe integer"); assertPositive(config.maxConcurrentMinions, "maxConcurrentMinions"); if (!Number.isSafeInteger(config.maxConcurrentMinions)) throw new RangeError("maxConcurrentMinions must be a safe integer");`
  - validate-attack.ts:197-200: `assertPositive(jitterSteps, "jitterSteps"); if (!Number.isSafeInteger(jitterSteps)) throw new RangeError("jitterSteps must be a safe integer");`
- Fix: add `assertPositiveSafeInteger(value: number, name: string): void` to `encounter/validate-attack.ts` next to `assertPositive` (throws `${name} must be a safe integer`) and call it at those 3 sites. Two other sites throw the generic "Counts must be safe integers" message, so they keep their wording and are left out.
- Tests covering the sites: `app/src/game/config/encounter.mutation-kill.test.ts`
- Size: S
- Confidence: high

## CFG-10: Arena-spawn body-fits-arena check written three times in `validateEncounterConfig`/`validateArchetype`
- Principle: DRY
- Tags: none
- Sites: `app/src/game/config/encounter/validate.ts:48-58`, `app/src/game/config/encounter/validate.ts:93-107`, `app/src/game/config/encounter/validate.ts:400-409`
- Evidence:
  - validate.ts:48-56: `!convexBodyFitsArenaShape(transformBodyVertices(config.player.verticesTiles, config.player.spawnTiles), config.arena.shape)` -> `throw new RangeError("Entity collision extent must spawn inside the arena")`
  - validate.ts:402-408: `!convexBodyFitsArenaShape(transformBodyVertices(archetype.verticesTiles, archetype.spawnTiles), config.arena.shape)` -> same message.
- Fix: extract `assertBodyInsideArena(vertices, origin, shape, message)` in `encounter/validate.ts`; call at the player, archetype and arena-centre spawn sites with their existing messages.
- Tests covering the sites: `app/src/game/config/encounter.mutation-kill.test.ts`
- Size: S
- Confidence: high

## CFG-11: `validateProgression`/`validateAttackTarget`/`validateDrawAs` are single-value enum validators beside a missing `oneOf` helper
- Principle: YAGNI
- Tags: none
- Sites: `app/src/game/config/validate/monster.ts:34-42,69-74,480-484`, `app/src/game/config/validate/attack.ts:391-394`, `app/src/game/config/validate/attack.ts:60-70,255-260` (`validTuningSources` check)
- Evidence:
  - monster.ts:480-483: `if (value !== "ground-hazard" && value !== "hidden") reject(path, 'must be "ground-hazard" or "hidden"'); return value;`
  - monster.ts:69-73: `const name = text(value, path); if (!TELEGRAPH_COLOR_NAMES.includes(name as TelegraphColorName)) reject(path, `must be one of ${...}`)`
  - attack.ts:391-393: `if (value !== "player") reject(path, 'must be "player"'); return "player";`
- Fix: add `oneOf<T extends string>(value: unknown, path: string, allowed: readonly T[], reason: string): T` to `validate/primitives.ts`; reuse for validateDrawAs, validateAttackTarget and the `tuningSource` check (messages kept as `reason`). Telegraph colour keeps its `text()` pre-check. Small gain, so list last.
- Tests covering the sites: `app/src/game/config/validate/monster.mutation-kill.test.ts`, `app/src/game/config/data.mutation-kill.test.ts`
- Size: S
- Confidence: medium

## CFG-12: Parallel shape in `validateSpreadArc` / `validateScatterCone` / `validateScatterForm`
- Principle: DRY
- Tags: none
- Sites: `app/src/game/config/validate/pattern.ts:244-256`, `app/src/game/config/validate/pattern.ts:258-271`, `app/src/game/config/validate/pattern.ts:273-291`
- Evidence:
  - pattern.ts:248-250: `const shots = safeCount(pattern.shots, `${path}.shots`); const arcDegrees = nonnegativeNumber(pattern.arcDegrees, `${path}.arcDegrees`);`
  - pattern.ts:262-264: `const shots = safeCount(pattern.shots, `${path}.shots`); const coneDegrees = positiveNumber(pattern.coneDegrees, `${path}.coneDegrees`);`
  - pattern.ts:284-285: `shots: safeCount(pattern.shots, `${path}.shots`), offsetChoicesDegrees: Object.freeze(list.map(...))`
- Fix: inline `shots` read once in a single `validateShotPattern` (or let the three functions share a `readShots(pattern, path)` helper). Gain is about 6 lines; only worthwhile alongside CFG-3.
- Tests covering the sites: `app/src/game/config/data.mutation-kill.test.ts`
- Size: S
- Confidence: medium

Not flagged: `assertPositive`/`validatePoint` exports are used by `encounter/validate.ts`; `isRecord`, `validateProgression`, `turningDeviationTiles` and `wavyDeviationTiles` are imported elsewhere. The `appearanceIds = new Set()` default on `validateProjectile`/`validateProjectiles` was not checked for callers that omit it (possible YAGNI default).
