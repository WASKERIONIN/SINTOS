// Russian Doomer Music Generator Engine
// Uses Web Audio API for procedural music generation

export interface DoomerSettings {
  bpm: number;
  key: string;
  reverbMix: number;
  padVolume: number;
  arpVolume: number;
  bassVolume: number;
  melodyVolume: number;
}

// Minimum gain value to avoid NaN in exponentialRampToValueAtTime
const MIN_GAIN = 0.001;

// Minor scales for that melancholic doomer vibe
const SCALES: Record<string, number[]> = {
  'Am': [0, 2, 3, 5, 7, 8, 10],
  'Dm': [0, 2, 3, 5, 7, 8, 10],
  'Em': [0, 2, 3, 5, 7, 8, 10],
  'Cm': [0, 2, 3, 5, 7, 8, 10],
  'F#m': [0, 2, 3, 5, 7, 8, 10],
};

// Classic doomer chord progressions (i - VI - III - VII patterns)
const PROGRESSIONS = [
  [0, 5, 3, 4],   // Am - F - C - G (i - VI - III - VII)
  [0, 3, 5, 4],   // Am - C - F - G
  [0, 5, 4, 3],   // Am - F - G - C
  [5, 3, 0, 4],   // F - C - Am - G
  [0, 2, 5, 4],   // Am - Dm - F - G
];

const ROOT_NOTES: Record<string, number> = {
  'Am': 45,  // A2
  'Dm': 38,  // D2
  'Em': 40,  // E2
  'Cm': 36,  // C2
  'F#m': 42, // F#2
};

function midiToFreq(midi: number): number {
  if (!Number.isFinite(midi)) return 440; // fallback to A4
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// Safe wrapper: ensures value is always a finite positive number for gain
function safeGain(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return MIN_GAIN;
  return value;
}

// Safe wrapper: ensures value is always a finite positive number for frequency
function safeFreq(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 440;
  return value;
}

// Safe modular arithmetic that handles negative numbers correctly
function safeMod(n: number, m: number): number {
  return ((n % m) + m) % m;
}

export class DoomerEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private dryGain: GainNode | null = null;
  private wetGain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private isPlaying = false;
  private currentStep = 0;
  private currentChordIndex = 0;
  private progression: number[] = PROGRESSIONS[0];
  private settings: DoomerSettings = {
    bpm: 80,
    key: 'Am',
    reverbMix: 0.6,
    padVolume: 0.4,
    arpVolume: 0.3,
    bassVolume: 0.5,
    melodyVolume: 0.25,
  };
  private schedulerTimer: number | null = null;
  private nextNoteTime = 0;
  private scheduleAheadTime = 0.1;
  private lookahead = 25;

  async init(): Promise<void> {
    this.ctx = new AudioContext();
    
    // Master chain
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0.7;
    
    // Analyser for visualization
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 256;
    
    // Reverb (convolution)
    this.reverbNode = await this.createReverb();
    this.dryGain = this.ctx.createGain();
    this.wetGain = this.ctx.createGain();
    
    this.dryGain.gain.value = 1 - this.settings.reverbMix;
    this.wetGain.gain.value = this.settings.reverbMix;
    
    // Routing: masterGain -> dry -> analyser -> destination
    //          masterGain -> reverb -> wet -> analyser -> destination
    this.masterGain.connect(this.dryGain);
    this.masterGain.connect(this.reverbNode);
    this.reverbNode.connect(this.wetGain);
    this.dryGain.connect(this.analyser);
    this.wetGain.connect(this.analyser);
    this.analyser.connect(this.ctx.destination);
    
    // Random progression
    this.progression = PROGRESSIONS[Math.floor(Math.random() * PROGRESSIONS.length)];
  }

  private async createReverb(): Promise<ConvolverNode> {
    const sampleRate = this.ctx!.sampleRate;
    const length = sampleRate * 3; // 3 second reverb tail
    const impulse = this.ctx!.createBuffer(2, length, sampleRate);
    
    for (let channel = 0; channel < 2; channel++) {
      const data = impulse.getChannelData(channel);
      for (let i = 0; i < length; i++) {
        // Exponential decay
        const decay = Math.exp(-i / (sampleRate * 0.8));
        data[i] = (Math.random() * 2 - 1) * decay;
      }
    }
    
    const convolver = this.ctx!.createConvolver();
    convolver.buffer = impulse;
    return convolver;
  }

  private getChordNotes(chordDegree: number): number[] {
    const root = ROOT_NOTES[this.settings.key] || 45;
    const scale = SCALES[this.settings.key] || SCALES['Am'];
    
    // Build triad from scale degree (using safeMod for negative handling)
    const rootNote = root + (scale[safeMod(chordDegree, scale.length)] ?? 0);
    const third = root + (scale[safeMod(chordDegree + 2, scale.length)] ?? 0);
    const fifth = root + (scale[safeMod(chordDegree + 4, scale.length)] ?? 0);
    
    return [rootNote, third, fifth];
  }

  private playPad(notes: number[], time: number, duration: number): void {
    if (!this.ctx || !this.masterGain) return;
    if (this.settings.padVolume <= 0) return;
    
    const peakGain = safeGain(this.settings.padVolume * 0.3);
    
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(MIN_GAIN, time);
    gain.gain.linearRampToValueAtTime(peakGain, time + 0.5);
    gain.gain.setValueAtTime(peakGain, time + duration - 0.5);
    gain.gain.linearRampToValueAtTime(MIN_GAIN, time + duration);
    
    // Low-pass filter for warmth
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 800;
    filter.Q.value = 1;
    
    gain.connect(filter);
    filter.connect(this.masterGain);
    
    notes.forEach((note, i) => {
      // Detuned oscillators for fat pad sound
      for (let detune = -10; detune <= 10; detune += 10) {
        const osc = this.ctx!.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.value = midiToFreq(note + 12); // One octave up
        osc.detune.value = detune + (i * 3);
        
        const oscGain = this.ctx!.createGain();
        oscGain.gain.value = 0.15;
        
        osc.connect(oscGain);
        oscGain.connect(gain);
        
        osc.start(time);
        osc.stop(time + duration + 0.1);
      }
    });
  }

  private playBass(note: number, time: number, duration: number): void {
    if (!this.ctx || !this.masterGain) return;
    if (this.settings.bassVolume <= 0) return;
    
    const peakGain = safeGain(this.settings.bassVolume * 0.5);
    const sustainGain = safeGain(this.settings.bassVolume * 0.2);
    
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(MIN_GAIN, time);
    gain.gain.linearRampToValueAtTime(peakGain, time + 0.02);
    gain.gain.exponentialRampToValueAtTime(sustainGain, time + duration * 0.7);
    gain.gain.linearRampToValueAtTime(MIN_GAIN, time + duration);
    
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 400;
    
    gain.connect(filter);
    filter.connect(this.masterGain);
    
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = midiToFreq(note);
    osc.connect(gain);
    osc.start(time);
    osc.stop(time + duration + 0.1);
    
    // Sub oscillator
    const subOsc = this.ctx.createOscillator();
    subOsc.type = 'sine';
    subOsc.frequency.value = midiToFreq(note);
    
    const subGain = this.ctx.createGain();
    subGain.gain.value = 0.4;
    
    subOsc.connect(subGain);
    subGain.connect(gain);
    subOsc.start(time);
    subOsc.stop(time + duration + 0.1);
  }

  private playArp(note: number, time: number, duration: number): void {
    if (!this.ctx || !this.masterGain) return;
    if (this.settings.arpVolume <= 0) return;
    
    const peakGain = safeGain(this.settings.arpVolume * 0.4);
    
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(MIN_GAIN, time);
    gain.gain.linearRampToValueAtTime(peakGain, time + 0.01);
    gain.gain.exponentialRampToValueAtTime(MIN_GAIN, time + duration);
    
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 2000 + Math.random() * 1000;
    filter.Q.value = 2;
    
    gain.connect(filter);
    filter.connect(this.masterGain);
    
    const osc = this.ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.value = midiToFreq(note + 12);
    osc.connect(gain);
    osc.start(time);
    osc.stop(time + duration + 0.1);
  }

  private playMelody(note: number, time: number, duration: number): void {
    if (!this.ctx || !this.masterGain) return;
    if (this.settings.melodyVolume <= 0) return;
    
    const peakGain = safeGain(this.settings.melodyVolume * 0.5);
    const sustainGain = safeGain(this.settings.melodyVolume * 0.4);
    
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(MIN_GAIN, time);
    gain.gain.linearRampToValueAtTime(peakGain, time + 0.05);
    gain.gain.setValueAtTime(sustainGain, time + duration * 0.6);
    gain.gain.linearRampToValueAtTime(MIN_GAIN, time + duration);
    
    // Chorus effect via delay
    const delay = this.ctx.createDelay();
    delay.delayTime.value = 0.03;
    const delayGain = this.ctx.createGain();
    delayGain.gain.value = 0.3;
    
    gain.connect(delay);
    delay.connect(delayGain);
    delayGain.connect(gain);
    
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 3000;
    
    gain.connect(filter);
    filter.connect(this.masterGain);
    
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.value = midiToFreq(note + 24);
    osc.connect(gain);
    osc.start(time);
    osc.stop(time + duration + 0.1);
  }

  private playHiHat(time: number, open: boolean = false): void {
    if (!this.ctx || !this.masterGain) return;
    if (this.settings.arpVolume <= 0) return;
    
    const duration = open ? 0.15 : 0.05;
    const volume = (open ? 0.08 : 0.05) * this.settings.arpVolume;
    
    if (volume <= 0) return;
    
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(safeGain(volume), time);
    gain.gain.exponentialRampToValueAtTime(MIN_GAIN, time + duration);
    
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 7000;
    
    gain.connect(filter);
    filter.connect(this.masterGain);
    
    // Noise-based hi-hat
    const bufferSize = Math.max(1, Math.floor(this.ctx.sampleRate * duration));
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    noise.connect(gain);
    noise.start(time);
    noise.stop(time + duration + 0.01);
  }

  private playKick(time: number): void {
    if (!this.ctx || !this.masterGain) return;
    if (this.settings.bassVolume <= 0) return;
    
    const peakGain = safeGain(this.settings.bassVolume * 0.3);
    
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(peakGain, time);
    gain.gain.exponentialRampToValueAtTime(MIN_GAIN, time + 0.3);
    
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 200;
    
    gain.connect(filter);
    filter.connect(this.masterGain);
    
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(150, time);
    osc.frequency.exponentialRampToValueAtTime(40, time + 0.1);
    osc.connect(gain);
    osc.start(time);
    osc.stop(time + 0.35);
  }

  private scheduler(): void {
    if (!this.isPlaying || !this.ctx) return;
    
    while (this.nextNoteTime < this.ctx.currentTime + this.scheduleAheadTime) {
      this.scheduleNote(this.currentStep, this.nextNoteTime);
      this.advanceStep();
    }
    
    this.schedulerTimer = window.setTimeout(() => this.scheduler(), this.lookahead);
  }

  private scheduleNote(step: number, time: number): void {
    const beatDuration = 60 / this.settings.bpm;
    const chord = this.progression[this.currentChordIndex];
    const chordNotes = this.getChordNotes(chord);
    const scale = SCALES[this.settings.key] || SCALES['Am'];
    
    // Pad: play on chord change (every 4 beats = every 8 steps)
    if (step % 8 === 0) {
      this.playPad(chordNotes, time, beatDuration * 4);
    }
    
    // Bass: play root on beats 1 and 3
    if (step % 4 === 0) {
      const root = ROOT_NOTES[this.settings.key] || 45;
      const bassNote = root + scale[chord % scale.length];
      this.playBass(bassNote, time, beatDuration * 1.8);
    }
    
    // Arp: 16th note pattern
    if (step % 2 === 0) {
      const arpPattern = [0, 2, 4, 2, 0, 4, 2, 0];
      const noteIdx = arpPattern[step % 8];
      const arpNote = chordNotes[noteIdx % chordNotes.length];
      this.playArp(arpNote, time, beatDuration * 0.4);
    }
    
    // Melody: sparse, melancholic notes
    if (step % 8 === 0 || step % 8 === 5) {
      if (Math.random() > 0.3) {
        const melodyNotes = [0, 2, 3, 5, 7, 5, 3, 2];
        const melIdx = (Math.floor(step / 8) + this.currentChordIndex) % melodyNotes.length;
        const melScaleIdx = melodyNotes[melIdx];
        if (melScaleIdx !== undefined) {
          const melodyNote = scale[melScaleIdx % scale.length];
          if (melodyNote !== undefined) {
            const root = ROOT_NOTES[this.settings.key] || 45;
            this.playMelody(root + melodyNote + 12, time, beatDuration * 1.5);
          }
        }
      }
    }

    // Kick: on beats 1 and 3 (every 4 steps)
    if (step % 4 === 0) {
      this.playKick(time);
    }

    // Hi-hat: on every other 8th note, with open hat on offbeats
    if (step % 2 === 0) {
      const isOpen = (step % 4 === 2) && Math.random() > 0.5;
      this.playHiHat(time, isOpen);
    }
  }

  private advanceStep(): void {
    const beatDuration = 60 / this.settings.bpm;
    this.nextNoteTime += beatDuration / 2; // 8th notes
    this.currentStep = (this.currentStep + 1) % 16;
    
    if (this.currentStep === 0) {
      this.currentChordIndex = (this.currentChordIndex + 1) % this.progression.length;
    }
  }

  start(): void {
    if (this.isPlaying) return;
    if (!this.ctx) return;
    
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    
    this.isPlaying = true;
    this.currentStep = 0;
    this.currentChordIndex = 0;
    this.nextNoteTime = this.ctx.currentTime + 0.05; // Small delay to avoid past scheduling
    this.progression = PROGRESSIONS[Math.floor(Math.random() * PROGRESSIONS.length)];
    
    this.scheduler();
  }

  stop(): void {
    this.isPlaying = false;
    if (this.schedulerTimer !== null) {
      clearTimeout(this.schedulerTimer);
      this.schedulerTimer = null;
    }
  }

  updateSettings(newSettings: Partial<DoomerSettings>): void {
    this.settings = { ...this.settings, ...newSettings };
    
    if (this.dryGain && this.wetGain) {
      this.dryGain.gain.value = 1 - this.settings.reverbMix;
      this.wetGain.gain.value = this.settings.reverbMix;
    }
  }

  getAnalyserData(): Uint8Array {
    if (!this.analyser) return new Uint8Array(128);
    const data = new Uint8Array(this.analyser.frequencyBinCount);
    this.analyser.getByteFrequencyData(data);
    return data;
  }

  getWaveformData(): Uint8Array {
    if (!this.analyser) return new Uint8Array(128);
    const data = new Uint8Array(this.analyser.frequencyBinCount);
    this.analyser.getByteTimeDomainData(data);
    return data;
  }

  getIsPlaying(): boolean {
    return this.isPlaying;
  }

  getCurrentProgression(): string {
    const degreeNames = ['i', 'ii°', 'III', 'IV', 'V', 'VI', 'VII'];
    return this.progression.map(d => degreeNames[d]).join(' → ');
  }

  destroy(): void {
    this.stop();
    if (this.ctx) {
      this.ctx.close();
      this.ctx = null;
    }
  }
}
