import type { Cue } from "./cues";
import { midiToHz, type MusicNote } from "./music-theory";
import { AUDIO_POLICY } from "./policy";
import type { Synth } from "./synth";

const S = AUDIO_POLICY.sfx;
const M = AUDIO_POLICY.music;

/** One sound effect: a few tone and noise voices on `out`, starting at `at`. */
export function playCue(synth: Synth, out: AudioNode, cue: Cue, at: number): void {
  switch (cue.kind) {
    case "tick":
      synth.tone({ type: "triangle", startHz: S.tickHz * (cue.second === 1 ? 1.12 : 1), at, attackSeconds: 0.004, durationSeconds: S.tickSeconds, peak: S.tickPeak }, out);
      return;
    case "go":
      synth.tone({ type: "square", startHz: S.goHz, at, attackSeconds: 0.005, durationSeconds: S.goSeconds, peak: S.goPeak, lowpassHz: 3200 }, out);
      synth.tone({ type: "triangle", startHz: S.goHz * 1.5, at, attackSeconds: 0.005, durationSeconds: S.goSeconds, peak: S.goPeak * 0.6 }, out);
      return;
    case "detonation":
      synth.tone({ type: "sine", startHz: S.detonationStartHz, endHz: S.detonationEndHz, at, attackSeconds: 0.004, durationSeconds: S.detonationSeconds, peak: S.detonationPeak }, out);
      synth.noise({ filter: "lowpass", filterHz: S.detonationNoiseLowpassHz, at, durationSeconds: S.detonationSeconds * 0.6, peak: S.detonationNoisePeak }, out);
      return;
    case "phase":
      S.phaseHz.forEach((hz, index) => {
        synth.tone({ type: "square", startHz: hz, at: at + index * S.phaseNoteGapSeconds, attackSeconds: 0.01, durationSeconds: 0.22, peak: S.phasePeak, lowpassHz: 2400 }, out);
      });
      return;
    case "spawn":
      synth.tone({ type: "triangle", startHz: S.spawnStartHz, endHz: S.spawnEndHz, at, attackSeconds: 0.005, durationSeconds: S.spawnSeconds, peak: S.spawnPeak }, out);
      return;
    case "death":
      synth.noise({ filter: "bandpass", filterHz: S.deathNoiseBandpassHz, at, durationSeconds: S.deathSeconds, peak: S.deathPeak }, out);
      synth.tone({ type: "sine", startHz: 300, endHz: 120, at, attackSeconds: 0.004, durationSeconds: S.deathSeconds, peak: S.deathPeak }, out);
      return;
    case "weapon":
      synth.tone({ type: "sine", startHz: S.weaponBaseHz + S.weaponRiseHz * (1 - cue.bossHealthFraction), at, attackSeconds: 0.004, durationSeconds: S.weaponSeconds, peak: S.weaponPeak }, out);
      return;
    case "volley":
      synth.tone({ type: "triangle", startHz: S.volleyHz, at, attackSeconds: 0.003, durationSeconds: S.volleySeconds, peak: S.volleyPeak }, out);
      return;
    case "graze":
      synth.tone({ type: "sine", startHz: S.grazeHz * 2 ** ((cue.step * AUDIO_POLICY.graze.semitonesPerStep) / 12), at, attackSeconds: 0.002, durationSeconds: S.grazeSeconds, peak: S.grazePeak }, out);
      return;
    case "defeat":
      S.defeatHz.forEach((hz, index) => {
        synth.tone({ type: "sawtooth", startHz: hz, endHz: hz * 0.97, at: at + index * S.defeatNoteGapSeconds, attackSeconds: 0.02, durationSeconds: S.defeatNoteSeconds, peak: S.defeatPeak, lowpassHz: S.defeatLowpassHz }, out);
      });
      return;
    case "victory":
      S.victoryHz.forEach((hz, index) => {
        const when = at + index * S.victoryNoteGapSeconds;
        synth.tone({ type: "square", startHz: hz, at: when, attackSeconds: 0.01, durationSeconds: S.victoryNoteSeconds, peak: S.victoryPeak, lowpassHz: 3600 }, out);
        synth.tone({ type: "triangle", startHz: hz / 2, at: when, attackSeconds: 0.01, durationSeconds: S.victoryNoteSeconds, peak: S.victoryPeak * 0.6 }, out);
      });
      return;
  }
}

/** One soft double thump of the low-health heartbeat. */
export function playHeartbeat(synth: Synth, out: AudioNode, at: number): void {
  const beat = AUDIO_POLICY.heartbeat;
  for (const [offset, level] of [[0, 1], [beat.secondThumpSeconds, 0.7]] as const) {
    synth.tone({ type: "sine", startHz: beat.startHz, endHz: beat.endHz, at: at + offset, attackSeconds: 0.01, durationSeconds: beat.durationSeconds, peak: beat.peak * level }, out);
  }
}

/** One music note, scheduled on the audio clock at `at`. */
export function playNote(synth: Synth, out: AudioNode, note: MusicNote, at: number, stepSeconds: number): void {
  const length = note.lengthSteps * stepSeconds;
  const hz = midiToHz(note.midi);
  const peak = (value: number) => value * note.velocity;
  switch (note.voice) {
    case "drone":
      synth.tone({ type: "triangle", startHz: hz, at, attackSeconds: 0.4, durationSeconds: length, peak: peak(M.dronePeak), lowpassHz: M.droneLowpassHz }, out);
      return;
    case "bass":
      synth.tone({ type: "sawtooth", startHz: hz, at, attackSeconds: 0.01, durationSeconds: length * 0.92, peak: peak(M.bassPeak), lowpassHz: M.bassLowpassHz }, out);
      return;
    case "arp":
      synth.tone({ type: "square", startHz: hz, at, attackSeconds: 0.005, durationSeconds: length * 0.9, peak: peak(M.arpPeak), lowpassHz: M.arpLowpassHz }, out);
      return;
    case "lead":
      synth.tone({ type: "triangle", startHz: hz, at, attackSeconds: 0.03, durationSeconds: length * 0.95, peak: peak(M.leadPeak), lowpassHz: M.leadLowpassHz }, out);
      return;
    case "kick":
      synth.tone({ type: "sine", startHz: 110, endHz: 42, at, attackSeconds: 0.003, durationSeconds: 0.13, peak: peak(M.kickPeak) }, out);
      return;
    case "snare":
      synth.noise({ filter: "bandpass", filterHz: 1800, at, durationSeconds: 0.11, peak: peak(M.snarePeak) }, out);
      synth.tone({ type: "triangle", startHz: 200, endHz: 140, at, attackSeconds: 0.003, durationSeconds: 0.08, peak: peak(M.snarePeak) * 0.5 }, out);
      return;
    case "hat":
      synth.noise({ filter: "highpass", filterHz: 7000, at, durationSeconds: 0.04, peak: peak(M.hatPeak) }, out);
      return;
  }
}
