import type { AmbientSoundId, BreathingPhaseKind } from './types';

function getAudioContextConstructor(): typeof AudioContext | null {
  if (typeof window === 'undefined') return null;
  const ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  return typeof ctor === 'function' ? ctor : null;
}

let sharedAudioCtx: AudioContext | null = null;

function ensureAudioContext(): AudioContext | null {
  const Ctor = getAudioContextConstructor();
  if (!Ctor) return null;
  if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
    sharedAudioCtx = new Ctor();
  }
  if (sharedAudioCtx.state === 'suspended') {
    void sharedAudioCtx.resume().catch(() => undefined);
  }
  return sharedAudioCtx;
}

/**
 * Synthesizes a warm Tibetan-style singing bowl chime purely via Web Audio API
 * (layered inharmonic partials with subtle shimmer beating and smooth decay).
 * Zero external audio URLs.
 */
export function playSingingBowlChime(options?: {
  readonly variant?: 'start' | 'interval' | 'end';
  readonly volume?: number;
}): void {
  const ctx = ensureAudioContext();
  if (!ctx) return;

  const variant = options?.variant ?? 'start';
  const volume = Math.max(0.05, Math.min(1, options?.volume ?? 0.55));
  const now = ctx.currentTime;

  const strikes = variant === 'end' ? [0, 0.95] : [0];
  const baseFreq = variant === 'interval' ? 293.66 : variant === 'end' ? 220 : 256;
  const durationSec = variant === 'interval' ? 2.6 : 4.2;

  for (const offset of strikes) {
    const startAt = now + offset;
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.0001, startAt);
    masterGain.gain.linearRampToValueAtTime(volume * 0.34, startAt + 0.04);
    masterGain.gain.exponentialRampToValueAtTime(0.0001, startAt + durationSec);
    masterGain.connect(ctx.destination);

    // Fundamental + singing bowl overtones with subtle detuned shimmer pair
    const partials: readonly { freq: number; gain: number; decay: number }[] = [
      { freq: baseFreq, gain: 0.65, decay: durationSec },
      { freq: baseFreq * 1.003, gain: 0.35, decay: durationSec * 0.95 },
      { freq: baseFreq * 2.756, gain: 0.22, decay: durationSec * 0.65 },
      { freq: baseFreq * 5.404, gain: 0.08, decay: durationSec * 0.38 },
    ];

    for (const partial of partials) {
      const osc = ctx.createOscillator();
      const partialGain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(partial.freq, startAt);

      partialGain.gain.setValueAtTime(partial.gain, startAt);
      partialGain.gain.exponentialRampToValueAtTime(0.0001, startAt + partial.decay);

      osc.connect(partialGain);
      partialGain.connect(masterGain);
      osc.start(startAt);
      osc.stop(startAt + partial.decay + 0.05);
    }
  }
}

/**
 * Gentle subtle chime cue for breathing pacer phase changes.
 */
export function playBreathCueChime(
  phase: BreathingPhaseKind,
  volume = 0.45,
): void {
  const ctx = ensureAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const safeVol = Math.max(0.04, Math.min(1, volume)) * 0.22;
  const freq =
    phase === 'inhale'
      ? 396
      : phase === 'hold-in'
        ? 440
        : phase === 'exhale'
          ? 330
          : 293.66;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq, now);
  if (phase === 'inhale') {
    osc.frequency.exponentialRampToValueAtTime(freq * 1.06, now + 0.35);
  } else if (phase === 'exhale') {
    osc.frequency.exponentialRampToValueAtTime(freq * 0.94, now + 0.45);
  }

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(safeVol, now + 0.03);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.85);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.9);
}

/**
 * Procedural Web Audio ambient texture generator (Warm Rain, Soft Ocean, Forest Wind, Pink Hum).
 * Zero external network fetches or audio files.
 */
export class AmbientSoundController {
  private sourceNode: AudioBufferSourceNode | null = null;
  private lfoNode: OscillatorNode | null = null;
  private gainNode: GainNode | null = null;
  private currentSound: AmbientSoundId = 'silence';
  private volume = 0.35;

  start(sound: AmbientSoundId, volume: number): void {
    this.volume = Math.max(0, Math.min(1, volume));
    if (sound === 'silence') {
      this.stop();
      this.currentSound = 'silence';
      return;
    }

    const ctx = ensureAudioContext();
    if (!ctx) {
      this.currentSound = sound;
      return;
    }

    if (this.currentSound === sound && this.sourceNode && this.gainNode) {
      this.setVolume(this.volume);
      return;
    }

    this.stop();
    this.currentSound = sound;

    const sampleRate = ctx.sampleRate;
    const bufferLength = sampleRate * 4;
    const buffer = ctx.createBuffer(1, bufferLength, sampleRate);
    const data = buffer.getChannelData(0);

    // Paul Kellet pink-noise filter approximation for lush, non-harsh ambient noise
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;
    for (let i = 0; i < bufferLength; i += 1) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.969 * b2 + white * 0.153852;
      b3 = 0.8665 * b3 + white * 0.3104856;
      b4 = 0.55 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.016898;
      const pink = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.06;
      b6 = white * 0.115926;
      data[i] = pink;
    }

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;

    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    const now = ctx.currentTime;

    if (sound === 'warm-rain') {
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1350, now);
      filter.Q.setValueAtTime(0.6, now);
    } else if (sound === 'soft-ocean') {
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(480, now);
      filter.Q.setValueAtTime(0.9, now);
    } else if (sound === 'forest-wind') {
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(620, now);
      filter.Q.setValueAtTime(1.4, now);
    } else {
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(750, now);
      filter.Q.setValueAtTime(0.5, now);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(this.volume * 0.55, now + 0.8);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    // Gentle wave/breeze modulation for ocean & forest wind
    if (sound === 'soft-ocean' || sound === 'forest-wind') {
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(sound === 'soft-ocean' ? 0.11 : 0.17, now);
      lfoGain.gain.setValueAtTime(sound === 'soft-ocean' ? 240 : 190, now);
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);
      lfo.start(now);
      this.lfoNode = lfo;
    }

    source.start(now);
    this.sourceNode = source;
    this.gainNode = gain;
  }

  setVolume(volume: number): void {
    this.volume = Math.max(0, Math.min(1, volume));
    if (this.gainNode && sharedAudioCtx && sharedAudioCtx.state !== 'closed') {
      this.gainNode.gain.setTargetAtTime(
        this.volume * 0.55,
        sharedAudioCtx.currentTime,
        0.15,
      );
    }
  }

  stop(): void {
    try {
      this.sourceNode?.stop();
    } catch {
      // Ignore already-stopped source.
    }
    try {
      this.lfoNode?.stop();
    } catch {
      // Ignore already-stopped LFO.
    }
    this.sourceNode?.disconnect();
    this.lfoNode?.disconnect();
    this.gainNode?.disconnect();
    this.sourceNode = null;
    this.lfoNode = null;
    this.gainNode = null;
    this.currentSound = 'silence';
  }
}
