import { AUDIO_POLICY } from "./policy";

/** Pure composition: seed + bar index in, notes out. No Web Audio here. */

export type MusicVoice = "drone" | "bass" | "arp" | "lead" | "kick" | "snare" | "hat";

export type MusicNote = Readonly<{
  /** Sixteenth-note step inside the bar, 0..15. */
  step: number;
  lengthSteps: number;
  /** MIDI note; ignored by the percussion voices. */
  midi: number;
  voice: MusicVoice;
  velocity: number;
  /** The note sounds once the fight's intensity reaches this (0..1). */
  minIntensity: number;
}>;

export type MusicPlan = Readonly<{
  rootMidi: number;
  bpm: number;
  scale: readonly number[];
  /** Chord root as a scale degree, one per bar; the loop is its length. */
  progression: readonly number[];
  bassTemplate: number;
  bassContour: number;
  fourOnFloor: boolean;
  arpShape: number;
  leadPhrase: number;
}>;

const SCALES = [
  [0, 2, 3, 5, 7, 8, 10], // natural minor
  [0, 1, 3, 5, 7, 8, 10], // phrygian: the hive's menace
  [0, 2, 3, 5, 7, 9, 10], // dorian minor
  [0, 2, 3, 5, 7, 8, 11], // harmonic minor
] as const;

const PROGRESSIONS = [
  [0, 5, 2, 6], // i VI III VII
  [0, 3, 6, 4], // i iv VII v
  [0, 0, 5, 6, 0, 0, 3, 4], // eight bars
  [0, 6, 5, 6], // i VII VI VII
] as const;

const BASS_TEMPLATES = [
  [0, 3, 6, 8, 10, 14],
  [0, 2, 4, 6, 8, 10, 12, 14],
  [0, 4, 7, 8, 12, 15],
  [0, 3, 4, 8, 11, 12],
] as const;

/** Chord-relative scale degrees for each bass hit: root, root, octave, fifth... */
const BASS_CONTOURS = [
  [0, 0, 7, 0, 4, 0, 7, 4],
  [0, 7, 0, 4, 0, 7, 0, 5],
] as const;

const ARP_RHYTHM = [0, 3, 6, 8, 11, 14] as const;
const ARP_SHAPES = [
  [0, 1, 2, 1, 3, 2],
  [0, 2, 1, 3, 2, 1],
  [2, 1, 0, 1, 2, 3],
] as const;

/** Chord tones above the chord root, as scale-degree offsets. */
const CHORD_TONES = [0, 2, 4, 7] as const;

/** Per bar of a four-bar phrase: [step, chord-relative degree, length in steps]. */
const LEAD_PHRASES = [
  [
    [[0, 4, 6], [8, 2, 6]],
    [[0, 2, 4], [6, 1, 2], [8, 0, 8]],
    [[0, 4, 6], [8, 6, 6]],
    [[0, 5, 4], [4, 4, 4], [8, 2, 8]],
  ],
  [
    [[2, 7, 6], [8, 4, 6]],
    [[0, 4, 4], [4, 2, 4], [8, 1, 8]],
    [[0, 2, 6], [8, 4, 6]],
    [[0, 7, 4], [4, 6, 4], [8, 4, 8]],
  ],
] as const;

const KICK_SYNCOPATED = [0, 6, 10] as const;
const KICK_FOUR = [0, 4, 8, 12] as const;

/** FNV-1a: a stable 32-bit hash of the archetype id. */
export function seedOf(archetypeId: string): number {
  let hash = 0x811c9dc5;
  for (let index = 0; index < archetypeId.length; index++) {
    hash ^= archetypeId.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

export function planOf(archetypeId: string): MusicPlan {
  const seed = seedOf(archetypeId);
  const pick = (shift: number, count: number) => (seed >>> shift) % count;
  return {
    rootMidi: 33 + pick(0, 8),
    bpm: 96 + 6 * pick(3, 5),
    scale: SCALES[pick(6, SCALES.length)]!,
    progression: PROGRESSIONS[pick(9, PROGRESSIONS.length)]!,
    bassTemplate: pick(12, BASS_TEMPLATES.length),
    bassContour: pick(14, BASS_CONTOURS.length),
    fourOnFloor: pick(15, 2) === 1,
    arpShape: pick(16, ARP_SHAPES.length),
    leadPhrase: pick(18, LEAD_PHRASES.length),
  };
}

export function stepSecondsOf(plan: MusicPlan): number {
  return 60 / plan.bpm / 4;
}

export function midiToHz(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12);
}

/** MIDI note of a scale degree counted from the key's root; degrees above 6 climb octaves. */
export function degreeMidi(plan: MusicPlan, degree: number): number {
  const octave = Math.floor(degree / 7);
  return plan.rootMidi + plan.scale[degree - octave * 7]! + 12 * octave;
}

function chordRootDegree(plan: MusicPlan, bar: number): number {
  return plan.progression[bar % plan.progression.length]!;
}

/** Every note of one bar; the player keeps those the current intensity allows. */
export function barNotes(plan: MusicPlan, bar: number): MusicNote[] {
  const notes: MusicNote[] = [];
  const steps = AUDIO_POLICY.stepsPerBar;
  const degree = chordRootDegree(plan, bar);
  const nextDegree = chordRootDegree(plan, bar + 1);
  const add = (note: MusicNote) => notes.push(note);

  // Drone: the chord's root and fifth held for the whole bar.
  for (const offset of [0, 4]) {
    add({
      step: 0,
      lengthSteps: steps,
      midi: degreeMidi(plan, degree + offset) + 12,
      voice: "drone",
      velocity: offset === 0 ? 1 : 0.6,
      minIntensity: 0,
    });
  }

  // Bass: a rhythm template walking the chord, the last hit anticipating the next chord.
  const hits = BASS_TEMPLATES[plan.bassTemplate]!;
  const contour = BASS_CONTOURS[plan.bassContour]!;
  hits.forEach((step, index) => {
    const last = index === hits.length - 1;
    const midi = last
      ? degreeMidi(plan, nextDegree)
      : degreeMidi(plan, degree + contour[index % contour.length]!);
    add({
      step,
      lengthSteps: Math.max(1, (hits[index + 1] ?? steps) - step),
      midi,
      voice: "bass",
      velocity: step === 0 ? 1 : 0.8,
      minIntensity: 0,
    });
  });

  // Percussion.
  for (const step of plan.fourOnFloor ? KICK_FOUR : KICK_SYNCOPATED) {
    add({ step, lengthSteps: 1, midi: 0, voice: "kick", velocity: 1, minIntensity: 0.35 });
  }
  for (const step of [4, 12]) {
    add({ step, lengthSteps: 1, midi: 0, voice: "snare", velocity: 1, minIntensity: 0.6 });
  }
  if (bar % 4 === 3) {
    for (const step of [13, 14, 15]) {
      add({ step, lengthSteps: 1, midi: 0, voice: "snare", velocity: 0.6, minIntensity: 0.6 });
    }
  }
  for (let step = 0; step < steps; step += 2) {
    add({ step, lengthSteps: 1, midi: 0, voice: "hat", velocity: step % 4 === 2 ? 1 : 0.6, minIntensity: 0.2 });
  }
  for (let step = 1; step < steps; step += 2) {
    add({ step, lengthSteps: 1, midi: 0, voice: "hat", velocity: 0.35, minIntensity: 0.85 });
  }

  // Arpeggio: a 3+3+2 rhythm through the chord tones.
  const shape = ARP_SHAPES[plan.arpShape]!;
  ARP_RHYTHM.forEach((step, index) => {
    add({
      step,
      lengthSteps: 2,
      midi: degreeMidi(plan, degree + CHORD_TONES[shape[index]!]!) + 24,
      voice: "arp",
      velocity: index === 0 ? 1 : 0.75,
      minIntensity: 0.5,
    });
  });

  // Lead: a four-bar phrase of long chord-relative notes.
  for (const [step, offset, lengthSteps] of LEAD_PHRASES[plan.leadPhrase]![bar % 4]!) {
    add({
      step,
      lengthSteps,
      midi: degreeMidi(plan, degree + offset) + 24,
      voice: "lead",
      velocity: 1,
      minIntensity: 0.7,
    });
  }
  return notes;
}

/** How hard the music pushes: later phases and a nearly dead boss add layers. */
export function intensityOf(
  phaseIndex: number,
  healthFraction: number | null,
): number {
  const phase = 0.3 + 0.12 * Math.min(Math.max(phaseIndex, 0), 4);
  const low = healthFraction === null ? 0 : Math.max(0, 0.5 - healthFraction) * 0.8;
  return Math.min(1, phase + low);
}
