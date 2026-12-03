# Phase 114: Lengthen The Sword To Reach 3.5 Tiles From The Body Edge

> Step prompts for phase 114 of [plan v32](../plan-v32.md), whose general sections stay the authority for how to work; [the implementation plan](../../implementation-plan.md) covers the reusable process. Read only this introduction and the requested step: grep `^### Step 114.` for it.

### Step 114.1 - Sword Length 3.778 And Rules Version Bump

Status: complete. Dependencies: none.

**Implementation prompt**

Change the player's sword `lengthTiles` in `app/src/game/data/encounter.json` from 3.5 to 3.778 (3.5 plus half of the 0.556-tile body width; D-32-3 to D-32-5). Keep the zone origin at the player centre, the width, the DPS and every other value (D-32-2, D-32-6). Express the value with its derivation (3.5 documented reach + 0.278 half-width) where the data is documented, not as an unexplained literal. Advance both encounters' `rulesVersion` and update `app/src/game/config/rules-fingerprint.json` in the same change (D-31-13). Update tests, fixtures, characterization snapshots and the D-31-10 sword-length wording in `docs/plan-v31.md` that pin 3.5, and note the new length in D50's reference ranges in `docs/deferred-work.md`. Regenerate any snapshot with its script, never by hand.

**Focused checks:** a failing-first test that the player's weapon length is 3.778 and that the hit zone's far edge lies 3.778 tiles from the player centre along the aim; the fingerprint test names the version bump.

**Acceptance:** focused tests and `npx tsc -b` pass; `npm run verify` passes; the `verifier` runs the full non-soak browser suite and fixes affected specs to the recorded behaviour; the drawn hit zone and the simulated zone still match.

**Execution and verification**

- Changed: `encounter.json` sword `lengthTiles` 3.5 to 3.778 (comment gives the derivation 3.5 + 0.278); rulesVersions advanced to `crystal-worm-child-swarm-paladin-v10` and `killer-bee-queen-nest-paladin-v18`; `rules-fingerprint.json` updated with the hashes the fingerprint test printed; pinned values updated in `config.test.ts`, `simulation.test.ts`, `zoom.test.ts`, `weapon-damage.test.ts`; wording in `docs/plan-v31.md` D-31-10 and D50 in `docs/deferred-work.md`.
- Checks: new `weapon-damage.test.ts` tests seen failing first, then passing; `npx vitest run src/game src/storage src/ui src/App.test.tsx` 1737 passed; `npx tsc -b` clean.
- Full gate: `npm run verify` from `app/` passes (lint, typecheck, test, build). Non-soak browser suite (`CI=true npm run test:e2e -- --grep-invert @soak`): 51 of 52 passed; `holding E turns the camera at the module's rate and Z resets it` failed once on a timing margin (0.1815 s against > 0.2 s), unrelated to sword length, and passed 5 of 5 when rerun alone with `--repeat-each=5`. Mutation diff not needed: no changed module is in the Stryker globs (only data and tests changed).
- Drawn and simulated zones share `lengthTiles` through `weaponHitZone`.
