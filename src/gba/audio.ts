import type { Sound, SoundName } from './types';

type Step = {
  /** Frequency in Hz; 0 plays a burst of noise instead of a tone. */
  f: number;
  /** Seconds after the effect starts. */
  at: number;
  /** Length in seconds. */
  d: number;
  wave?: OscillatorType;
  v?: number;
  /** Glide to this frequency over the note. */
  to?: number;
};

const C5 = 523.25;
const E5 = 659.25;
const G5 = 783.99;
const C6 = 1046.5;
const E6 = 1318.5;
const G6 = 1568;

const EFFECTS: Record<SoundName, Step[]> = {
  move: [{ f: 880, at: 0, d: 0.035, v: 0.12 }],
  select: [
    { f: 660, at: 0, d: 0.05, v: 0.16 },
    { f: 990, at: 0.05, d: 0.09, v: 0.16 },
  ],
  back: [
    { f: 440, at: 0, d: 0.05, v: 0.14 },
    { f: 330, at: 0.05, d: 0.08, v: 0.14 },
  ],
  blip: [{ f: 1180, at: 0, d: 0.012, v: 0.05 }],
  insert: [
    { f: 0, at: 0, d: 0.07, v: 0.3 },
    { f: 140, at: 0.01, d: 0.12, wave: 'triangle', v: 0.4, to: 70 },
  ],
  eject: [
    { f: 0, at: 0, d: 0.04, v: 0.2 },
    { f: 220, at: 0.02, d: 0.12, wave: 'triangle', v: 0.3, to: 520 },
  ],
  boot: [
    { f: C5, at: 0, d: 0.12, v: 0.16 },
    { f: E5, at: 0.09, d: 0.12, v: 0.16 },
    { f: G5, at: 0.18, d: 0.12, v: 0.16 },
    { f: C6, at: 0.27, d: 0.16, v: 0.16 },
    { f: E6, at: 0.5, d: 0.7, wave: 'triangle', v: 0.26 },
    { f: G6, at: 0.5, d: 0.7, wave: 'triangle', v: 0.16 },
  ],
  power: [{ f: 0, at: 0, d: 0.025, v: 0.25 }],
  hit: [
    { f: 0, at: 0, d: 0.03, v: 0.22 },
    { f: 330, at: 0, d: 0.06, v: 0.18, to: 180 },
  ],
  bounce: [{ f: 190, at: 0, d: 0.05, wave: 'triangle', v: 0.3, to: 120 }],
  point: [
    { f: E5, at: 0, d: 0.07, v: 0.16 },
    { f: C6, at: 0.07, d: 0.14, v: 0.16 },
  ],
  lose: [
    { f: 392, at: 0, d: 0.12, v: 0.16 },
    { f: 330, at: 0.12, d: 0.12, v: 0.16 },
    { f: 262, at: 0.24, d: 0.28, v: 0.16 },
  ],
  win: [
    { f: C5, at: 0, d: 0.09, v: 0.16 },
    { f: C5, at: 0.11, d: 0.09, v: 0.16 },
    { f: C5, at: 0.22, d: 0.09, v: 0.16 },
    { f: E5, at: 0.33, d: 0.14, v: 0.16 },
    { f: G5, at: 0.48, d: 0.14, v: 0.16 },
    { f: C6, at: 0.63, d: 0.5, v: 0.18 },
    { f: E6, at: 0.63, d: 0.5, wave: 'triangle', v: 0.18 },
  ],
  star: [
    { f: 988, at: 0, d: 0.07, v: 0.15 },
    { f: E6, at: 0.07, d: 0.3, v: 0.15 },
  ],
  // A crowd is two overlapping swells of noise.
  cheer: [
    { f: 0, at: 0, d: 0.5, v: 0.1 },
    { f: 0, at: 0.14, d: 0.7, v: 0.07 },
  ],
  // The line judge: two flat notes, falling.
  call: [
    { f: 520, at: 0, d: 0.08, v: 0.13 },
    { f: 390, at: 0.09, d: 0.18, v: 0.13 },
  ],
  step: [{ f: 0, at: 0, d: 0.012, v: 0.04 }],
  error: [{ f: 110, at: 0, d: 0.09, v: 0.16 }],
};

/**
 * A four-voice-ish chip synth: square and triangle oscillators plus a noise
 * burst, which is roughly the palette a 2001 handheld had to work with.
 */
export class Chip implements Sound {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private muted = false;

  /** Browsers only allow audio after a gesture, so the context is made lazily. */
  unlock(): void {
    if (!this.context) {
      const Context = window.AudioContext;
      if (!Context) return;
      this.context = new Context();
      this.master = this.context.createGain();
      this.master.gain.value = this.muted ? 0 : 0.5;
      this.master.connect(this.context.destination);
      const length = this.context.sampleRate / 2;
      this.noise = this.context.createBuffer(
        1,
        length,
        this.context.sampleRate,
      );
      const samples = this.noise.getChannelData(0);
      for (let i = 0; i < length; i++) samples[i] = Math.random() * 2 - 1;
    }
    if (this.context.state === 'suspended') void this.context.resume();
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 0.5;
  }

  play(name: SoundName): void {
    const { context, master } = this;
    if (!context || !master || this.muted || context.state !== 'running')
      return;
    const now = context.currentTime;
    for (const step of EFFECTS[name]) {
      const start = now + step.at;
      const gain = context.createGain();
      const volume = step.v ?? 0.15;
      gain.gain.setValueAtTime(volume, start);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + step.d);
      gain.connect(master);
      if (step.f === 0) {
        if (!this.noise) continue;
        const source = context.createBufferSource();
        source.buffer = this.noise;
        source.connect(gain);
        source.start(start);
        source.stop(start + step.d);
        continue;
      }
      const oscillator = context.createOscillator();
      oscillator.type = step.wave ?? 'square';
      oscillator.frequency.setValueAtTime(step.f, start);
      if (step.to)
        oscillator.frequency.exponentialRampToValueAtTime(
          step.to,
          start + step.d,
        );
      oscillator.connect(gain);
      oscillator.start(start);
      oscillator.stop(start + step.d + 0.02);
    }
  }
}
