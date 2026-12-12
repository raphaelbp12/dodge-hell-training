/**
 * Every level, frequency and timing of the synthesised audio in one place.
 * Gains are linear; "bus" values multiply everything routed through that bus.
 * The existing hit blip (`HIT_AUDIO_POLICY`, peak 0.018) bypasses all of this.
 */
export const AUDIO_POLICY = {
  /** Final level before the safety limiter; keeps the whole mix modest. */
  masterGain: 0.2,
  /** Effects sit clearly above the music. */
  sfxBusGain: 1,
  musicBusGain: 0.4,
  /** Music level during the start countdown (drone and bass only). */
  countdownMusicLevel: 0.5,
  limiter: {
    thresholdDb: -10,
    kneeDb: 12,
    ratio: 12,
    attackSeconds: 0.003,
    releaseSeconds: 0.25,
  },
  /** Time constants (seconds) of the exponential bus fades; 4x is the settling time. */
  fade: {
    pauseOutSeconds: 0.025,
    inSeconds: 0.06,
    swellSeconds: 0.35,
  },
  maxSfxVoices: 14,
  maxMusicVoices: 32,
  noiseBufferSeconds: 1,
  /** The scheduler fills the audio clock this far ahead of "now". */
  lookaheadSeconds: 0.25,
  /** Silence before the first music step, and after a resume. */
  startDelaySeconds: 0.05,
  stepsPerBar: 16,
  rate: {
    detonationGapSeconds: 0.07,
    weaponGapSeconds: 0.25,
    volleyGapSeconds: 0.45,
    spawnGapSeconds: 0.09,
    deathGapSeconds: 0.07,
    grazeGapSeconds: 0.06,
  },
  graze: {
    /** Quiet spell after which the rising run starts again. */
    runResetSeconds: 1,
    maxSteps: 7,
    /** Semitones each tick in a run rises by. */
    semitonesPerStep: 1,
  },
  heartbeat: {
    healthFraction: 0.25,
    periodSeconds: 1,
    secondThumpSeconds: 0.2,
    peak: 0.5,
    startHz: 75,
    endHz: 42,
    durationSeconds: 0.16,
  },
  sfx: {
    tickPeak: 0.22,
    tickHz: 880,
    tickSeconds: 0.07,
    goPeak: 0.3,
    goHz: 1318,
    goSeconds: 0.3,
    detonationPeak: 0.9,
    detonationStartHz: 150,
    detonationEndHz: 36,
    detonationSeconds: 0.38,
    detonationNoisePeak: 0.45,
    detonationNoiseLowpassHz: 900,
    phasePeak: 0.28,
    phaseHz: [330, 392, 494, 659],
    phaseNoteGapSeconds: 0.075,
    spawnPeak: 0.12,
    spawnStartHz: 520,
    spawnEndHz: 780,
    spawnSeconds: 0.09,
    deathPeak: 0.2,
    deathNoiseBandpassHz: 1200,
    deathSeconds: 0.12,
    weaponPeak: 0.05,
    weaponBaseHz: 600,
    weaponRiseHz: 300,
    weaponSeconds: 0.03,
    /** Softer than the hit blip (peak 0.018 straight to the output, before this mix is scaled by master 0.2). */
    grazePeak: 0.06,
    grazeHz: 1760,
    grazeSeconds: 0.035,
    volleyPeak: 0.025,
    volleyHz: 1200,
    volleySeconds: 0.025,
    defeatPeak: 0.35,
    defeatHz: [261.63, 220, 174.61, 130.81],
    defeatNoteGapSeconds: 0.22,
    defeatNoteSeconds: 0.9,
    defeatLowpassHz: 700,
    victoryPeak: 0.3,
    victoryHz: [523.25, 659.25, 783.99, 1046.5],
    victoryNoteGapSeconds: 0.11,
    victoryNoteSeconds: 0.6,
  },
  /** Peak gain of each music voice before the music bus. */
  music: {
    dronePeak: 0.3,
    droneLowpassHz: 520,
    bassPeak: 0.55,
    bassLowpassHz: 420,
    arpPeak: 0.16,
    arpLowpassHz: 1900,
    leadPeak: 0.2,
    leadLowpassHz: 2300,
    kickPeak: 0.8,
    snarePeak: 0.3,
    hatPeak: 0.12,
  },
} as const;
