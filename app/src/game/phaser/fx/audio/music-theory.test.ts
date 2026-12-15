import { expect, test } from "vitest";
import { barNotes, degreeMidi, intensityOf, midiToHz, planOf, seedOf, stepSecondsOf } from "./music-theory";

const ENCOUNTER_BOSSES = ["killer-bee-queen", "crystal-worm", "loom", "miasma", "patience", "celestial", "orrery", "leucoryx-cylinder"];

test("the plan is a pure function of the archetype id and differs for the eight fights", () => {
  expect(planOf("loom")).toEqual(planOf("loom"));
  expect(seedOf("loom")).toBe(seedOf("loom"));
  const signatures = new Set(ENCOUNTER_BOSSES.map((id) => JSON.stringify(planOf(id))));
  expect(signatures.size).toBe(ENCOUNTER_BOSSES.length);
  for (const id of ENCOUNTER_BOSSES) {
    const plan = planOf(id);
    expect(plan.bpm).toBeGreaterThanOrEqual(96);
    expect(plan.bpm).toBeLessThanOrEqual(120);
    expect([4, 8]).toContain(plan.progression.length);
    expect(stepSecondsOf(plan)).toBeCloseTo(15 / plan.bpm);
  }
});

test("degrees climb octaves and stay in the scale", () => {
  const plan = planOf("loom");
  expect(degreeMidi(plan, 0)).toBe(plan.rootMidi);
  expect(degreeMidi(plan, 7)).toBe(plan.rootMidi + 12);
  expect(degreeMidi(plan, 9)).toBe(plan.rootMidi + 12 + plan.scale[2]!);
  expect(midiToHz(69)).toBe(440);
});

test("every bar of every fight has only in-scale notes, a bass on the downbeat and the chord's bass", () => {
  for (const id of ENCOUNTER_BOSSES) {
    const plan = planOf(id);
    const inKey = (midi: number) => plan.scale.includes((((midi - plan.rootMidi) % 12) + 12) % 12);
    for (let bar = 0; bar < plan.progression.length * 2; bar++) {
      const notes = barNotes(plan, bar);
      const bass = notes.filter((note) => note.voice === "bass");
      expect(bass[0]!.step).toBe(0);
      expect(bass[0]!.midi).toBe(degreeMidi(plan, plan.progression[bar % plan.progression.length]!));
      for (const note of notes) {
        expect(note.step).toBeGreaterThanOrEqual(0);
        expect(note.step + note.lengthSteps).toBeLessThanOrEqual(16 + 4);
        expect(note.minIntensity).toBeGreaterThanOrEqual(0);
        expect(note.minIntensity).toBeLessThanOrEqual(1);
        if (["drone", "bass", "arp", "lead"].includes(note.voice)) expect(inKey(note.midi)).toBe(true);
      }
    }
  }
});

test("the bass line follows the chord progression and anticipates the next chord", () => {
  const plan = planOf("loom");
  const bar = 0;
  const last = barNotes(plan, bar).filter((note) => note.voice === "bass").at(-1)!;
  expect(last.midi).toBe(degreeMidi(plan, plan.progression[1 % plan.progression.length]!));
  expect(barNotes(plan, 0)).toEqual(barNotes(plan, plan.progression.length));
});

test("layers are gated by intensity: bass and drone always, lead only when pushed", () => {
  const plan = planOf("loom");
  const voicesAt = (intensity: number) =>
    new Set(barNotes(plan, 1).filter((note) => note.minIntensity <= intensity).map((note) => note.voice));
  expect([...voicesAt(0)].sort()).toEqual(["bass", "drone"]);
  expect(voicesAt(0.5).has("arp")).toBe(true);
  expect(voicesAt(0.5).has("lead")).toBe(false);
  expect(voicesAt(1).has("lead")).toBe(true);
});

test("intensity rises with the phase and with a nearly dead boss, and stays within 0..1", () => {
  expect(intensityOf(0, 1)).toBeCloseTo(0.3);
  expect(intensityOf(2, 1)).toBeGreaterThan(intensityOf(1, 1));
  expect(intensityOf(1, 0.1)).toBeGreaterThan(intensityOf(1, 0.9));
  expect(intensityOf(1, null)).toBe(intensityOf(1, 1));
  expect(intensityOf(99, 0)).toBe(1);
  expect(intensityOf(-3, 1)).toBeCloseTo(0.3);
});
