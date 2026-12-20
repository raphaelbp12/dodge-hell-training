# Plan V63: Options - One Dialog For Game, Graphics, Sounds And Keys

Phases 180-186. [The implementation plan](../implementation-plan.md) is the reusable process and the authority for how to work. This file is the authority for what these phases build and why. It is not authorization to implement them by itself.

This plan replaces the Controls dialog with an Options dialog of four tabs (Game, Graphics, Sounds, Keys). It opens once at page load until the player turns that off. Every option is remembered between visits. The work also removes the duplication that the options would otherwise multiply.

## Sources And Decision Authority

- [The implementation plan](../implementation-plan.md): reusable process.
- The owner's request of 2026-12-20 and three rounds of questions answered the same day. Every `DC-V63` below is an owner decision, except those marked "derived", which follow from one and are named as such so the owner can overturn them.
- [The mechanics contract](mechanics.md): the speed formula already in `STAT_RULES.movement`. This plan adds no ROTMG claim.
- [The deferred register](deferred-work.md): D48 (camera speed presets) is promoted by DC-V63-13. The "key rebinding" line of its out-of-scope list is reversed by DC-V63-3.
- `AGENTS.md`, Scope and design: "a tuning UI" stays out of scope. DC-V63-9 approves the player speed slider as the one exception.

Plan V62 (phases 173-176 in its own numbering) lives on the branch `implement/plan-v62` and is not in this branch's plan table. This plan therefore takes the number V63, and its deferred entries start at D83 because that branch uses D82.

If this file and a recorded decision of an earlier plan disagree, stop and ask; in an orchestrated run, mark the step `blocked`.

## Completed Baseline

What the code does today, checked on 2026-12-20 at commit 5bbe3df:

- `ui/ControlsDialog.tsx` is a modal key list opened by K or a button, from the navbar and from a live fight's side menu. A replay's menu has no Controls button, because K plays and pauses there.
- Mute and Music are checkboxes in the navbar and the side menu. They, and the H overlay flag, reset at every page load. Only the zoom and the "Custom bosses" flag are stored.
- `muted`, `music`, the zoom and the overlay flag travel as separate props through `App`, `ChallengeScreen` and `EncounterScreen`.
- `HitAudio` plays the hit-on-player sound straight to the speakers. Every other sound goes through the mixer in `fx/audio/index.ts`. A volume applied to the mixer would miss the hit sound.
- The "prefers reduced motion" query is written in four TypeScript places: `survive-zone-particles.ts`, `fx/juice/index.ts`, `fx/backdrop.ts` and `ui/PhasePreview.tsx`.
- Particles come from two systems: the juice layer (`fx/juice/`) and the lantern's rising icons (`survive-zone-particles.ts`, drawn by `survive-zone-ring.ts`).
- Movement and Q/E are read through Phaser `Key` objects, which match `event.keyCode` (the character). Their suppression, and every other key, matches `event.code` (the physical position). The codes are repeated in five places in `encounter.ts` and again in `overlay-visibility.ts`, `camera-rotation.ts` and `KeyHints.tsx`.
- `encounter.ts` is at its lint limit of 955 lines, and that limit may only go down.

## Confirmed Design

Carried forward unchanged: the fixed-step deterministic simulation; records compared only under equal rules versions; a replay that plays from its seed and recorded inputs; the system's reduced-motion setting and the software-renderer "lite" mode, which both still win over any option; no React update per projectile or per frame.

Added by this plan:

- One Options dialog, replacing Controls, with tabs Game, Graphics, Sounds and Keys, and a footer with "Do not open this dialog on startup" and Close.
- One stored options object, one mixer for all sound, one reduced-motion check and one switch for all particles.
- A player speed of 0 to 75 SPD for Training, with its own records.
- Three camera rotation speeds and a switch for the start countdown.
- Changeable keys for the eleven fight and camera actions.

Not added: rebinding of menu, replay, Esc, Enter, Tab or K; a second key per action; mouse side buttons (D83); speed in Challenge (D84); separate music and effects volumes; a whole-dialog reset; new sounds or effects.

## Recorded User Decisions - 2026-12-20

Dialog:

- **DC-V63-1.** Options replaces Controls. K and the former Controls button open it, and the key list becomes its Keys tab. The Help page keeps its own key list, status effects and the "Custom bosses" flag.
- **DC-V63-2.** Four tabs: Game, Graphics, Sounds, Keys. The dialog always opens on Game.
- **DC-V63-3.** Players can change keys. This reverses the "no key rebinding" line of the deferred register. Details: DC-V63-25 to DC-V63-32.
- **DC-V63-4.** The dialog opens once per page load, before any fight and never between fights, until the checkbox "Do not open this dialog on startup" is ticked. With storage blocked it opens at every load, because nothing can be remembered.
- **DC-V63-5.** The Mute and Music checkboxes leave the navbar and the side menu. They live only in the Sounds tab.
- **DC-V63-6.** Every option is stored, mute and music included.
- **DC-V63-7.** A replay's menu gets an Options button without a hotkey, because K plays and pauses there.

Game tab:

- **DC-V63-8.** Player speed applies to Training only. Challenge always plays at the Paladin's own 41 SPD.
- **DC-V63-9.** The slider runs from 0 to 75 SPD in whole steps, 4 to 9.6 tiles per second by the existing formula; the default is 41. It is the one approved exception to "no tuning UI". Below 41 a chasing enemy may be faster than the player; that is accepted, and `validateShippedEncounter` keeps comparing with the default speed.
- **DC-V63-10.** A speed change applies from the next start or retry. A permanent line under the slider says: "Applies from your next start or retry. Training only."
- **DC-V63-11.** A Training fight at another speed is saved in history and can be replayed. Its records are kept apart per speed, as phase drills are, and labelled with the speed, for example "60 SPD". A replay always plays at its recorded speed.
- **DC-V63-12.** Fights at another speed earn no skill medals and do not count as the best time on the boss card, the same as phase drills.
- **DC-V63-13.** Camera rotation speed is Slow (1.5), Normal (3.0, the default) or Fast (4.5 radians per second), the values of D48. It applies at once, in every mode.
- **DC-V63-14.** A "Start countdown" switch, on by default. Off skips the 3-second wait at the start of every fight in Training, in Challenge and in a replay. Retry already has no wait. The simulation is stopped during the countdown, so records are not affected.

Graphics tab (they apply to fights, replays and the home previews):

- **DC-V63-15.** One "Particles" switch covers hits, near misses, the lantern's rising icons, the movement trail, weapon sparks, bomb debris, spawn and phase rings, death puffs, confetti and floating dust.
- **DC-V63-16.** "Weapon beam" off hides the blade and the translucent hit-zone rectangle and leaves only the circle at the tip.
- **DC-V63-17.** "Player statuses" off hides only the chips under the character. The side menu still lists them. The H key keeps working as today, for the current visit: it hides the hit zone, the chips and the timer.
- **DC-V63-18.** Own switches for screen shake, projectile glow, screen flashes (the red hit flash and the low-health pulse), damage numbers, health bars, the animated background and the phase banner.
- **DC-V63-19.** "Health bars" covers only the small bars under the player and the enemies. The boss bar and the HP display stay. "Phase banner" covers the phase name and the "Dodge!" flash.
- **DC-V63-20.** "All effects" off counts every Graphics switch as off, except damage numbers and health bars, which keep their own setting. Attack warnings, bomb landing circles, bomb explosions, the lantern's zone and the weapon's tip circle always stay.
- **DC-V63-21.** "All effects", in Graphics and in Sounds, overrides the switches below it without changing them. Those switches are shown disabled, with their own values kept.

Sounds tab:

- **DC-V63-22.** One volume from 0 to 100 percent and one mute. 100 percent is today's loudness, so the slider only lowers it. Default 100.
- **DC-V63-23.** Switches for music, for all effects, and for almost hit, hit on enemy, hit on player, enemy shots and the low-health heartbeat. "All effects" does not touch the music.
- **DC-V63-24.** The countdown, bomb, phase, enemy spawn, enemy death, defeat and victory sounds have no switch of their own. They follow "All effects".

Keys tab:

- **DC-V63-25.** Eleven actions can be changed: move up, left, down and right; rotate left and right; reset camera; zoom out and in; hide overlays; retry. Every other key is fixed and listed read-only.
- **DC-V63-26.** One key per action.
- **DC-V63-27.** A key already used by another action is refused, with a message that names that action. Esc, Enter, Tab and K are refused the same way.
- **DC-V63-28.** Allowed: letters, the digit row, punctuation, Space, the arrows, Left Shift, Right Shift, and the right and middle mouse buttons. Left and Right Shift are different keys.
- **DC-V63-29.** Mouse buttons count only while the pointer is over the arena. Their browser actions (context menu, autoscroll) are blocked there while they are assigned.
- **DC-V63-30.** A changed key is shown by the character the player typed, so a key marked "Z" reads "Z" on a French keyboard.
- **DC-V63-31.** In a replay the playback keys win over a changed key that clashes with them.
- **DC-V63-32.** "Reset keys" exists on the Keys tab only. While Shift is assigned, the tab notes that pressing Shift five times quickly can open the Windows Sticky Keys prompt.

Code cleanup:

- **DC-V63-33.** The duplication the options touch is removed on the way: one options store, one mixer, one reduced-motion check, one particle switch.
- **DC-V63-34.** A separate phase with no visible change also joins the older storage classes, the remaining key codes and the dialog code.

Derived, for the owner to overturn:

- **DC-V63-35 (derived from 12).** A fight at another speed never becomes the automatic "best run" replay. The library keeps one best run per boss and replaces it whenever the rules version differs, so a fight at 60 SPD would delete the player's best at 41. The player can still save such a replay by hand.
- **DC-V63-36 (derived from 18 and 20).** "Animated background" means the whole `Backdrop` layer, its still scenery included, and the darkened corners. The arena floor stays. One meaning serves both the switch and "All effects".
- **DC-V63-37 (derived from 25 and 28).** Movement and rotation are read by physical position, as every other key already is. On a non-QWERTY keyboard the default movement keys therefore move to the positions of W, A, S and D.

## Architecture

- `game/config/options.ts` (pure): the options type, the defaults, the limits, `parseGameOptions`, and `shownGraphics` and `heardSounds`, which resolve the two "All effects" overrides. Nothing else reads the raw switches.
- `game/config/key-bindings.ts` (pure): the action ids, the default bindings, the allowed and the reserved codes, and the check that accepts or refuses a key.
- `storage/stored-preference.ts`: one small class for "one JSON value under one storage key, with a parser and a default". The options use it from phase 180. The older classes join it in phase 185.
- `ui/options/`: the dialog, one component per tab, and `OptionsContext`. `App` owns the options and provides them. Screens read the context, so no new prop is passed through `ChallengeScreen` or `HomeScreen`. React holds no per-frame value.
- `EncounterHandle.setOptions(options)` replaces `setMuted` and `setMusicEnabled`. It is the one door for live changes; it redraws a paused scene.
- All sound leaves through one output node of the mixer, which carries volume and mute. The hit-on-player sound connects to that node, after the limiter, so its loudness at 100 percent does not change.
- `game/phaser/held-inputs.ts` (pure): which actions are held, from press, release, suppress and clear. It replaces the Phaser `Key` objects and the `suppressedMovement` set.
- `game/phaser/weapon-beam.ts`: the beam drawing, moved out of `encounter.ts`, which must not grow past its line limit.
- `PlayerState.speedTilesPerSecond` is set once by `createSimulation`. `playerTravelTiles` reads it instead of the Paladin constant. The simulation knows nothing about the options.

## Target Data Shapes

```ts
export type RotationSpeed = "slow" | "normal" | "fast";

export type GameOptions = Readonly<{
  openOnStartup: boolean;             // true
  playerSpeedStat: number;            // 41, whole, 0 to 75
  startCountdown: boolean;            // true
  cameraRotationSpeed: RotationSpeed; // "normal"
  graphics: Readonly<Record<
    | "allEffects" | "screenShake" | "weaponBeam" | "particles" | "projectileGlow"
    | "playerStatuses" | "screenFlashes" | "damageNumbers" | "healthBars"
    | "animatedBackground" | "phaseBanner",
    boolean                           // all true
  >>;
  sounds: Readonly<{
    volumePercent: number;            // 100, whole, 0 to 100
    muted: boolean;                   // false
    music: boolean;                   // true, as are all below
    allEffects: boolean;
    almostHit: boolean;
    hitOnEnemy: boolean;
    hitOnPlayer: boolean;
    enemyShots: boolean;
    lowHealthHeartbeat: boolean;
  }>;
  keys: KeyBindings;                  // added in phase 184
}>;

/** `code` is a KeyboardEvent.code, or "MouseMiddle" / "MouseRight". `label` is what the player sees. */
export type KeyBinding = Readonly<{ code: string; label: string }>;
export type KeyBindings = Readonly<Record<ActionId, KeyBinding>>;

// CreateSimulationOptions gains:
/** Absent means the Paladin's own speed. */
playerSpeedStat?: number;

// ReplayFile (formatVersion stays 1) gains:
/** Present only when the fight was played at another speed than the Paladin's own. */
playerSpeedStat?: number;
```

- Storage key: `dodge-hell-training.options`. A missing or invalid field takes its default and leaves the others alone.
- Rules version of a fight at another speed: the version it would have had, drill suffix included, plus `-spd<N>`. At 41 there is no suffix, so no stored record changes its group.

## Approved Scope And Review Gates

In scope: the dialog, the options above, their storage, the merges named in DC-V63-33 and DC-V63-34, tests, the changelog, the itch.io description, `docs/mechanics.md`, `docs/replays.md`, D48 and the out-of-scope lines.

Gates:

- No shipped encounter's data, rules version or fingerprint changes in any phase.
- With default options the game looks and sounds as it does today, except for the dialog itself and the moved Mute and Music checkboxes.
- The owner looks at the dialog in phase 181 and at the Graphics tab in phase 182 before the final gates. In an orchestrated run, capture screenshots into an `app/*.local` folder instead.
- `npm run bench` against the base commit and the benchmark gate pass once, after phase 183, the only phase that changes the simulation.
- The itch.io description changes in the same pull request. After merge the owner pastes it into the itch.io page.

## Phase Index

| Phase | Title | Status | Dependencies |
| ----- | ----- | ------ | ------------ |
| 180 | One Options Store And One Mixer | complete | none |
| 181 | The Options Dialog And The Sounds Tab | complete | 180 |
| 182 | The Graphics Tab | complete | 181 |
| 183 | The Game Tab | complete | 181 |
| 184 | Changeable Keys | complete | 181 |
| 185 | Cleanup Without Visible Change | complete | 184 |
| 186 | Options Acceptance And Handoff | complete | 182, 183, 184, 185 |

Phases 182, 183 and 184 all edit `encounter.ts`, so run them one after another.

## Phase 180: One Options Store And One Mixer

Status: complete. Dependencies: none. [Phase 180 record](plan-archive/phase-180.md).

One stored options model, one shared audio mixer and one path from the options to the running game are in place.

- 180.1 The Options Model And Its Storage - complete. Dependencies: none.
- 180.2 One Mixer With Volume And Sound Switches - complete. Dependencies: 180.1.
- 180.3 One Door From The Options To The Game - complete. Dependencies: 180.1, 180.2.

## Phase 181: The Options Dialog And The Sounds Tab

Status: complete. Dependencies: 180. [Phase 181 record](plan-archive/phase-181.md).

The Options dialog replaces Controls, has its Sounds tab and opens at startup.

- 181.1 The Dialog, Its Tabs And The Sounds Tab - complete. Dependencies: 180.3.
- 181.2 Opening At Startup - complete. Dependencies: 181.1.

## Phase 182: The Graphics Tab

Status: complete. Dependencies: 181. [Phase 182 record](plan-archive/phase-182.md).

The Graphics tab switches the effect layers and overlays, in fights and previews.

- 182.1 The Effect Layers Obey The Options - complete. Dependencies: 180.3.
- 182.2 The Overlays, The Previews And The Tab - complete. Dependencies: 181.1, 182.1.

## Phase 183: The Game Tab

Status: complete. Dependencies: 181. [Phase 183 record](plan-archive/phase-183.md).

The Game tab sets camera speed, the start countdown and player speed, with records kept per speed.

- 183.1 Camera Speed And The Start Countdown - complete. Dependencies: 181.1.
- 183.2 Player Speed In The Simulation, The Session And The Replay - complete. Dependencies: 180.3.
- 183.3 Records Per Speed And The Slider - complete. Dependencies: 183.1, 183.2.

## Phase 184: Changeable Keys

Status: complete. Dependencies: 181. [Phase 184 record](plan-archive/phase-184.md).

Every fight key can be changed in the Keys tab, and every key hint shows the chosen key.

- 184.1 The Binding Rules - complete. Dependencies: 180.1.
- 184.2 The Fight Reads Actions Instead Of Keys - complete. Dependencies: 184.1.
- 184.3 The Keys Tab And Every Key Hint - complete. Dependencies: 181.1, 184.2.

## Phase 185: Cleanup Without Visible Change

Status: complete. Dependencies: 184. [Phase 185 record](plan-archive/phase-185.md).

One storage helper, one dialog shell and one table of fixed keys replace the duplicates with no visible change.

- 185.1 One Storage Helper - complete. Dependencies: 180.1.
- 185.2 One Dialog Shell And One Table Of Fixed Keys - complete. Dependencies: 184.3.

## Phase 186: Options Acceptance And Handoff

Status: complete. Dependencies: 182, 183, 184, 185. [Phase 186 record](plan-archive/phase-186.md).

The options have browser acceptance cases and updated documents; `npm run verify`, the 129-test non-soak browser suite and the benchmark gate passed (mutation diff left to CI).

- 186.1 Browser Acceptance - complete. Dependencies: 182.2, 183.3, 184.3, 185.2.
- 186.2 Documentation Handoff - complete. Dependencies: 186.1.
