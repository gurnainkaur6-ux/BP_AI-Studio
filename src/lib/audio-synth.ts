import type { BackgroundMusicCode } from './visual-styles.ts';

interface TrackRecipe {
  bpm: number;
  wave: OscillatorType;
  bassWave: OscillatorType;
  gain: number;
  chords: number[][];
  arpPattern: number[];
  filterHz: number;
}

const TRACK_RECIPES: Record<Exclude<BackgroundMusicCode, 'none'>, TrackRecipe> = {
  soft_ambient: {
    bpm: 72,
    wave: 'sine',
    bassWave: 'sine',
    gain: 0.1,
    filterHz: 950,
    chords: [
      [261.63, 329.63, 392.0, 493.88],
      [220.0, 261.63, 329.63, 392.0],
      [174.61, 220.0, 261.63, 329.63],
      [196.0, 246.94, 293.66, 392.0],
    ],
    arpPattern: [0, 2, 1, 3],
  },
  upbeat_corporate: {
    bpm: 112,
    wave: 'triangle',
    bassWave: 'sine',
    gain: 0.11,
    filterHz: 1850,
    chords: [
      [261.63, 329.63, 392.0],
      [196.0, 246.94, 293.66],
      [220.0, 261.63, 329.63],
      [174.61, 220.0, 261.63],
    ],
    arpPattern: [0, 1, 2, 1, 0, 2, 1, 2],
  },
  lofi_study: {
    bpm: 78,
    wave: 'triangle',
    bassWave: 'sine',
    gain: 0.095,
    filterHz: 780,
    chords: [
      [220.0, 261.63, 329.63, 392.0],
      [196.0, 246.94, 293.66, 349.23],
      [174.61, 220.0, 261.63, 329.63],
      [164.81, 196.0, 246.94, 293.66],
    ],
    arpPattern: [0, 3, 2, 1],
  },
  doc_piano: {
    bpm: 66,
    wave: 'triangle',
    bassWave: 'sine',
    gain: 0.105,
    filterHz: 1350,
    chords: [
      [293.66, 349.23, 440.0],
      [261.63, 329.63, 392.0],
      [233.08, 293.66, 349.23],
      [220.0, 277.18, 329.63],
    ],
    arpPattern: [0, 2, 1, 2],
  },
  tech_pulse: {
    bpm: 118,
    wave: 'sawtooth',
    bassWave: 'triangle',
    gain: 0.075,
    filterHz: 1100,
    chords: [
      [146.83, 220.0, 293.66, 349.23],
      [130.81, 196.0, 261.63, 329.63],
      [116.54, 174.61, 233.08, 293.66],
      [130.81, 196.0, 261.63, 392.0],
    ],
    arpPattern: [0, 1, 2, 3, 2, 1, 3, 1],
  },
};

export class ProceduralMusicEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private filter: BiquadFilterNode | null = null;
  private mediaDest: MediaStreamAudioDestinationNode | null = null;
  private timerId: number | null = null;
  private step = 0;
  private currentTrack: BackgroundMusicCode = 'none';
  private isPlaying = false;
  private muted = false;
  private volume = 0.55;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) return null;
      this.ctx = new AudioCtor();
      this.filter = this.ctx.createBiquadFilter();
      this.filter.type = 'lowpass';
      this.filter.frequency.value = 1200;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0;

      this.filter.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
      if (typeof this.ctx.createMediaStreamDestination === 'function') {
        this.mediaDest = this.ctx.createMediaStreamDestination();
        this.masterGain.connect(this.mediaDest);
      }
    }
    return this.ctx;
  }

  getCaptureAudioStream(): MediaStream | null {
    this.ensureContext();
    return this.mediaDest?.stream ?? null;
  }

  setMuted(nextMuted: boolean) {
    this.muted = nextMuted;
    this.syncGain();
  }

  setVolume(nextVolume: number) {
    this.volume = Math.max(0, Math.min(1, nextVolume));
    this.syncGain();
  }

  private syncGain() {
    if (!this.ctx || !this.masterGain) return;
    const recipe =
      this.currentTrack !== 'none' ? TRACK_RECIPES[this.currentTrack] : TRACK_RECIPES.soft_ambient;
    const target = this.isPlaying && !this.muted && this.currentTrack !== 'none'
      ? recipe.gain * this.volume
      : 0;
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(target, now, 0.08);
  }

  start(track: BackgroundMusicCode) {
    if (track === 'none') {
      this.stop();
      return;
    }
    const ctx = this.ensureContext();
    if (!ctx || !this.filter) return;

    const recipe = TRACK_RECIPES[track];
    this.currentTrack = track;
    this.isPlaying = true;
    this.filter.frequency.setTargetAtTime(recipe.filterHz, ctx.currentTime, 0.1);

    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {
        // Autoplay restriction handled cleanly when user interacts
      });
    }
    this.syncGain();

    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
    }

    const stepMs = Math.max(180, Math.round((60 / recipe.bpm) * 1000 * 0.5));
    const triggerNote = () => {
      if (!this.ctx || !this.filter || !this.isPlaying || this.currentTrack === 'none') return;
      const now = this.ctx.currentTime;
      const chordIndex = Math.floor(this.step / 8) % recipe.chords.length;
      const chord = recipe.chords[chordIndex] ?? recipe.chords[0]!;
      const arpNoteIdx = recipe.arpPattern[this.step % recipe.arpPattern.length] ?? 0;
      const noteFreq = chord[arpNoteIdx % chord.length] ?? 261.63;

      // Soft warm arp note
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = recipe.wave;
      osc.frequency.setValueAtTime(noteFreq, now);
      const dur = (stepMs / 1000) * 1.4;
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.45, now + 0.03);
      env.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(env);
      env.connect(this.filter);
      osc.start(now);
      osc.stop(now + dur + 0.04);

      // Gentle bass pad on beat 1 of each bar
      if (this.step % 8 === 0) {
        const bassOsc = this.ctx.createOscillator();
        const bassEnv = this.ctx.createGain();
        bassOsc.type = recipe.bassWave;
        bassOsc.frequency.setValueAtTime((chord[0] ?? 220) * 0.5, now);
        const bassDur = (stepMs / 1000) * 7.2;
        bassEnv.gain.setValueAtTime(0.0001, now);
        bassEnv.gain.linearRampToValueAtTime(0.55, now + 0.14);
        bassEnv.gain.exponentialRampToValueAtTime(0.0001, now + bassDur);
        bassOsc.connect(bassEnv);
        bassEnv.connect(this.filter);
        bassOsc.start(now);
        bassOsc.stop(now + bassDur + 0.06);
      }

      this.step += 1;
    };

    triggerNote();
    this.timerId = window.setInterval(triggerNote, stepMs);
  }

  stop() {
    this.isPlaying = false;
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
    this.syncGain();
  }

  dispose() {
    this.stop();
    if (this.ctx) {
      void this.ctx.close().catch(() => {
        // Ignore double-close errors
      });
      this.ctx = null;
      this.masterGain = null;
      this.filter = null;
      this.mediaDest = null;
    }
  }
}
