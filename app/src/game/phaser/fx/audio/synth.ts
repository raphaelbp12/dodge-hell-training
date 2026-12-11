export type ToneSpec = Readonly<{
  type: OscillatorType;
  startHz: number;
  endHz?: number;
  at: number;
  attackSeconds: number;
  durationSeconds: number;
  peak: number;
  lowpassHz?: number;
}>;

export type NoiseSpec = Readonly<{
  filter: BiquadFilterType;
  filterHz: number;
  at: number;
  durationSeconds: number;
  peak: number;
}>;

type Voice = { source: AudioScheduledSourceNode; nodes: AudioNode[] };

/** A tiny voice pool on a borrowed context: capped, and every node is disconnected when its source ends. */
export class Synth {
  private active = new Set<Voice>();
  private context: AudioContext;
  private maxVoices: number;
  private noiseBuffer: AudioBuffer | null = null;
  played = 0;
  dropped = 0;

  constructor(context: AudioContext, maxVoices: number, noiseSeconds: number) {
    this.context = context;
    this.maxVoices = maxVoices;
    this.noiseBuffer = makeNoise(context, noiseSeconds);
  }

  get activeVoices(): number {
    return this.active.size;
  }

  tone(spec: ToneSpec, out: AudioNode): void {
    if (!this.hasRoom()) return;
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    const nodes: AudioNode[] = [oscillator, gain];
    oscillator.type = spec.type;
    oscillator.frequency.setValueAtTime(spec.startHz, spec.at);
    if (spec.endHz !== undefined) {
      oscillator.frequency.exponentialRampToValueAtTime(spec.endHz, spec.at + spec.durationSeconds);
    }
    let head: AudioNode = oscillator;
    if (spec.lowpassHz !== undefined) {
      const filter = this.context.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(spec.lowpassHz, spec.at);
      head.connect(filter);
      head = filter;
      nodes.push(filter);
    }
    envelope(gain, spec.at, spec.attackSeconds, spec.durationSeconds, spec.peak);
    head.connect(gain);
    gain.connect(out);
    this.run(oscillator, nodes, spec.at, spec.durationSeconds);
  }

  noise(spec: NoiseSpec, out: AudioNode): void {
    if (!this.noiseBuffer || !this.hasRoom()) return;
    const source = this.context.createBufferSource();
    const filter = this.context.createBiquadFilter();
    const gain = this.context.createGain();
    source.buffer = this.noiseBuffer;
    filter.type = spec.filter;
    filter.frequency.setValueAtTime(spec.filterHz, spec.at);
    envelope(gain, spec.at, 0.003, spec.durationSeconds, spec.peak);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    this.run(source, [source, filter, gain], spec.at, spec.durationSeconds);
  }

  stopAll(): void {
    for (const voice of [...this.active]) {
      try {
        voice.source.stop();
      } catch {}
      this.release(voice);
    }
  }

  private hasRoom(): boolean {
    if (this.active.size < this.maxVoices) return true;
    this.dropped++;
    return false;
  }

  private run(source: AudioScheduledSourceNode, nodes: AudioNode[], at: number, durationSeconds: number): void {
    const voice = { source, nodes };
    source.onended = () => this.release(voice);
    source.start(at);
    source.stop(at + durationSeconds + 0.02);
    this.active.add(voice);
    this.played++;
  }

  private release(voice: Voice): void {
    voice.source.onended = null;
    for (const node of voice.nodes) node.disconnect();
    this.active.delete(voice);
  }
}

function envelope(gain: GainNode, at: number, attack: number, duration: number, peak: number): void {
  const rise = Math.min(attack, duration / 2);
  gain.gain.setValueAtTime(0, at);
  gain.gain.linearRampToValueAtTime(peak, at + rise);
  gain.gain.linearRampToValueAtTime(0, at + duration);
}

function makeNoise(context: AudioContext, seconds: number): AudioBuffer | null {
  try {
    const length = Math.max(1, Math.floor(context.sampleRate * seconds));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    let seed = 12345;
    for (let index = 0; index < length; index++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      data[index] = seed / 0x80000000 - 1;
    }
    return buffer;
  } catch {
    return null;
  }
}
