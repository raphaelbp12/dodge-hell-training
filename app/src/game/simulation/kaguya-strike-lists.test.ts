import { expect, test } from "vitest";
import { encounterConfigOf } from "../config/encounter/authored";

// A strike's marker and its flash are two attacks on the same list: equal length, the same places, the flash a stage later.
const CONFIG = encounterConfigOf("drummer-kaguya");
test.each([
  ["centre-1 (phase 1)", "kaguya-centre-1", "strikes-r", "strikes-r-flash", 1.0, 1458],
  ["centre-5 (phase 5)", "kaguya-centre-5", "strikes-s", "strikes-s-flash", 0.8, 760],
] as const)("%s: the strike list and its flash list agree", (_name, archetype, strike, flash, delay, count) => {
  const attacks = CONFIG.archetypes[archetype]!.phases[0]!.attacks;
  const a = attacks.find((one) => one.id === strike)!;
  const b = attacks.find((one) => one.id === flash)!;
  const times = (x: typeof a) => x.marks!.bursts[0]!;
  const places = (x: typeof a) => x.volleyOrigins!.positionsTiles!;
  expect(times(a)).toHaveLength(count);
  expect(times(b)).toHaveLength(count);
  expect(places(b)).toEqual(places(a));
  times(a).forEach((time, i) => expect(times(b)[i]).toBeCloseTo(time + delay, 6));
});
