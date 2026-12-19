# Phase 172: Bullets That Fly In Legs

> Part of [plan V61](../plan-v61.md). [The implementation plan](../../implementation-plan.md) is the authority for how to work; plan V61 is the authority for what this phase builds. Decisions cited as `DC-V61-n` are in that file.

### Step 172.1 - The `path` Motion

Status: complete. Dependencies: none.

**Implementation prompt**

Add the bullet motion `path` (DC-V61-1 to DC-V61-3) with the shape in plan V61's "Target Data Shapes".

- New module `app/src/game/simulation/path-motion.ts`, pure, with `pathLifetimeSeconds(legs)` and `pathPoseAtAge(legs, speedTilesPerSecond, spawnPositionTiles, spawnOrientationRadians, ageSeconds)`, which returns the position and the heading. Walk the legs from the first. For each, apply the speed and the instant turn, then advance by `u`, the part of the leg already flown. With speed `v`, acceleration `a = (endSpeed - v) / seconds`, heading `h` and turn rate `w` in radians:
  - `w = 0`: distance `v*u + a*u*u/2` along `h`.
  - otherwise the displacement is `F(u) - F(0)` with
    `Fx(t) = (v + a*t)*sin(h + w*t)/w + a*cos(h + w*t)/(w*w)` and
    `Fy(t) = -(v + a*t)*cos(h + w*t)/w + a*sin(h + w*t)/(w*w)`.
  - The next leg starts with heading `h + w*seconds` and the leg's end speed.
- `config/encounter/types.ts`: add the kind and `PathLeg`.
- `config/validate/projectile.ts`: read it in `validateProjectileMotion`, and check in `validateProjectile`, with a path and a reason for each rejection:
  - `legs` is a non-empty array, and `seconds` is positive and a whole number of fixed steps;
  - speeds are nonnegative and at least one leg moves; turns are finite;
  - the first leg has neither `turnDegrees` nor `speedTilesPerSecond`;
  - the curve stays within `MAXIMUM_PATH_DEVIATION_TILES`: call `turningDeviationTiles` for each leg with the larger of its start and end speeds.
  The bullet's `speedTilesPerSecond` may be 0, as for `accelerating`.
- `config/encounter/validate-attack.ts`, `validateBulletMotion`: enforce the same rules on a hand-built configuration. Its last branch assumes `rangeTiles`, so `path` needs its own.
- `simulation/projectiles.ts`: `resolveShardLifetime` returns the sum of the legs and no reversal; `moveShard` takes position and orientation from `pathPoseAtAge`.
- `research/previewModel.ts`: draw it with the same function.
- `simulation/test-support.ts`: add it to the derived catalogue variants, as the other kinds are.
- Read `research/TaggerControls.tsx`, `ui/PhaseLadder.tsx`, `config/phaseDossier.ts` and `config/encounter/bounds.ts` and change only what does not already handle a new kind. `speedChoicesTilesPerSecond` stays limited to `linear`.

Do not change any existing motion or data file.

**Focused checks:** write `app/src/game/simulation/path-motion.test.ts` first. Cover:

- One straight leg equals `linear`; one leg with a turn rate equals `turning`; one straight leg with an end speed equals `accelerating` without a delay.
- Two legs, 0.5 s at speed 6 and heading 0.3 rad, then 2 s with `turnDegrees` 90, 40 deg/s, speed 3 slowing to 1, end at (0.010797, 3.254659) from the origin. This value was checked against a numeric integration when the plan was written.
- Position is continuous across a leg boundary, and a leg with speed 0 stays put.
- The plan's `switchyard-turntable` legs stay 3 tiles from the origin, within 0.001, for the whole second leg.
- A shard advanced in steps lands where the closed form says, hits a player on its curve once, and expires when its last leg ends.
- Every rejection in both validators, and legal cases: one leg, a bullet speed of 0 with a moving second leg, and a negative turn rate.

Run that file, `projectiles` tests, the validation suites, the preview model tests and `npx tsc -b`.

**Acceptance:** a bullet can curve while slowing, bend after a delay, and fly out and then circle; both validators reject every misuse; no existing encounter's rules version or fingerprint changes.

**Execution record (step 172.1, implementing run, status unchanged)**

- Added `app/src/game/simulation/path-motion.ts` (`pathLifetimeSeconds`, `pathPoseAtAge`, closed form per leg, legs before the current one summed whole). `PathLeg` and the `path` kind are in `config/encounter/types.ts` and exported from `config/encounter.ts`.
- `config/validate/projectile.ts`: the `path` kind in `AuthoredProjectileMotion`, `validateProjectileMotion` and `validateProjectile` (bullet speed may be 0), plus `pathLegsProblem`, the one rule list both validators use. `config/encounter/validate-attack.ts` calls it from `validateBulletMotion`, which now takes the fixed step from `config.simulation.fixedStepSeconds`.
- `simulation/projectiles.ts`: `resolveShardLifetime` sums the legs; `moveShard` takes position and heading from `pathPoseAtAge`. `research/previewModel.ts` `poseAtAge` uses the same function. `simulation/test-support.ts` derives a path variant. `phaseDossier.ts` only a comment. `TaggerControls.tsx`, `PhaseLadder.tsx` and `bounds.ts` needed no change; `speedChoicesTilesPerSecond` stays limited to `linear`.
- Tests: new `path-motion.test.ts` (equivalences with linear, turning and accelerating; the plan's two-leg value; continuity; speed 0; turntable radius 3; shard stepping, one hit, expiry), additions to `projectile.test.ts`, `validate-attack.test.ts` and `previewModel.test.ts`. One existing test (`encounter.mutation-kill.test.ts`, attackShardBound) gained a `path` branch in its lifetime expression so it still compiles; no assertion changed.
- Not seen failing first: the module was written before its tests in this run, so the tests were only seen passing. Mutation-style proof is left to the final diff run.
- Focused checks passed: `src/game/simulation/projectiles*`, `path-motion`, `src/game/config`, `src/research`, `npx tsc -b`, oxlint on changed files. No encounter data, rulesVersion or fingerprint changed.
- The "must be ..." message of an unknown motion kind now also names `"path"`.
