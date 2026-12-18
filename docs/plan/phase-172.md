# Phase 172: Bullets That Fly In Legs

> Part of [plan V61](../plan-v61.md). [The implementation plan](../../implementation-plan.md) is the authority for how to work; plan V61 is the authority for what this phase builds. Decisions cited as `DC-V61-n` are in that file.

### Step 172.1 - The `path` Motion

Status: pending. Dependencies: none.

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
