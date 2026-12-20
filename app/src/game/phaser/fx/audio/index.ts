import { DEFAULT_GAME_OPTIONS, MAX_VOLUME_PERCENT, type SoundOptions } from "../../../config/options";
import type { EncounterFxListener, FxFrame } from "../types";
import { bossHealthFraction, cuesOf, GrazeRun, isLowHealth, primaryEnemy, RateLimiter, type Cue } from "./cues";
import { barNotes, intensityOf, planOf, stepSecondsOf, type MusicNote, type MusicPlan } from "./music-theory";
import { AUDIO_POLICY } from "./policy";
import { StepScheduler } from "./scheduler";
import { Synth } from "./synth";
import { playCue, playHeartbeat, playNote } from "./voices";

export interface AudioFx extends EncounterFxListener {
  /** Takes the sounds as `heardSounds` resolves them, with volume and mute. */
  setSounds(sounds: SoundOptions): void;
  /** Counters for tests and the browser check. */
  inspect(): AudioInspection;
}

export type AudioInspection = Readonly<{
  sfxPlayed: number;
  musicNotesPlayed: number;
  activeSfxVoices: number;
  activeMusicVoices: number;
  heartbeats: number;
  cues: Readonly<Record<string, number>>;
  musicLevel: "off" | "countdown" | "playing";
}>;

type Graph = {
  context: AudioContext;
  master: GainNode;
  sfxBus: GainNode;
  musicBus: GainNode;
  sfx: Synth;
  music: Synth;
};

/** The one way to the speakers: limiter, then the output that carries volume and mute. */
type Mixer = { limiter: DynamicsCompressorNode; output: GainNode };

const mixers = new WeakMap<AudioContext, Mixer>();

export function mixerOf(context: AudioContext): Mixer {
  let mixer = mixers.get(context);
  if (!mixer) {
    const policy = AUDIO_POLICY;
    const limiter = context.createDynamicsCompressor();
    limiter.threshold.value = policy.limiter.thresholdDb;
    limiter.knee.value = policy.limiter.kneeDb;
    limiter.ratio.value = policy.limiter.ratio;
    limiter.attack.value = policy.limiter.attackSeconds;
    limiter.release.value = policy.limiter.releaseSeconds;
    const output = context.createGain();
    limiter.connect(output);
    output.connect(context.destination);
    mixer = { limiter, output };
    mixers.set(context, mixer);
  }
  return mixer;
}

export const outputLevelOf = (sounds: SoundOptions): number =>
  sounds.muted ? 0 : sounds.volumePercent / MAX_VOLUME_PERCENT;

function buildGraph(context: AudioContext): Graph {
  const policy = AUDIO_POLICY;
  const master = context.createGain();
  master.gain.value = policy.masterGain;
  const sfxBus = context.createGain();
  const musicBus = context.createGain();
  sfxBus.connect(master);
  musicBus.connect(master);
  const { limiter } = mixerOf(context);
  master.connect(limiter);
  return {
    context,
    master,
    sfxBus,
    musicBus,
    sfx: new Synth(context, policy.maxSfxVoices, policy.noiseBufferSeconds),
    music: new Synth(context, policy.maxMusicVoices, policy.noiseBufferSeconds),
  };
}

/** Synthesised sound effects and adaptive music for the live encounter, on the scene's shared context. */
export function createAudioFx(getContext: () => AudioContext | null): AudioFx {
  const policy = AUDIO_POLICY;
  let graph: Graph | null = null;
  let sounds = DEFAULT_GAME_OPTIONS.sounds;
  let paused = false;
  let destroyed = false;
  let ended = false;
  let playing = false;
  let plan: MusicPlan | null = null;
  let planArchetype = "";
  let stepSeconds = 0.125;
  let nextHeartbeat = 0;
  let heartbeats = 0;
  let musicNotes = 0;
  let cueCounts: Record<string, number> = {};
  let barCache: { bar: number; notes: MusicNote[] } | null = null;
  const grazeRun = new GrazeRun();
  const scheduler = new StepScheduler(stepSeconds);
  const limiters: Partial<Record<Cue["kind"], RateLimiter>> = {
    detonation: new RateLimiter(policy.rate.detonationGapSeconds),
    weapon: new RateLimiter(policy.rate.weaponGapSeconds),
    volley: new RateLimiter(policy.rate.volleyGapSeconds),
    spawn: new RateLimiter(policy.rate.spawnGapSeconds),
    graze: new RateLimiter(policy.rate.grazeGapSeconds),
    death: new RateLimiter(policy.rate.deathGapSeconds),
  };

  const musicTarget = (): number => {
    if (sounds.muted || !sounds.music || paused || ended) return 0;
    return playing ? 1 : policy.countdownMusicLevel;
  };

  const applyLevels = (): void => {
    if (!graph) return;
    const { muted } = sounds;
    mixerOf(graph.context).output.gain.value = outputLevelOf(sounds);
    const now = graph.context.currentTime;
    const fade = policy.fade;
    const set = (param: AudioParam, target: number, tau: number, instant: boolean) => {
      param.cancelScheduledValues(now);
      if (instant) param.setValueAtTime(target, now);
      else param.setTargetAtTime(target, now, tau);
    };
    const music = musicTarget();
    set(graph.sfxBus.gain, muted ? 0 : policy.sfxBusGain, fade.inSeconds, muted);
    const tau = music === 0 ? fade.pauseOutSeconds : playing ? fade.swellSeconds : fade.inSeconds;
    set(graph.musicBus.gain, music * policy.musicBusGain, tau, muted);
    if (muted) {
      graph.sfx.stopAll();
      graph.music.stopAll();
    }
  };

  const ensureGraph = (): Graph | null => {
    const context = getContext();
    if (!context || context.state !== "running") return null;
    if (!graph || graph.context !== context) {
      graph = buildGraph(context);
      applyLevels();
    }
    return graph;
  };

  /** The cues with a switch of their own; the rest follow "All effects" alone. */
  const switchOf: Partial<Record<Cue["kind"], "almostHit" | "hitOnEnemy" | "enemyShots">> = {
    graze: "almostHit",
    weapon: "hitOnEnemy",
    volley: "enemyShots",
  };

  const playOne = (g: Graph, cue: Cue, now: number): void => {
    const own = switchOf[cue.kind];
    if (!sounds.allEffects || (own && !sounds[own])) return;
    if (limiters[cue.kind] && !limiters[cue.kind]!.allow(now)) return;
    cueCounts[cue.kind] = (cueCounts[cue.kind] ?? 0) + 1;
    playCue(g.sfx, g.sfxBus, cue.kind === "graze" ? { kind: "graze", step: grazeRun.next(now) } : cue, now);
  };

  const scheduleMusic = (g: Graph, frame: FxFrame, now: number): void => {
    const archetype = frame.state.config.primaryArchetypeId;
    if (!plan || planArchetype !== archetype) {
      plan = planOf(archetype);
      planArchetype = archetype;
      stepSeconds = stepSecondsOf(plan);
      scheduler.setStepSeconds(stepSeconds);
      scheduler.restart();
      barCache = null;
    }
    const boss = primaryEnemy(frame.state);
    const intensity = playing ? intensityOf(boss?.phaseIndex ?? 0, bossHealthFraction(frame.state)) : 0;
    for (const { step, time } of scheduler.due(now)) {
      const bar = Math.floor(step / policy.stepsPerBar);
      if (barCache?.bar !== bar) barCache = { bar, notes: barNotes(plan, bar) };
      const inBar = step % policy.stepsPerBar;
      for (const note of barCache.notes) {
        if (note.step !== inBar || note.minIntensity > intensity) continue;
        playNote(g.music, g.musicBus, note, time, stepSeconds);
        musicNotes++;
      }
    }
  };

  return {
    frame(frame) {
      if (destroyed) return;
      const { derived } = frame;
      if (!playing && (derived.started || frame.sessionPhase === "playing" || frame.activeSeconds > 0)) {
        playing = true;
        applyLevels();
      }
      if (derived.ended && !ended) {
        ended = true;
        applyLevels();
      }
      if (sounds.muted) return;
      const g = ensureGraph();
      if (!g) return;
      const now = g.context.currentTime;
      for (const cue of cuesOf(frame)) playOne(g, cue, now);
      if (sounds.lowHealthHeartbeat && !ended && playing && now >= nextHeartbeat && isLowHealth(frame.state.player.healthHp)) {
        playHeartbeat(g.sfx, g.sfxBus, now);
        heartbeats++;
        nextHeartbeat = now + policy.heartbeat.periodSeconds;
      }
      if (sounds.music && !ended && !paused) scheduleMusic(g, frame, now);
    },
    reset() {
      ended = false;
      playing = false;
      plan = null;
      barCache = null;
      nextHeartbeat = 0;
      heartbeats = 0;
      musicNotes = 0;
      cueCounts = {};
      for (const limiter of Object.values(limiters)) limiter.reset();
      grazeRun.reset();
      scheduler.restart();
      graph?.sfx.stopAll();
      graph?.music.stopAll();
      applyLevels();
    },
    setPaused(next) {
      paused = next;
      applyLevels();
    },
    setSounds(next) {
      sounds = next;
      if (!next.music) graph?.music.stopAll();
      applyLevels();
    },
    destroy() {
      destroyed = true;
      if (!graph) return;
      graph.sfx.stopAll();
      graph.music.stopAll();
      for (const node of [graph.sfxBus, graph.musicBus, graph.master]) node.disconnect();
      graph = null;
    },
    inspect() {
      return {
        sfxPlayed: graph?.sfx.played ?? 0,
        musicNotesPlayed: musicNotes,
        activeSfxVoices: graph?.sfx.activeVoices ?? 0,
        activeMusicVoices: graph?.music.activeVoices ?? 0,
        heartbeats,
        cues: cueCounts,
        musicLevel: musicTarget() === 0 ? "off" : playing ? "playing" : "countdown",
      };
    },
  };
}
