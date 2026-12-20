import { expect, test, vi } from "vitest";
import { unsafeFixture } from "../../test/fixture";
import { HitAudio, HIT_AUDIO_POLICY } from "./hit-audio";
import { mixerOf } from "./fx/audio";
import { DEFAULT_GAME_OPTIONS, type SoundOptions } from "../config/options";

const sounds = (change: Partial<SoundOptions> = {}): SoundOptions => ({ ...DEFAULT_GAME_OPTIONS.sounds, ...change });

function context() {
  const oscillators: {
    onended: (() => void) | null;
    stop: ReturnType<typeof vi.fn>;
    disconnect: ReturnType<typeof vi.fn>;
  }[] = [];
  const port = {
    state: "running",
    currentTime: 10,
    destination: {},
    resume: vi.fn(() => Promise.resolve()),
    createOscillator: vi.fn(() => {
      const oscillator = {
        type: "sine",
        frequency: {
          setValueAtTime: vi.fn(),
          linearRampToValueAtTime: vi.fn(),
        },
        connect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(),
        disconnect: vi.fn(),
        onended: null as (() => void) | null,
      };
      oscillators.push(oscillator);
      return oscillator;
    }),
    createGain: vi.fn(() => ({
      gain: { value: 1, setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn() },
      connect: vi.fn(),
      disconnect: vi.fn(),
    })),
    createDynamicsCompressor: vi.fn(() => ({
      threshold: {},
      knee: {},
      ratio: {},
      attack: {},
      release: {},
      connect: vi.fn(),
    })),
  };
  return { port, oscillators, borrowed: port as unknown as AudioContext };
}

test("original quiet cue uses bounded voices and releases ended nodes", () => {
  const fake = context();
  const audio = new HitAudio(() => fake.borrowed);
  for (let hit = 0; hit < 6; hit++) audio.play();
  expect(audio.inspect()).toMatchObject({
    requests: 6,
    played: 4,
    activeVoices: 4,
  });
  expect(HIT_AUDIO_POLICY).toMatchObject({
    peakGain: 0.018,
    durationSeconds: 0.055,
    maxVoices: 4,
  });
  expect(
    fake.port.createGain.mock.results[0]!.value.gain.linearRampToValueAtTime,
  ).toHaveBeenCalledWith(0.018, 10.005);
  fake.oscillators[0]!.onended!();
  expect(audio.inspect().activeVoices).toBe(3);
  expect(fake.oscillators[0]!.disconnect).toHaveBeenCalled();
});

test("mute, suspension and pause drop cues without later catch-up; retry resets and dispose prevents play", async () => {
  const fake = context();
  const audio = new HitAudio(() => fake.borrowed);
  audio.play();
  audio.setSounds(sounds({ muted: true }));
  expect(audio.inspect()).toMatchObject({ muted: true, activeVoices: 0 });
  audio.play();
  expect(audio.inspect().requests).toBe(2);
  audio.setSounds(sounds());
  fake.port.state = "suspended";
  audio.play();
  fake.port.resume.mockRejectedValueOnce(Error("blocked"));
  audio.unlock();
  await Promise.resolve();
  fake.port.state = "running";
  expect(audio.inspect().played).toBe(1);
  audio.play();
  audio.stop();
  expect(audio.inspect().activeVoices).toBe(0);
  audio.reset();
  expect(audio.inspect()).toMatchObject({ requests: 0, played: 0 });
  audio.dispose();
  audio.play();
  expect(audio.inspect().played).toBe(0);
});

test("the hit sound goes to the mixer output, which carries volume, and not to the speakers", () => {
  const fake = context();
  const audio = new HitAudio(() => fake.borrowed);
  audio.setSounds(sounds({ volumePercent: 50 }));
  audio.play();
  const { output } = mixerOf(fake.borrowed);
  expect(output.gain.value).toBe(0.5);
  const voiceGain = fake.port.createGain.mock.results
    .map((result) => result.value)
    .find((gain) => gain.gain.linearRampToValueAtTime.mock.calls.length > 0)!;
  expect(voiceGain.connect).toHaveBeenCalledWith(output);
  expect(voiceGain.connect).not.toHaveBeenCalledWith(fake.port.destination);
});

test("the hit switch stops new hit sounds and lets a playing one finish", () => {
  const fake = context();
  const audio = new HitAudio(() => fake.borrowed);
  audio.play();
  audio.setSounds(sounds({ hitOnPlayer: false }));
  audio.play();
  expect(audio.inspect()).toEqual({ muted: false, requests: 2, played: 1, activeVoices: 1 });
});

test("missing, throwing and closed audio contexts never block practice", () => {
  for (const getter of [
    () => null,
    () => {
      throw Error("unavailable");
    },
    () => unsafeFixture<AudioContext>({ state: "closed" }),
  ]) {
    const audio = new HitAudio(getter);
    expect(() => {
      audio.unlock();
      audio.play();
      audio.stop();
      audio.dispose();
    }).not.toThrow();
    expect(audio.inspect().activeVoices).toBe(0);
  }
});
