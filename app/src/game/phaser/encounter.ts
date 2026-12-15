import Phaser from "phaser";
import { cameraRelativeInput } from "./camera-relative-input";
import {
  archetypeOf,
  ENCOUNTER_CONFIG,
  type EncounterConfig,
} from "../config/encounter";
import {
  DEFAULT_DEBUG_SETTINGS,
  DEBUG_RULES_VERSION,
  type DebugSettings,
} from "../config/debug";
import { PALADIN_STATS } from "../config/stats";
import {
  visibleConditions,
  type VisibleCondition,
} from "../simulation/conditions";
import { hasCondition } from "../simulation/conditions";
import { forceNextSubPhase } from "../simulation/phases";
import type { CreateSimulationOptions } from "../simulation/simulation";
import { arbitrarySeed } from "../simulation/random";
import type {
  AcceptedHit,
  DrillSelection,
  SimulationEvent,
  Vector2,
} from "../models";
import { SessionController, type AttemptResult } from "../session/session";
import type { DetonationEvent } from "../simulation/simulation";
import type { SimulationState } from "../simulation/state";
import { HitAudio } from "./hit-audio";
import {
  DamageNumberField,
  damageNumberOffsetYPixels,
  hitboxBottomTiles,
  hitboxXRangeTiles,
} from "./damage-numbers";
import {
  addEnemyDamageNumbers,
  EnemyDamageWindows,
} from "./enemy-damage-window";
import { phaseViewOf, type PhaseView } from "./view";
import {
  initialCameraRotation,
  resetCameraRotation,
  rotationInputOf,
  stepCameraRotation,
} from "./camera-rotation";
import { uprightPlacement } from "./camera-upright";
import { ArenaRenderer } from "./arena-renderer";
import {
  pixelsPerTile,
  presentation,
  tilesToPixels,
} from "./presentation";
import { replayAimShown } from "./replay-aim";
import { ReplayView, shownAimRadians } from "./replay-view";
import { createNumberText } from "./hit-number-text";
import { enemyInspection, hitNumberInspection, type DamageNumberLabel } from "./inspect-view";
import type { PlaybackView } from "../replay/playback";
import { enemyHealthBarLayout, healthBarLayout, type HealthBarLayout } from "./health-bar";
import { pointerAimRadians } from "./camera-aim";
import { attachTimeCounter, inspectTimeCounter } from "./time-counter-text";
import { weaponZonePixels } from "./hit-zone-drawing";
import { drawConditionChipsFor } from "./condition-chips";
import {
  acceptsGameplayKeys,
  focusFacts,
  GAMEPLAY_KEY_CODES,
  gameplayFocus,
  nextOverlaysVisible,
  shownWhenVisible,
  weaponZoneShown,
} from "./overlay-visibility";
import { WEAPON_HIT_ZONE_WIDTH_TILES } from "../config/data";
import { EncounterFx } from "./fx/encounter-fx";

/** Plan V59 DC-V59-16: the survive clock and the zone's state, as the HUD shows them. */
function surviveView(state: SimulationState): Pick<EncounterView, "surviveClockSeconds" | "surviveZone"> {
  const { fixedStepSeconds } = state.config.simulation;
  const zone = state.config.surviveZone;
  return {
    surviveClockSeconds: state.surviveClockTicks * fixedStepSeconds,
    surviveZone:
      zone === undefined
        ? null
        : {
            chargeFraction: Math.min(1, (state.surviveZoneChargeSteps * fixedStepSeconds) / zone.chargeSeconds),
            lit: state.surviveZoneChargeSteps * fixedStepSeconds >= zone.chargeSeconds - fixedStepSeconds / 2,
          },
  };
}

export type EncounterView = {
  healthHp: number;
  elapsedSeconds: number;
  /** Plan V59: the clock the survive goal reads; `elapsedSeconds` runs at real speed. */
  surviveClockSeconds: number;
  /** The zone's charge as a fraction of its lit threshold (at most 1) and whether it is lit; `null` without a zone. */
  surviveZone: { chargeFraction: number; lit: boolean } | null;
  hitsTaken: number;
  status: "running" | "countdown" | "paused" | "ended";
  countdownRemainingSeconds: number;
  zoom: number;
  result: AttemptResult | null;
  finalHitAmounts?: readonly number[];
  debug?: boolean;
  /** The primary enemy's current top-level phase and its derived label. */
  phaseIndex: number;
  phaseLabel: string;
  /** The primary archetype's authored top-level phase count. */
  phaseCount: number;
  /** The active drill selection; null is the full fight. */
  drill: DrillSelection | null;
  /** Boss progress and sub-phase fields, shared with the Home preview (V17). */
  bossHealthFraction: PhaseView["bossHealthFraction"];
  phaseProgress: PhaseView["phaseProgress"];
  phaseEndsAtFraction: PhaseView["phaseEndsAtFraction"];
  phaseTimedSeconds: PhaseView["phaseTimedSeconds"];
  subPhaseId: PhaseView["subPhaseId"];
  /** The player's visible conditions, for the HUD list. */
  conditions: readonly VisibleCondition[];
  /** The replay's timeline state; null or absent for a live attempt. */
  playback?: PlaybackView | null;
};

export type EncounterHandle = {
  destroy(): void;
  resume(): void;
  pause(): void;
  retry(): void;
  applyDrill(drill: DrillSelection | null): void;
  setMuted(muted: boolean): void;
  /** Turns only the music on or off; sound effects follow `setMuted`. */
  setMusicEnabled(enabled: boolean): void;
  setControlsOpen(open: boolean): void;
  setDebugSettings(settings: DebugSettings): void;
  /** Debug panel's "next sub-phase" action; a no-op without sub-phases. */
  advanceSubPhase(): void;
  /** Replay only: jumps to a step (clamped to the scan), or by `step` from the live step when `relative`. */
  seekReplay(step: number, relative?: boolean): void;
  /** Replay only: one of `PLAYBACK_SPEEDS`. */
  setReplaySpeed(speed: number): void;
};

type EncounterOptions = {
  /** Which encounter to run (K14); omitted means the shipped Crystal Worm default. */
  config?: EncounterConfig;
  /** Pins spawn placement so a run can be reproduced; omitted means varied. */
  seed?: number;
  /** Drill mode (step 22.5): starts the primary enemy in one phase, optionally looping it. */
  drill?: CreateSimulationOptions;
  replay?: ConstructorParameters<typeof SessionController>[3];
  challengeEntry?: ConstructorParameters<typeof SessionController>[4]; // a Challenge fight's playlist entry, so the attempt is recorded
  initialZoom?: number;
  initialMuted?: boolean;
  /** Presentation-only music flag; omitted means on. */
  initialMusicEnabled?: boolean;
  initialDebugSettings?: DebugSettings;
  onZoomChange?: (zoom: number) => void;
  /** Presentation-only overlays flag (V50); omitted means visible. */
  initialOverlaysVisible?: boolean;
  onOverlaysVisibleChange?: (visible: boolean) => void;
  onResult?: (result: AttemptResult, recording?: SessionController["recording"]) => void;
  /** Challenge (DC-V54-16): the R key asks for a new run instead of retrying. */ onRetryRequest?: () => void;
};

/** Cap group of the player's numbers (D-36-9); enemies use their numeric id. Used only for the cap. */
const PLAYER_CAP_GROUP = "player";

const encounters = new WeakMap<HTMLElement, EncounterScene>();

class EncounterScene extends Phaser.Scene {
  private session: SessionController;
  private get state() {
    return this.session.simulation;
  }
  private arenaRenderer!: ArenaRenderer;
  private healthBar!: Phaser.GameObjects.Graphics;
  /** One bar per enemy, grown on demand and reused; surplus bars are cleared. */
  private enemyHealthBars: Phaser.GameObjects.Graphics[] = [];
  private weaponZone!: Phaser.GameObjects.Graphics;
  private replayView!: ReplayView;
  /** Last pointer position in canvas pixels; null until the first pointer movement (D-31-11). */
  private pointerScreen: { x: number; y: number } | null = null;
  private onPointerMove = (pointer: Phaser.Input.Pointer): void => {
    this.pointerScreen = { x: pointer.x, y: pointer.y };
  };
  private conditionChips!: Phaser.GameObjects.Graphics;
  private conditionChipTexts: Phaser.GameObjects.Text[] = [];
  /** Presentation-only random source for number placement; never the simulation seed (D-36-2). */
  private damageNumbers = new DamageNumberField<DamageNumberLabel>(
    () => Math.random(),
    presentation.hitNumbers,
    (label) => label.text.destroy(),
  );
  private enemyDamageWindows = new EnemyDamageWindows(
    presentation.hitNumbers.enemyIntervalSeconds,
  );
  private finalHitAmounts: number[] = [];
  private hitAudio = new HitAudio(() =>
    this.sound instanceof Phaser.Sound.WebAudioSoundManager
      ? this.sound.context
      : null,
  );
  private unlockAudio = (): void => this.hitAudio.unlock();
  /** Presentation-only effect layers (particles, shake, sound); they never touch the simulation. */
  private fx = new EncounterFx(this, () => this.host, () =>
    this.sound instanceof Phaser.Sound.WebAudioSoundManager ? this.sound.context : null);
  private keys!: Record<
    "north" | "south" | "east" | "west" | "rotateLeft" | "rotateRight",
    Phaser.Input.Keyboard.Key
  >;
  private zoom: number;
  /** Hit zone, condition chips and time counter are drawn only while true (D-50-6); never simulated or recorded. */
  private overlaysVisible: boolean;
  private rotation = initialCameraRotation();
  /** Seconds of frame delta the rotation model was stepped with a net turn input since the last reset. */
  private rotationTurningSeconds = 0;
  private heldControls = new Set<string>();
  private controlsOpen = false;
  private suppressedMovement = new Set<string>();
  private processedKeyEvents = new WeakSet<KeyboardEvent>();
  private disposed = false;
  private skipDelta = true;
  private hudRemainingMilliseconds = 0;
  private host: HTMLElement;
  private publish: (view: EncounterView) => void;
  private onResult: EncounterOptions["onResult"];
  private onZoomChange: EncounterOptions["onZoomChange"];
  private onOverlaysVisibleChange: EncounterOptions["onOverlaysVisibleChange"];
  private onRetryRequest: () => void;

  constructor(
    host: HTMLElement,
    publish: (view: EncounterView) => void,
    options: EncounterOptions,
  ) {
    super("Encounter");
    this.session = new SessionController(
      options.seed === undefined ? arbitrarySeed : () => options.seed!,
      options.drill ?? {},
      options.config ?? ENCOUNTER_CONFIG,
      options.replay, options.challengeEntry, // the file to play back, or the Challenge entry to record
    );
    this.host = host;
    this.publish = publish;
    this.zoom = options.initialZoom ?? ENCOUNTER_CONFIG.camera.defaultZoom;
    this.onResult = options.onResult;
    this.onZoomChange = options.onZoomChange;
    this.overlaysVisible = options.initialOverlaysVisible ?? true;
    this.onOverlaysVisibleChange = options.onOverlaysVisibleChange;
    this.onRetryRequest = options.onRetryRequest ?? (() => this.retry());
    this.setMuted(options.initialMuted ?? false);
    this.fx.setMusicEnabled(options.initialMusicEnabled ?? true);
    this.session.setDebugSettings(
      options.initialDebugSettings ?? DEFAULT_DEBUG_SETTINGS,
    );
  }

  create(): void {
    if (this.disposed) return;
    this.arenaRenderer = new ArenaRenderer(this, () => this.state);
    this.healthBar = this.add.graphics().setDepth(3);
    this.conditionChips = this.add.graphics().setDepth(3);
    attachTimeCounter(this, () => ({ state: this.state, zoom: this.zoom, cameraRotation: this.cameraRotation, overlaysVisible: this.overlaysVisible }));
    this.weaponZone = this.add.graphics().setDepth(2);
    this.replayView = new ReplayView(this);
    this.input.on(Phaser.Input.Events.POINTER_MOVE, this.onPointerMove);
    const keyboard = this.input.keyboard!;
    this.keys = keyboard.addKeys(
      {
        north: "W",
        south: "S",
        east: "D",
        west: "A",
        rotateLeft: "Q",
        rotateRight: "E",
      },
      false,
      false,
    ) as typeof this.keys;
    keyboard.on("keydown", this.onKeyDown);
    keyboard.on("keyup", this.onKeyUp);
    this.host.addEventListener("focusout", this.onFocusOut);
    this.host.addEventListener("pointerdown", this.unlockAudio);
    window.addEventListener("blur", this.pauseForFocus);
    document.addEventListener("visibilitychange", this.onVisibility);
    this.scale.on(Phaser.Scale.Events.RESIZE, this.centerCamera, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.dispose, this);
    this.session.start();
    this.arenaRenderer.drawGround();
    this.drawEntities();
    this.centerCamera();
    this.host.focus({ preventScroll: true });
    this.hitAudio.unlock();
    this.publishView();
  }

  private gameplayFocused = (): boolean =>
    gameplayFocus(document.activeElement === this.host, this.session.isReplay, focusFacts(document.activeElement));

  private onKeyDown = (event: KeyboardEvent): void => {
    if (this.processedKeyEvents.has(event)) return;
    this.processedKeyEvents.add(event);
    if (this.controlsOpen) return;
    if (
      (document.activeElement as HTMLElement | null)?.closest(
        "[data-debug-tools]",
      )
    ) {
      if (["KeyW", "KeyA", "KeyS", "KeyD", "KeyQ", "KeyE"].includes(event.code))
        this.suppressedMovement.add(event.code);
      return;
    }
    if (
      this.disposed ||
      document.hidden ||
      !this.host.closest("main")?.contains(document.activeElement)
    )
      return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    this.hitAudio.unlock();
    if (event.code === "KeyR" || event.code === "Escape") {
      if (event.code === "Escape" && !["playing", "paused"].includes(this.session.phase))
        return;
      event.preventDefault();
      if (event.repeat || this.heldControls.has(event.code)) return;
      this.heldControls.add(event.code);
      if (event.code === "KeyR") this.onRetryRequest();
      else if (this.session.phase === "paused") this.resume();
      else this.pauseForFocus();
      return;
    }
    if (!acceptsGameplayKeys(this.gameplayFocused(), this.session.phase)) return;
    if (!GAMEPLAY_KEY_CODES.has(event.code)) return;
    event.preventDefault();
    if (event.repeat) return;
    this.suppressedMovement.delete(event.code);
    if (event.code === "KeyZ" && this.session.phase === "playing") {
      this.rotation = resetCameraRotation();
      this.rotationTurningSeconds = 0;
    }
    const { minZoom, maxZoom, zoomStep } = ENCOUNTER_CONFIG.camera;
    const previousZoom = this.zoom;
    if (event.code === "KeyO")
      this.zoom = Math.max(minZoom, this.zoom - zoomStep);
    if (event.code === "KeyP")
      this.zoom = Math.min(maxZoom, this.zoom + zoomStep);
    const overlaysVisible = nextOverlaysVisible(this.overlaysVisible, event);
    if (overlaysVisible !== this.overlaysVisible) {
      this.overlaysVisible = overlaysVisible;
      this.onOverlaysVisibleChange?.(overlaysVisible);
      this.drawEntities();
    }
    if (this.zoom !== previousZoom) {
      this.onZoomChange?.(this.zoom);
      this.drawEntities();
    }
    this.centerCamera();
    if (event.code === "KeyO" || event.code === "KeyP") this.publishView();
  };

  private onKeyUp = (event: KeyboardEvent): void => {
    if (this.processedKeyEvents.has(event)) return;
    this.processedKeyEvents.add(event);
    this.heldControls.delete(event.code);
    this.suppressedMovement.delete(event.code);
  };

  private clearMovement(): void {
    const codes = { north: "KeyW", south: "KeyS", east: "KeyD", west: "KeyA", rotateLeft: "KeyQ", rotateRight: "KeyE" };
    for (const [direction, code] of Object.entries(codes)) {
      if (this.keys[direction as keyof typeof this.keys].isDown)
        this.suppressedMovement.add(code);
    }
    this.input.keyboard?.resetKeys();
    this.skipDelta = true;
  }

  private onFocusOut = (event: FocusEvent): void => {
    // Clicking a transport button moves focus off the host; that must not pause playback.
    if (this.session.isReplay) return;
    if (
      event.relatedTarget instanceof HTMLElement &&
      event.relatedTarget.closest("[data-debug-tools]")
    ) {
      this.clearMovement();
      return;
    }
    this.pauseForFocus();
  };
  private onVisibility = (): void => {
    if (document.hidden) this.pauseForFocus();
  };
  private pauseForFocus = (): void => {
    if (this.disposed || this.state.phase === "ended") return;
    this.pause();
  };

  /** Pauses the session and publishes the current view (R09). */
  pause(): void {
    if (this.disposed) return;
    this.session.pause();
    this.hitAudio.stop();
    this.fx.setPaused(true);
    this.clearMovement();
    this.publishView();
  }

  resume(): void {
    if (
      this.disposed ||
      this.controlsOpen ||
      document.hidden ||
      this.state.phase === "ended"
    )
      return;
    this.clearMovement();
    this.hitAudio.unlock();
    this.session.resume();
    this.fx.setPaused(false);
    this.host.focus({ preventScroll: true });
    this.publishView();
  }

  retry(): void {
    if (this.disposed || this.controlsOpen || document.hidden || !this.session.retry()) return;
    this.resetAttemptCleanup();
    // Retry from the pause menu starts a running attempt without resume(), so unpause the fx here.
    this.fx.setPaused(false);
    this.host.focus({ preventScroll: true });
    this.drawEntities();
    this.centerCamera();
    this.publishView();
  }

  /**
   * Applies a drill selection to the live attempt (R09, R16). It reuses the
   * Retry presentation cleanup, then leaves the fresh attempt paused so the
   * panel can stay open.
   */
  applyDrill(drill: DrillSelection | null): void {
    if (this.disposed || !this.session.applyDrill(drill)) return;
    this.resetAttemptCleanup();
    this.drawEntities();
    this.centerCamera();
    this.publishView();
  }

  private resetAttemptCleanup(): void {
    this.clearHitNumbers();
    this.arenaRenderer.clearExplosions();
    this.arenaRenderer.resetCounters();
    this.fx.reset();
    this.hitAudio.reset();
    this.hitAudio.unlock();
    this.finalHitAmounts = [];
    this.rotation = resetCameraRotation();
    this.rotationTurningSeconds = 0;
    this.clearMovement();
    this.hudRemainingMilliseconds = 0;
  }

  /** Replay seek: the old timeline's transient effects go, and the new state is drawn and published at once. */
  seekReplay(step: number, relative = false): void {
    if (this.disposed || !this.session.playback) return;
    this.session.seek(relative ? this.session.playback.view().step + step : step);
    this.clearHitNumbers();
    this.arenaRenderer.clearExplosions();
    this.fx.reset();
    this.fx.setPaused(this.session.phase === "paused");
    this.hitAudio.stop();
    this.finalHitAmounts = [];
    this.drawEntities();
    this.centerCamera();
    this.publishView();
  }

  setReplaySpeed(speed: number): void {
    if (this.disposed || !this.session.playback) return;
    this.session.setPlaybackSpeed(speed);
    this.publishView();
  }

  private shownAim = (): number | null => shownAimRadians(this.session.playback, () => this.aimRadians());

  setMusicEnabled = (enabled: boolean): void => this.fx.setMusicEnabled(enabled);
  setMuted(muted: boolean): void {
    this.fx.setMuted(muted);
    this.hitAudio.setMuted(muted);
    if (!muted) this.hitAudio.unlock();
  }

  setDebugSettings(settings: DebugSettings): void {
    if (this.disposed) return;
    this.session.setDebugSettings(settings);
    if (!this.arenaRenderer) return;
    this.drawEntities();
    this.publishView();
  }

  advanceSubPhase(): void {
    if (this.disposed || this.state.phase !== "playing") return;
    const enemy = this.state.enemies.find(
      (candidate) => candidate.archetypeId === this.state.config.primaryArchetypeId,
    );
    if (!enemy) return;
    forceNextSubPhase(this.state, enemy, archetypeOf(this.state.config, enemy.archetypeId));
    if (this.arenaRenderer) this.drawEntities();
    this.publishView();
  }

  setControlsOpen(open: boolean): void {
    if (this.disposed || this.state.phase === "ended") return;
    this.controlsOpen = open;
    if (open) this.pauseForFocus();
    this.clearMovement();
    this.heldControls.clear();
    this.publishView();
  }

  override update(_time: number, delta: number): void {
    if (!this.disposed) this.replayView.scan(this.session.playback, delta, () => this.publishView());
    if (
      this.disposed ||
      !this.keys ||
      this.controlsOpen ||
      this.session.phase === "paused" ||
      document.hidden
    )
      return;
    // After the end nothing simulates; effects still play out.
    if (this.session.phase === "ended")
      return this.fx.frame(this.session, this.zoom, this.cameraRotation, delta, 0);
    if (
      !this.session.isReplay &&
      document.activeElement !== this.host &&
      !(document.activeElement as HTMLElement | null)?.closest(
        "[data-debug-tools]",
      )
    ) {
      this.pauseForFocus();
      return;
    }
    if (this.skipDelta) {
      this.skipDelta = false;
      return;
    }
    const previousPhase = this.session.phase;
    const gameplayFocused = this.gameplayFocused();
    const previousSeconds = this.state.elapsedSeconds;
    const currentHits: AcceptedHit[] = [];
    const newDetonations: DetonationEvent[] = [];
    const newEvents: SimulationEvent[] = [];
    if (this.session.phase === "playing") {
      const rotationInput = rotationInputOf(
        { q: this.keys.rotateLeft.isDown, e: this.keys.rotateRight.isDown },
        gameplayFocused,
        this.suppressedMovement,
      );
      const rotationSeconds = delta / presentation.millisecondsPerSecond;
      if (rotationInput.clockwise !== rotationInput.counterClockwise)
        this.rotationTurningSeconds += rotationSeconds;
      this.rotation = stepCameraRotation(
        this.rotation,
        rotationInput,
        rotationSeconds,
      );
    }
    // Intentional (D-31-4): the weapon is always on, so aim is passed every step regardless of `gameplayFocused`.
    const aimRadians = this.aimRadians();
    const result = this.session.advance(
      delta / presentation.millisecondsPerSecond,
      {
        ...cameraRelativeInput(
        {
          north:
            gameplayFocused &&
            this.keys.north.isDown &&
            !this.suppressedMovement.has("KeyW"),
          south:
            gameplayFocused &&
            this.keys.south.isDown &&
            !this.suppressedMovement.has("KeyS"),
          east:
            gameplayFocused &&
            this.keys.east.isDown &&
            !this.suppressedMovement.has("KeyD"),
          west:
            gameplayFocused &&
            this.keys.west.isDown &&
            !this.suppressedMovement.has("KeyA"),
        },
        this.rotation.angleRadians,
        hasCondition(this.state.player, "confused"),
        ),
        aimRadians,
      },
      (hit) => {
        currentHits.push(hit);
        this.addPlayerHitNumber(hit);
        this.hitAudio.play();
      },
      (event) => newDetonations.push(event),
      (events) => newEvents.push(...events),
    );
    if (result) this.finalHitAmounts = currentHits.map((hit) => hit.damageHp);
    const activeSeconds = this.state.elapsedSeconds - previousSeconds;
    this.damageNumbers.age(activeSeconds);
    this.addEnemyDamageNumbers(newEvents);
    this.arenaRenderer.advanceExplosions(activeSeconds);
    if (this.session.phase === "playing")
      for (const event of newDetonations) this.arenaRenderer.addBombExplosion(event);
    else this.arenaRenderer.clearExplosions();
    this.drawEntities();
    this.centerCamera();
    this.fx.frame(this.session, this.zoom, this.cameraRotation, delta, activeSeconds, currentHits, newDetonations, newEvents, this.shownAim());
    this.hudRemainingMilliseconds -= delta;
    if (
      this.hudRemainingMilliseconds <= 0 ||
      previousPhase !== this.session.phase
    ) {
      this.hudRemainingMilliseconds = presentation.hudIntervalMilliseconds;
      this.publishView();
    }
    if (result) this.onResult?.(result, this.session.recording);
  }

  private publishView(): void {
    if (this.disposed) return;
    this.publish({
      healthHp: this.state.player.healthHp,
      elapsedSeconds: this.state.elapsedSeconds,
      ...surviveView(this.state),
      hitsTaken: this.state.hitsTaken,
      status:
        this.session.phase === "playing"
          ? "running"
          : this.session.phase === "home"
            ? "countdown"
            : this.session.phase,
      countdownRemainingSeconds: this.session.countdownRemainingSeconds,
      zoom: this.zoom,
      result: this.session.result,
      finalHitAmounts: this.finalHitAmounts,
      debug: this.state.rulesVersion === DEBUG_RULES_VERSION,
      ...phaseViewOf(this.state),
      conditions: visibleConditions(this.state.player),
      playback: this.session.playback?.view() ?? null,
    });
  }

  /** Phaser rotates the world, so a clockwise camera turn is a negative rotation. */
  private get cameraRotation(): number {
    return 0 - this.rotation.angleRadians;
  }

  /** The pointer's world aim angle, or null before the first pointer movement (D-31-11). */
  private aimRadians(): number | null {
    if (!this.pointerScreen || !this.cameras?.main) return null;
    const camera = this.cameras.main;
    return pointerAimRadians(
      {
        x: this.pointerScreen.x - camera.centerX,
        y: this.pointerScreen.y - camera.centerY,
      },
      this.rotation.angleRadians,
    );
  }

  private centerCamera(): void {
    if (!this.cameras?.main) return;
    this.cameras.main
      .setZoom(this.zoom)
      .setRotation(this.cameraRotation)
      .centerOn(
        this.state.player.positionTiles.x * pixelsPerTile,
        this.state.player.positionTiles.y * pixelsPerTile,
      );
  }

  private addPlayerHitNumber(hit: AcceptedHit): void {
    const vertices = this.state.config.player.verticesTiles;
    this.damageNumbers.add({
      capGroupId: PLAYER_CAP_GROUP,
      positionTiles: hit.positionTiles,
      bottomTiles: hitboxBottomTiles(vertices),
      range: hitboxXRangeTiles(vertices),
      payload: {
        shardId: hit.shardId,
        damageHp: hit.damageHp,
        text: createNumberText(this, hit.damageHp, presentation.hitNumbers.color),
      },
    });
  }

  /** One summed number per enemy per window, created at the last event position (D-36-4, D-38-9). */
  private addEnemyDamageNumbers(events: readonly SimulationEvent[]): void {
    const vertices = (archetypeId: string) =>
      archetypeOf(this.state.config, archetypeId).verticesTiles;
    addEnemyDamageNumbers(
      this.enemyDamageWindows,
      this.damageNumbers,
      events,
      this.state.elapsedSeconds,
      (archetypeId) => hitboxXRangeTiles(vertices(archetypeId)),
      (archetypeId) => hitboxBottomTiles(vertices(archetypeId)),
      (damageHp) => ({
        shardId: null,
        damageHp,
        text: createNumberText(this, damageHp, presentation.hitNumbers.enemyColor),
      }),
    );
  }

  private clearHitNumbers(): void {
    this.damageNumbers.clear();
    this.enemyDamageWindows.clear();
  }

  private drawEntities(): void {
    const { player } = this.state;
    this.arenaRenderer.drawWorld(this.zoom, this.cameraRotation);
    const bar = presentation.healthBar;
    const barInput = {
      pixelsPerTile,
      zoom: this.zoom,
      style: bar,
    };
    const anchor = tilesToPixels(player.positionTiles);
    const bottom = hitboxBottomTiles(this.state.config.player.verticesTiles);
    // The player's bar is hidden only while the debug immortal setting is on (D-31-16).
    this.drawHealthBar(
      this.healthBar,
      anchor,
      healthBarLayout({
        ...barInput,
        healthHp: player.healthHp,
        maxHealthHp: PALADIN_STATS.healthHp,
        hidden: this.state.debugSettings.godMode,
        bottomTiles: bottom,
      }),
    );
    // Chips are drawn relative to the player and counter-rotated too (D-24-6).
    const upright = uprightPlacement(anchor, { x: 0, y: 0 }, this.cameraRotation);
    this.conditionChips.setPosition(anchor.x, anchor.y).setRotation(upright.rotation);
    const { enemies } = this.state;
    while (this.enemyHealthBars.length < enemies.length)
      this.enemyHealthBars.push(this.add.graphics().setDepth(3));
    this.enemyHealthBars.forEach((graphics, index) => {
      const enemy = enemies[index];
      if (!enemy) {
        graphics.clear();
        return;
      }
      this.drawHealthBar(
        graphics,
        tilesToPixels(enemy.positionTiles),
        enemyHealthBarLayout(enemy, this.state.elapsedSeconds, {
          ...barInput,
          bottomTiles: hitboxBottomTiles(
            archetypeOf(this.state.config, enemy.archetypeId).verticesTiles,
          ),
        }),
      );
    });
    this.drawWeaponZone();
    const border = bar.borderCssPixels / this.zoom;
    const left = -(bar.widthCssPixels / this.zoom) / 2;
    const height = bar.heightCssPixels / this.zoom;
    const top = bottom * pixelsPerTile + bar.gapCssPixels / this.zoom;
    this.drawConditionChips(player, anchor, left, top + height, border);
    const policy = presentation.hitNumbers;
    for (const number of this.damageNumbers.entries) {
      const placed = uprightPlacement(
        tilesToPixels(number.positionTiles),
        {
          x: number.offsetXTiles * pixelsPerTile,
          y:
            -number.bottomTiles * pixelsPerTile +
            damageNumberOffsetYPixels(policy, number.ageSeconds) / this.zoom,
        },
        this.cameraRotation,
      );
      number.payload.text
        .setScale(1 / this.zoom)
        .setRotation(placed.rotation)
        .setPosition(placed.x, placed.y);
    }
  }

  /** Shared bar drawing: positioned at `anchor` and counter-rotated so it stays upright (D-24-6, D-31-12). */
  private drawHealthBar(
    graphics: Phaser.GameObjects.Graphics,
    anchor: Vector2,
    layout: HealthBarLayout | null,
  ): HealthBarLayout | null {
    graphics.clear();
    if (!layout) return null;
    const bar = presentation.healthBar;
    const upright = uprightPlacement(anchor, { x: 0, y: 0 }, this.cameraRotation);
    graphics.setPosition(anchor.x, anchor.y).setRotation(upright.rotation);
    const { border, empty, fill } = layout;
    graphics
      .fillStyle(bar.border)
      .fillRect(border.x, border.y, border.width, border.height)
      .fillStyle(bar.empty)
      .fillRect(empty.x, empty.y, empty.width, empty.height)
      .fillStyle(bar.fill)
      .fillRect(fill.x, fill.y, fill.width, fill.height);
    return layout;
  }

  /** Translucent weapon hit zone from the simulation's own geometry (D-31-14). */
  private drawWeaponZone(): void {
    this.weaponZone.clear();
    this.replayView.clear();
    const aim = this.shownAim();
    const replay = this.session.playback !== null;
    const shown = replay
      ? replayAimShown(aim, this.overlaysVisible)
      : weaponZoneShown(aim, this.session.phase, this.overlaysVisible);
    if (!shown || aim === null) return;
    if (replay) {
      this.replayView.drawAim(this.state.player.positionTiles, aim, this.state.config.player.weapon.lengthTiles, this.zoom);
    }
    const zone = presentation.weaponZone;
    this.weaponZone
      .fillStyle(zone.color, zone.alpha)
      .fillPoints(
        weaponZonePixels(
          this.state.player.positionTiles,
          aim,
          this.state.config.player.weapon.lengthTiles,
          WEAPON_HIT_ZONE_WIDTH_TILES,
        ).map((corner) => new Phaser.Math.Vector2(corner.x, corner.y)),
        true,
      );
  }

  /** Draws one labelled chip per active-or-visible condition, below the health bar. */
  private drawConditionChips(
    player: typeof this.state.player,
    anchor: Vector2,
    left: number,
    topOfBar: number,
    border: number,
  ): void {
    for (const text of this.conditionChipTexts) text.destroy();
    this.conditionChipTexts = drawConditionChipsFor(
      this,
      this.conditionChips,
      shownWhenVisible(this.overlaysVisible, visibleConditions(player)),
      anchor,
      left,
      topOfBar,
      border,
      this.zoom,
      this.cameraRotation,
    );
  }

  inspect() {
    return {
      ...structuredClone(this.state),
      ...enemyInspection(this.state),
      paused: this.session.phase === "paused",
      playback: this.session.playback?.view() ?? null,
      replayAimRadians: this.session.playback ? this.shownAim() : null,
      sessionPhase: this.session.phase,
      attemptId: this.session.attemptId,
      countdownRemainingSeconds: this.session.countdownRemainingSeconds,
      result: this.session.result ? { ...this.session.result } : null,
      zoom: this.zoom,
      overlaysVisible: this.overlaysVisible,
      drawn: {
        weaponZoneCommands: this.weaponZone.commandBuffer.length,
        conditionChips: this.conditionChipTexts.length,
        healthBarCommands: this.healthBar.commandBuffer.length,
      },
      cameraRotationRadians: this.rotation.angleRadians,
      cameraRotationTurningSeconds: this.rotationTurningSeconds,
      camera: {
        x: this.cameras.main.midPoint.x / pixelsPerTile,
        y: this.cameras.main.midPoint.y / pixelsPerTile,
      },
      viewport: { width: this.scale.width, height: this.scale.height },
      keydownListeners: this.input.keyboard?.listenerCount("keydown"),
      hitNumbers: hitNumberInspection(this.damageNumbers.entries, this.zoom),
      ...this.arenaRenderer.counters,
      audio: this.hitAudio.inspect(),
    };
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.clearHitNumbers();
    this.arenaRenderer?.destroy();
    this.fx.destroy();
    this.hitAudio.dispose();
    this.session.home();
    this.input?.keyboard?.resetKeys();
    this.input?.keyboard?.off("keydown", this.onKeyDown);
    this.input?.keyboard?.off("keyup", this.onKeyUp);
    this.input?.off(Phaser.Input.Events.POINTER_MOVE, this.onPointerMove);
    if (this.input?.keyboard) this.input.keyboard.enabled = false;
    this.host.removeEventListener("focusout", this.onFocusOut);
    this.host.removeEventListener("pointerdown", this.unlockAudio);
    window.removeEventListener("blur", this.pauseForFocus);
    document.removeEventListener("visibilitychange", this.onVisibility);
    this.scale?.off(Phaser.Scale.Events.RESIZE, this.centerCamera, this);
  }
}

export function inspectEncounter(host: HTMLElement) {
  const scene = encounters.get(host);
  return scene?.sys.isActive() ? { ...scene.inspect(), timeCounter: inspectTimeCounter(scene) } : null;
}

export function createEncounter(
  host: HTMLElement,
  publish: (view: EncounterView) => void,
  options: EncounterOptions = {},
): EncounterHandle {
  let disposed = false;
  let game: Phaser.Game | undefined;
  let scene: EncounterScene | undefined;
  queueMicrotask(() => {
    if (disposed) return;
    scene = new EncounterScene(host, publish, options);
    encounters.set(host, scene);
    game = new Phaser.Game({
      type: Phaser.AUTO,
      parent: host,
      backgroundColor: presentation.background,
      render: {
        antialias: true,
        roundPixels: false,
        preserveDrawingBuffer: true,
      },
      scale: {
        mode: Phaser.Scale.RESIZE,
        width: host.clientWidth,
        height: host.clientHeight,
      },
      input: { keyboard: true, mouse: true, touch: false },
      scene,
      banner: false,
    });
  });
  return {
    resume: () => scene?.resume(),
    pause: () => scene?.pause(),
    retry: () => scene?.retry(),
    applyDrill: (drill) => scene?.applyDrill(drill),
    setMuted: (muted) => scene?.setMuted(muted),
    setMusicEnabled: (enabled) => scene?.setMusicEnabled(enabled),
    setControlsOpen: (open) => scene?.setControlsOpen(open),
    setDebugSettings: (settings) => {
      options.initialDebugSettings = settings;
      scene?.setDebugSettings(settings);
    },
    advanceSubPhase: () => scene?.advanceSubPhase(),
    seekReplay: (step, relative) => scene?.seekReplay(step, relative),
    setReplaySpeed: (speed) => scene?.setReplaySpeed(speed),
    destroy: () => {
      if (disposed) return;
      disposed = true;
      encounters.delete(host);
      scene?.dispose();
      game?.destroy(true);
      game?.canvas?.remove();
    },
  };
}
