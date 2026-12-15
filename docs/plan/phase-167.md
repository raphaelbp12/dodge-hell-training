# Phase 167: Orrery Acceptance And Handoff

> Part of [plan V59](../plan-v59.md). [The implementation plan](../../implementation-plan.md) is the authority for how to work; plan V59 is the authority for what this phase builds. Decisions cited as `DC-V59-n` are in that file.

### Step 167.1 - Bounds, Benchmark And Browser Acceptance

Status: pending. Dependencies: 166.1, 166.2.

**Implementation prompt**

Prove the shipped encounter at its limits and in the browser.

- Add an Orrery runtime-bound soak beside `app/src/game/simulation/celestial-runtime-bounds.soak.test.ts`, under the same `@soak` and CI policy: over a long seeded run at every difficulty, live shards and live minions stay within the derived bounds of `app/src/game/config/encounter/bounds.ts`. The owner set no bullet budget for this encounter (DC-V59-6), so the bound is whatever the data derives; record the derived and the observed peak in the execution record.
- Run `npm run bench` against `main` and the benchmark gate.
- Add `app/tests/orrery.spec.ts`, modelled on `app/tests/loom.spec.ts`. Run the fight on the paused clock (`launch(page, false)` or `finishCountdown(page, false)`, then `stepUntil` or `page.clock.runFor`); no fixed sleeps. Cover: Orrery starts from Training with its name and arena; in a Challenge run of Orrery the HUD's remaining time falls at double speed and shows `x2` once the player has stood in the zone for the charge time, and the fight clears before the elapsed time reaches the goal. Read every version or value from the app's source, never a copied literal. Set `test.setTimeout` for a CPU-starved runner, run the spec with `--repeat-each=10`, and run it once under CPU load as AGENTS.md describes.
- Fix every other browser spec that asserts the old count of six fights or the old playlist order to the recorded behaviour; never loosen one.
- Run the bot once, without changing it: `BOT_MAX_SECONDS=60 BOT_ENCOUNTER=orrery npx vitest run --project node src/game/bot/bot.lab.test.ts`. Record how long it survives and how many hits it takes. This is information for the owner's tuning, not a gate, and no value is tuned in this phase (DC-V59-22).

**Focused checks:** run only the new soak, the new spec and the specs changed for the count. A property, contract or mutation test that fails on current code is a finding: record it and stop for an owner decision.

**Acceptance:** the bounds hold at every difficulty, the benchmark gate passes, the new browser spec passes ten repeats and under CPU load, and the bot's result is recorded.

### Step 167.2 - Documentation Handoff

Status: pending. Dependencies: 167.1.

**Implementation prompt**

- `docs/itch-io/description.html`: the Challenge line names seven boss fights, with Orrery between Shatters: Patience and O3: Celestial. Add one sentence on the zone: standing by the Lamp makes the survive clock run twice as fast.
- `docs/mechanics.md`: add an Orrery section beside the Loom section with the shipped values, the `accelerating` motion and the survive clock and zone rules, stating that every value is trainer-authored and nothing is a ROTMG fidelity claim.
- `docs/deferred-work.md`: no new entry (plan V59, "Recorded Decisions").
- In the final report, tell the owner to paste the updated description into the itch.io page after merge, and that the values are a first build awaiting their play test.

**Focused checks:** none beyond reading the two documents against the shipped data.

**Acceptance:** the documentation matches the shipped data and the description names the new encounter and its zone.
