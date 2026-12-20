import { expect, test } from "vitest";
import { DEFAULT_GAME_OPTIONS, heardSounds, parseGameOptions, shownGraphics } from "./options";
import { PALADIN_STATS } from "./stats";

test("the default speed is the Paladin's own", () => {
  expect(DEFAULT_GAME_OPTIONS.playerSpeedStat).toBe(PALADIN_STATS.speed);
});

test("a value that is not an object gives the defaults", () => {
  for (const value of [null, undefined, 3, "x", []])
    expect(parseGameOptions(value)).toEqual(DEFAULT_GAME_OPTIONS);
});

test("one invalid field falls back alone and unknown fields are dropped", () => {
  const parsed = parseGameOptions({
    openOnStartup: false,
    playerSpeedStat: 60,
    startCountdown: "no",
    cameraRotationSpeed: "fast",
    graphics: { particles: false, screenShake: 0, extra: true },
    sounds: { muted: true, volumePercent: 30, music: null },
    extra: 1,
  });
  expect(parsed).toEqual({
    ...DEFAULT_GAME_OPTIONS,
    openOnStartup: false,
    playerSpeedStat: 60,
    cameraRotationSpeed: "fast",
    graphics: { ...DEFAULT_GAME_OPTIONS.graphics, particles: false },
    sounds: { ...DEFAULT_GAME_OPTIONS.sounds, muted: true, volumePercent: 30 },
  });
});

test("a fractional or out-of-range speed or volume is invalid; the limits are valid", () => {
  const parse = (speed: unknown, volume: unknown) => {
    const options = parseGameOptions({ playerSpeedStat: speed, sounds: { volumePercent: volume } });
    return [options.playerSpeedStat, options.sounds.volumePercent];
  };
  for (const [speed, volume] of [[40.5, 0.5], [-1, -1], [76, 101], ["5", "5"], [NaN, Infinity]])
    expect(parse(speed, volume)).toEqual([PALADIN_STATS.speed, 100]);
  expect(parse(0, 0)).toEqual([0, 0]);
  expect(parse(75, 100)).toEqual([75, 100]);
});

test("all effects off hides every graphic except damage numbers and health bars", () => {
  const graphics = { ...DEFAULT_GAME_OPTIONS.graphics, damageNumbers: false };
  const on = { ...DEFAULT_GAME_OPTIONS, graphics };
  expect(shownGraphics(on)).toEqual(graphics);
  const off = { ...on, graphics: { ...graphics, allEffects: false } };
  const shown = shownGraphics(off);
  const { damageNumbers, healthBars, ...rest } = shown;
  expect([damageNumbers, healthBars]).toEqual([false, true]);
  expect(Object.values(rest).some(Boolean)).toBe(false);
  expect(off.graphics.particles).toBe(true);
});

test("all effects off silences every effect and leaves music, volume and mute", () => {
  const sounds = { ...DEFAULT_GAME_OPTIONS.sounds, volumePercent: 40, hitOnEnemy: false };
  expect(heardSounds({ ...DEFAULT_GAME_OPTIONS, sounds })).toEqual(sounds);
  const off = { ...sounds, allEffects: false };
  expect(heardSounds({ ...DEFAULT_GAME_OPTIONS, sounds: off })).toEqual({
    volumePercent: 40,
    muted: false,
    music: true,
    allEffects: false,
    almostHit: false,
    hitOnEnemy: false,
    hitOnPlayer: false,
    enemyShots: false,
    lowHealthHeartbeat: false,
  });
  expect(off.almostHit).toBe(true);
});
