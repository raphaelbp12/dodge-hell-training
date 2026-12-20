import { expect, test, vi } from "vitest";
import { PALADIN_STATS } from "../../../config/stats";
import type { FxFrame } from "../types";
import { cuesOf, GrazeRun, isLowHealth } from "./cues";
import { createAudioFx, mixerOf } from "./index";
import { DEFAULT_GAME_OPTIONS, heardSounds, type SoundOptions } from "../../../config/options";

const sounds = (change: Partial<SoundOptions> = {}): SoundOptions => ({ ...DEFAULT_GAME_OPTIONS.sounds, ...change });

const param = () => ({
  value: 0,
  setValueAtTime: vi.fn(),
  linearRampToValueAtTime: vi.fn(),
  exponentialRampToValueAtTime: vi.fn(),
  setTargetAtTime: vi.fn(),
  cancelScheduledValues: vi.fn(),
});

function fakeContext() {
  const sources: { onended: (() => void) | null; stop: ReturnType<typeof vi.fn> }[] = [];
  const node = () => ({ connect: vi.fn(), disconnect: vi.fn() });
  const buildSource = () => {
    const source = { ...node(), start: vi.fn(), stop: vi.fn(), onended: null as (() => void) | null, frequency: param(), type: "sine", buffer: null };
    sources.push(source);
    return source;
  };
  const port = {
    state: "running",
    currentTime: 10,
    sampleRate: 8000,
    destination: {},
    createOscillator: vi.fn(buildSource),
    createBufferSource: vi.fn(buildSource),
    createBuffer: vi.fn(() => ({ getChannelData: () => new Float32Array(8000) })),
    createGain: vi.fn(() => ({ ...node(), gain: param() })),
    createBiquadFilter: vi.fn(() => ({ ...node(), frequency: param(), type: "" })),
    createDynamicsCompressor: vi.fn(() => ({ ...node(), threshold: param(), knee: param(), ratio: param(), attack: param(), release: param() })),
  };
  return { port, sources, context: port as unknown as AudioContext };
}

type FrameInput = {
  derived?: Partial<FxFrame["derived"]>;
  detonations?: unknown[];
  events?: unknown[];
  health?: number;
  phase?: string;
  activeSeconds?: number;
  boss?: { healthHp: number; maxHealthHp: number; phaseIndex: number };
};

function frame(input: FrameInput = {}): FxFrame {
  const boss = { archetypeId: "boss", phaseIndex: 0, healthHp: 100, maxHealthHp: 100, ...input.boss };
  return {
    state: {
      config: { primaryArchetypeId: "boss" },
      enemies: [boss],
      player: { healthHp: input.health ?? PALADIN_STATS.healthHp },
    },
    sessionPhase: input.phase ?? "playing",
    activeSeconds: input.activeSeconds ?? 0.016,
    detonations: input.detonations ?? [],
    events: input.events ?? [],
    derived: {
      countdownTick: null,
      started: false,
      phaseChange: null,
      enemiesSpawned: [],
      enemiesRemoved: [],
      shotsFired: 0,
      grazes: [],
      ended: null,
      ...input.derived,
    },
  } as unknown as FxFrame;
}

const weapon = { kind: "enemy-damaged", source: "weapon" };

test("cuesOf maps frame events to cues", () => {
  expect(cuesOf(frame()).length).toBe(0);
  const kinds = (input: FrameInput) => cuesOf(frame(input)).map((cue) => cue.kind);
  expect(kinds({ derived: { countdownTick: 2 } })).toEqual(["tick"]);
  expect(kinds({ derived: { started: true } })).toEqual(["go"]);
  expect(kinds({ detonations: [{}] })).toEqual(["detonation"]);
  expect(kinds({ derived: { phaseChange: { phaseIndex: 1, telegraphColor: "" } } })).toEqual(["phase"]);
  expect(kinds({ derived: { shotsFired: 3 } })).toEqual(["volley"]);
  expect(kinds({ derived: { grazes: [{ x: 0, y: 0 }] } })).toEqual(["graze"]);
  expect(kinds({ events: [{ kind: "enemy-damaged", source: "other" }] })).toEqual([]);
  const result = (outcome: "death" | "cleared") => ({ attemptId: 1, rulesVersion: "", elapsedSeconds: 1, hitsTaken: 0, outcome });
  expect(kinds({ derived: { ended: result("death") } })).toEqual(["defeat"]);
  expect(kinds({ derived: { ended: result("cleared") } })).toEqual(["victory"]);
  expect(cuesOf(frame({ events: [weapon], boss: { healthHp: 25, maxHealthHp: 100, phaseIndex: 0 } }))).toEqual([
    { kind: "weapon", bossHealthFraction: 0.25 },
  ]);
});

test("low health starts below a quarter of the Paladin's health and not at zero", () => {
  expect(isLowHealth(PALADIN_STATS.healthHp * 0.24)).toBe(true);
  expect(isLowHealth(PALADIN_STATS.healthHp * 0.25)).toBe(false);
  expect(isLowHealth(0)).toBe(false);
});

test("nothing is scheduled while the context is missing or suspended, and no context is created", () => {
  const fake = fakeContext();
  fake.port.state = "suspended";
  const fx = createAudioFx(() => fake.context);
  fx.frame(frame({ derived: { started: true } }));
  expect(fake.port.createGain).not.toHaveBeenCalled();
  const none = createAudioFx(() => null);
  none.frame(frame());
  expect(none.inspect().sfxPlayed).toBe(0);
});

test("sound effects play, with detonation clusters rate limited and voices capped", () => {
  const fake = fakeContext();
  const fx = createAudioFx(() => fake.context);
  fx.setSounds(sounds({ music: false }));
  fx.frame(frame({ derived: { started: true } }));
  for (let index = 0; index < 5; index++) fx.frame(frame({ detonations: [{}] }));
  expect(fx.inspect().cues).toMatchObject({ go: 1, detonation: 1 });
  fake.port.currentTime = 11;
  for (let index = 0; index < 40; index++) {
    fake.port.currentTime += 0.1;
    fx.frame(frame({ detonations: [{}], derived: { phaseChange: { phaseIndex: 1, telegraphColor: "" } } }));
  }
  expect(fx.inspect().activeSfxVoices).toBeLessThanOrEqual(14);
  expect(fx.inspect().musicNotesPlayed).toBe(0);
});

test("weapon ticks and volley ticks are limited to a few per second", () => {
  const fake = fakeContext();
  const fx = createAudioFx(() => fake.context);
  fx.setSounds(sounds({ music: false }));
  for (let tick = 0; tick < 60; tick++) {
    fake.port.currentTime = 10 + tick / 60;
    fx.frame(frame({ events: [weapon], derived: { shotsFired: 1 } }));
  }
  const cues = fx.inspect().cues;
  expect(cues.weapon).toBeLessThanOrEqual(4);
  expect(cues.volley).toBeLessThanOrEqual(3);
  expect(cues.weapon).toBeGreaterThanOrEqual(3);
});

test("the heartbeat beats about once a second while health is low and the attempt plays", () => {
  const fake = fakeContext();
  const fx = createAudioFx(() => fake.context);
  fx.setSounds(sounds({ music: false }));
  const low =PALADIN_STATS.healthHp * 0.1;
  for (let tick = 0; tick < 300; tick++) {
    fake.port.currentTime = 10 + tick * 0.016;
    fx.frame(frame({ health: low }));
  }
  expect(fx.inspect().heartbeats).toBe(5);
  fx.frame(frame({ health: low, derived: { ended: { attemptId: 1, rulesVersion: "", elapsedSeconds: 1, hitsTaken: 1, outcome: "death" } } }));
  fake.port.currentTime += 5;
  fx.frame(frame({ health: low }));
  expect(fx.inspect().heartbeats).toBe(5);
});

test("music: drone and bass in the countdown, more layers when played, stops on end, pauses and mutes", () => {
  const fake = fakeContext();
  const fx = createAudioFx(() => fake.context);
  const run = (seconds: number, input: FrameInput) => {
    for (let tick = 0; tick < seconds / 0.016; tick++) {
      fake.port.currentTime += 0.016;
      fx.frame(frame(input));
    }
  };
  run(2, { phase: "countdown", activeSeconds: 0 });
  const countdownNotes = fx.inspect().musicNotesPlayed;
  expect(countdownNotes).toBeGreaterThan(0);
  expect(fx.inspect().musicLevel).toBe("countdown");
  run(6, { derived: { started: true } });
  expect(fx.inspect().musicLevel).toBe("playing");
  expect(fx.inspect().musicNotesPlayed - countdownNotes).toBeGreaterThan(countdownNotes * 2);
  expect(fx.inspect().activeMusicVoices).toBeLessThanOrEqual(32);

  fx.setPaused(true);
  const bus = fake.port.createGain.mock.results[2]!.value.gain;
  expect(bus.setTargetAtTime).toHaveBeenLastCalledWith(0, expect.any(Number), 0.025);
  fx.setPaused(false);
  expect(bus.setTargetAtTime).toHaveBeenLastCalledWith(0.4, expect.any(Number), 0.35);

  fx.setSounds(sounds({ muted: true }));
  expect(fx.inspect().activeMusicVoices + fx.inspect().activeSfxVoices).toBe(0);
  const notes = fx.inspect().musicNotesPlayed;
  run(1, {});
  expect(fx.inspect().musicNotesPlayed).toBe(notes);
  fx.setSounds(sounds());
  expect(fx.inspect().sfxPlayed).toBeGreaterThanOrEqual(0);

  fx.frame(frame({ derived: { ended: { attemptId: 1, rulesVersion: "", elapsedSeconds: 1, hitsTaken: 0, outcome: "cleared" } } }));
  const after = fx.inspect().musicNotesPlayed;
  run(1, {});
  expect(fx.inspect().musicNotesPlayed).toBe(after);
  expect(fx.inspect().cues.victory).toBe(1);

  fx.reset();
  expect(fx.inspect().musicNotesPlayed).toBe(0);
});

test("ended nodes are disconnected and destroy releases everything", () => {
  const fake = fakeContext();
  const fx = createAudioFx(() => fake.context);
  fx.frame(frame({ derived: { started: true } }));
  const source = fake.sources[0]!;
  source.onended!();
  expect(fake.port.createGain.mock.results[4]!.value.disconnect).toHaveBeenCalled();
  fx.destroy();
  expect(fx.inspect().activeSfxVoices).toBe(0);
  const created = fake.port.createOscillator.mock.calls.length;
  fx.frame(frame({ derived: { started: true } }));
  expect(fake.port.createOscillator.mock.calls.length).toBe(created);
});

test("one mixer per context: volume sets the output, mute sets 0 and unmute restores it", () => {
  const fake = fakeContext();
  const fx = createAudioFx(() => fake.context);
  fx.setSounds(sounds({ volumePercent: 50 }));
  fx.frame(frame({ derived: { started: true } }));
  const { output } = mixerOf(fake.context);
  expect(mixerOf(fake.context).output).toBe(output);
  expect(output.connect).toHaveBeenCalledWith(fake.context.destination);
  expect(fake.port.createDynamicsCompressor).toHaveBeenCalledTimes(1);
  expect(output.gain.value).toBe(0.5);
  fx.setSounds(sounds({ volumePercent: 50, muted: true }));
  expect(output.gain.value).toBe(0);
  fx.setSounds(sounds({ volumePercent: 50 }));
  expect(output.gain.value).toBe(0.5);
});

test("each switch silences its own sound only; all effects off leaves the music", () => {
  const play = (change: Partial<SoundOptions>) => {
    const fake = fakeContext();
    const fx = createAudioFx(() => fake.context);
    fx.setSounds(heardSounds({ ...DEFAULT_GAME_OPTIONS, sounds: sounds(change) }));
    fx.frame(
      frame({
        health: PALADIN_STATS.healthHp * 0.1,
        events: [weapon],
        derived: { started: true, shotsFired: 1, grazes: [{ x: 0, y: 0 }] },
      }),
    );
    const { cues, heartbeats, musicNotesPlayed } = fx.inspect();
    return { heard: [...Object.keys(cues), ...(heartbeats ? ["heartbeat"] : [])].sort(), musicNotesPlayed };
  };
  const all = ["go", "graze", "heartbeat", "volley", "weapon"];
  expect(play({}).heard).toEqual(all);
  const switches = { almostHit: "graze", hitOnEnemy: "weapon", enemyShots: "volley", lowHealthHeartbeat: "heartbeat" };
  for (const [key, cue] of Object.entries(switches))
    expect(play({ [key]: false }).heard).toEqual(all.filter((name) => name !== cue));
  expect(play({ hitOnPlayer: false }).heard).toEqual(all);
  const off = play({ allEffects: false });
  expect(off.heard).toEqual([]);
  expect(off.musicNotesPlayed).toBeGreaterThan(0);
});

test("graze ticks rise a step in quick succession and start over after a quiet second", () => {
  const run = new GrazeRun();
  expect([0, 0.2, 0.4].map((t) => run.next(t))).toEqual([0, 1, 2]);
  expect(run.next(1.5)).toBe(0);
});
