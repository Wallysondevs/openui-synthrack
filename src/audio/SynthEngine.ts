// Pure Web Audio API Modular Synthesizer, 808/909 Drum Machine, Polyphonic Chord Voicer & FFT Engine
// Zero external audio dependencies — 100% real-time procedural synthesis.

export type WaveformType = "sawtooth" | "square" | "triangle" | "sine";
export type FilterMode = "lowpass" | "bandpass" | "highpass";

export interface SynthPatchState {
  playing: boolean;
  bpm: number;
  swing: number; // 0..0.65
  masterVolume: number; // 0..1

  // Lead / Bass Synth Voice
  waveform: WaveformType;
  detuneCents: number; // 0..50
  subMix: number; // 0..1
  synthLevel: number; // 0..1
  noteDecay: number; // 0.08..1.2
  octaveOffset: number; // -2..2

  // Resonant Filter + Filter Envelope
  filterType: FilterMode;
  cutoffHz: number; // 60..12000
  resonanceQ: number; // 0.5..20
  envMod: number; // 0..4500 Hz envelope sweep

  // 16-Step Melodic Sequencer (note names like "F2", "C3", "-" for rest)
  melodySteps: string[];
  accentSteps: boolean[];

  // 4-Track 16-Step Drum Machine
  kickSteps: boolean[];
  snareSteps: boolean[];
  hatSteps: boolean[];
  clapSteps: boolean[];
  drumLevel: number;

  // Polyphonic Chord Deck
  chords: Array<{ label: string; notes?: string[] }>;
  autoChords: boolean;
  padLevel: number;

  // Master Effects Bus
  delayMix: number; // 0..0.75
  delayFeedback: number; // 0..0.78
  reverbMix: number; // 0..0.85
  driveAmount: number; // 0..1
}

export const DEFAULT_PATCH_STATE: SynthPatchState = {
  playing: false,
  bpm: 126,
  swing: 0.12,
  masterVolume: 0.82,
  waveform: "sawtooth",
  detuneCents: 14,
  subMix: 0.45,
  synthLevel: 0.68,
  noteDecay: 0.26,
  octaveOffset: 0,
  filterType: "lowpass",
  cutoffHz: 1450,
  resonanceQ: 7.5,
  envMod: 1850,
  melodySteps: [
    "F2", "-", "F2", "Ab2", "C3", "-", "F2", "Eb3",
    "Db2", "-", "Db2", "F2", "Ab2", "C3", "Bb2", "C3",
  ],
  accentSteps: [
    true, false, false, true, true, false, false, true,
    true, false, false, false, true, false, true, false,
  ],
  kickSteps: [
    true, false, false, false, true, false, false, false,
    true, false, false, false, true, false, false, false,
  ],
  snareSteps: [
    false, false, false, false, true, false, false, false,
    false, false, false, false, true, false, false, false,
  ],
  hatSteps: [
    false, false, true, false, false, false, true, false,
    false, false, true, false, false, false, true, true,
  ],
  clapSteps: [
    false, false, false, false, true, false, false, false,
    false, false, false, false, true, false, false, true,
  ],
  drumLevel: 0.82,
  chords: [
    { label: "Fm9" },
    { label: "Dbmaj7" },
    { label: "Abmaj7" },
    { label: "Eb6" },
  ],
  autoChords: true,
  padLevel: 0.36,
  delayMix: 0.28,
  delayFeedback: 0.38,
  reverbMix: 0.32,
  driveAmount: 0.22,
};

const NOTE_SEMITONES: Record<string, number> = {
  C: 0, "C#": 1, Db: 1,
  D: 2, "D#": 3, Eb: 3,
  E: 4,
  F: 5, "F#": 6, Gb: 6,
  G: 7, "G#": 8, Ab: 8,
  A: 9, "A#": 10, Bb: 10,
  B: 11,
};

export function noteToFreq(note: string, octaveShift = 0): number | null {
  if (!note || note === "-" || note === "." || note === "REST") return null;
  const m = note.trim().match(/^([A-Ga-g])([#b]?)(-?\d)$/);
  if (!m) return null;
  const key = m[1].toUpperCase() + (m[2] || "");
  const semi = NOTE_SEMITONES[key];
  if (semi === undefined) return null;
  const oct = parseInt(m[3], 10) + octaveShift;
  const midi = (oct + 1) * 12 + semi;
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/** Voice any chord symbol ("Fm9", "Dbmaj7", "C7", "G#m7", "Asus4", etc.) into warm 4-note frequencies */
export function chordSymbolToFreqs(symbol: string): number[] {
  const clean = (symbol || "Cm7").trim();
  const m = clean.match(/^([A-Ga-g])([#b]?)(.*)$/);
  if (!m) return [261.63, 311.13, 392.0, 466.16];
  const rootName = m[1].toUpperCase() + (m[2] || "");
  const qual = (m[3] || "").toLowerCase();
  const rootSemi = NOTE_SEMITONES[rootName] ?? 0;
  const baseMidi = 48 + rootSemi; // C3..B3 warm pad register

  let intervals = [0, 4, 7, 11]; // maj7 default
  if (qual.includes("m9")) intervals = [0, 3, 7, 10, 14];
  else if (qual.includes("maj9")) intervals = [0, 4, 7, 11, 14];
  else if (qual.includes("maj7")) intervals = [0, 4, 7, 11];
  else if (qual.includes("m7") || qual === "min7") intervals = [0, 3, 7, 10];
  else if (qual.includes("dim")) intervals = [0, 3, 6, 9];
  else if (qual.includes("sus4")) intervals = [0, 5, 7, 10];
  else if (qual.includes("sus2")) intervals = [0, 2, 7, 14];
  else if (qual.includes("6")) intervals = [0, 4, 7, 9, 14];
  else if (qual.includes("9")) intervals = [0, 4, 7, 10, 14];
  else if (qual.includes("7")) intervals = [0, 4, 7, 10];
  else if (qual.startsWith("m") && !qual.startsWith("maj")) intervals = [0, 3, 7, 12];
  else intervals = [0, 4, 7, 12];

  return intervals.map((iv) => 440 * Math.pow(2, (baseMidi + iv - 69) / 12));
}

export function parsePattern16(input: unknown, fallback: boolean[]): boolean[] {
  if (Array.isArray(input)) {
    const out = input.slice(0, 16).map((v) => Boolean(v));
    while (out.length < 16) out.push(false);
    return out;
  }
  if (typeof input === "string") {
    const chars = input.replace(/\s+/g, "").split("");
    if (chars.length > 0) {
      const out = chars.slice(0, 16).map((c) => c === "x" || c === "X" || c === "1" || c === "*");
      while (out.length < 16) out.push(false);
      return out;
    }
  }
  return [...fallback];
}

export function serializePattern16(steps: boolean[]): string {
  return steps.slice(0, 16).map((on) => (on ? "x" : ".")).join("");
}

type StepListener = (step: number, activeChordIdx: number) => void;

class ModularSynthEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private analyser: AnalyserNode | null = null;
  private filterNode: BiquadFilterNode | null = null;
  private driveNode: WaveShaperNode | null = null;
  private delayNode: DelayNode | null = null;
  private delayFeedbackGain: GainNode | null = null;
  private delayWetGain: GainNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private reverbWetGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private streamDest: MediaStreamAudioDestinationNode | null = null;
  private mediaRecorder: MediaRecorder | null = null;
  private recordedChunks: Blob[] = [];

  private state: SynthPatchState = { ...DEFAULT_PATCH_STATE };
  private stepListeners = new Set<StepListener>();

  private schedulerTimer: number | null = null;
  private currentStep = 0;
  private barCounter = 0;
  private activeChordIdx = 0;
  private nextNoteTime = 0;
  private uiStep = -1;

  public getState(): SynthPatchState {
    return this.state;
  }

  public getCurrentStep(): number {
    return this.uiStep;
  }

  public getActiveChordIndex(): number {
    return this.activeChordIdx;
  }

  public subscribeStep(fn: StepListener): () => void {
    this.stepListeners.add(fn);
    return () => this.stepListeners.delete(fn);
  }

  private emitStep(step: number, chordIdx: number): void {
    this.uiStep = step;
    this.stepListeners.forEach((fn) => fn(step, chordIdx));
  }

  public ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx({ latencyHint: "interactive" });
      this.setupGraph(this.ctx);
    }
    if (this.ctx.state === "suspended") {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private makeDriveCurve(amount: number): Float32Array<ArrayBuffer> {
    const k = Math.max(0.01, amount) * 38;
    const n = 1024;
    const curve = new Float32Array(new ArrayBuffer(n * 4));
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / n - 1;
      curve[i] = ((1 + k) * x) / (1 + k * Math.abs(x));
    }
    return curve;
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const len = ctx.sampleRate * 1.5;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  private createImpulseBuffer(ctx: AudioContext, seconds = 2.1, decay = 2.8): AudioBuffer {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        const env = Math.pow(1 - i / len, decay);
        d[i] = (Math.random() * 2 - 1) * env * 0.55;
      }
    }
    return buf;
  }

  private setupGraph(ctx: AudioContext): void {
    this.noiseBuffer = this.createNoiseBuffer(ctx);

    this.filterNode = ctx.createBiquadFilter();
    this.filterNode.type = this.state.filterType;
    this.filterNode.frequency.value = this.state.cutoffHz;
    this.filterNode.Q.value = this.state.resonanceQ;

    this.driveNode = ctx.createWaveShaper();
    this.driveNode.curve = this.makeDriveCurve(this.state.driveAmount);
    this.driveNode.oversample = "2x";

    this.delayNode = ctx.createDelay(2.0);
    this.delayNode.delayTime.value = (60 / this.state.bpm) * 0.75; // Dotted 8th
    this.delayFeedbackGain = ctx.createGain();
    this.delayFeedbackGain.gain.value = this.state.delayFeedback;
    this.delayWetGain = ctx.createGain();
    this.delayWetGain.gain.value = this.state.delayMix;

    this.reverbNode = ctx.createConvolver();
    this.reverbNode.buffer = this.createImpulseBuffer(ctx);
    this.reverbWetGain = ctx.createGain();
    this.reverbWetGain.gain.value = this.state.reverbMix;

    this.compressor = ctx.createDynamicsCompressor();
    this.compressor.threshold.value = -14;
    this.compressor.knee.value = 12;
    this.compressor.ratio.value = 4;
    this.compressor.attack.value = 0.004;
    this.compressor.release.value = 0.16;

    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = this.state.masterVolume;

    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 2048;
    this.analyser.smoothingTimeConstant = 0.82;

    this.streamDest = ctx.createMediaStreamDestination();

    // Synth Filter -> Drive -> Dry + Delay + Reverb -> Compressor -> Master -> Analyser -> Out
    this.filterNode.connect(this.driveNode);
    this.driveNode.connect(this.compressor);

    this.driveNode.connect(this.delayNode);
    this.delayNode.connect(this.delayFeedbackGain);
    this.delayFeedbackGain.connect(this.delayNode);
    this.delayNode.connect(this.delayWetGain);
    this.delayWetGain.connect(this.compressor);

    this.driveNode.connect(this.reverbNode);
    this.reverbNode.connect(this.reverbWetGain);
    this.reverbWetGain.connect(this.compressor);

    this.compressor.connect(this.masterGain);
    this.masterGain.connect(this.analyser);
    this.analyser.connect(ctx.destination);
    this.masterGain.connect(this.streamDest);
  }

  public updatePatch(partial: Partial<SynthPatchState>): void {
    const prevPlaying = this.state.playing;
    const prevDrive = this.state.driveAmount;
    this.state = { ...this.state, ...partial };

    if (this.ctx && this.filterNode && this.masterGain && this.delayNode && this.delayFeedbackGain && this.delayWetGain && this.reverbWetGain && this.driveNode) {
      const now = this.ctx.currentTime;
      this.filterNode.type = this.state.filterType;
      this.filterNode.frequency.setTargetAtTime(
        Math.max(50, Math.min(14000, this.state.cutoffHz)),
        now,
        0.025,
      );
      this.filterNode.Q.setTargetAtTime(
        Math.max(0.4, Math.min(22, this.state.resonanceQ)),
        now,
        0.025,
      );
      this.masterGain.gain.setTargetAtTime(
        Math.max(0, Math.min(1.0, this.state.masterVolume)),
        now,
        0.02,
      );
      const dotted8th = Math.min(1.8, (60 / Math.max(50, this.state.bpm)) * 0.75);
      this.delayNode.delayTime.setTargetAtTime(dotted8th, now, 0.04);
      this.delayFeedbackGain.gain.setTargetAtTime(
        Math.max(0, Math.min(0.82, this.state.delayFeedback)),
        now,
        0.03,
      );
      this.delayWetGain.gain.setTargetAtTime(
        Math.max(0, Math.min(0.85, this.state.delayMix)),
        now,
        0.03,
      );
      this.reverbWetGain.gain.setTargetAtTime(
        Math.max(0, Math.min(0.9, this.state.reverbMix)),
        now,
        0.03,
      );
      if (Math.abs(prevDrive - this.state.driveAmount) > 0.01) {
        this.driveNode.curve = this.makeDriveCurve(this.state.driveAmount);
      }
    }

    if (partial.playing !== undefined && partial.playing !== prevPlaying) {
      if (partial.playing) this.start();
      else this.stop();
    }
  }

  public start(): void {
    const ctx = this.ensureContext();
    this.state.playing = true;
    if (this.schedulerTimer !== null) return;
    this.currentStep = 0;
    this.barCounter = 0;
    this.nextNoteTime = ctx.currentTime + 0.04;
    this.schedulerTimer = window.setInterval(() => this.schedulerTick(), 25);
  }

  public stop(): void {
    this.state.playing = false;
    if (this.schedulerTimer !== null) {
      window.clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
    this.emitStep(-1, this.activeChordIdx);
  }

  private schedulerTick(): void {
    if (!this.ctx || !this.state.playing) return;
    const scheduleAhead = 0.1;
    while (this.nextNoteTime < this.ctx.currentTime + scheduleAhead) {
      const step = this.currentStep;
      const stepDur = 60 / Math.max(50, Math.min(200, this.state.bpm)) / 4;
      const swingOffset = step % 2 === 1 ? stepDur * Math.max(0, Math.min(0.65, this.state.swing)) : 0;
      const trigTime = this.nextNoteTime + swingOffset;

      this.scheduleStepVoices(step, trigTime, stepDur);

      const delayMs = Math.max(0, (trigTime - this.ctx.currentTime) * 1000);
      const chordSnap = this.activeChordIdx;
      window.setTimeout(() => {
        if (this.state.playing) this.emitStep(step, chordSnap);
      }, delayMs);

      this.nextNoteTime += stepDur;
      this.currentStep = (this.currentStep + 1) % 16;
      if (this.currentStep === 0) {
        this.barCounter += 1;
      }
    }
  }

  private scheduleStepVoices(step: number, time: number, stepDur: number): void {
    // 1. Drums (bypass resonant synth filter, go straight to compressor + reverb tap)
    if (this.state.kickSteps[step]) this.triggerKick(time);
    if (this.state.snareSteps[step]) this.triggerSnare(time);
    if (this.state.hatSteps[step]) this.triggerHat(time, step % 4 === 2);
    if (this.state.clapSteps[step]) this.triggerClap(time);

    // 2. Melodic Bass / Lead Voice
    const note = this.state.melodySteps[step];
    const freq = noteToFreq(note, this.state.octaveOffset);
    if (freq) {
      const accented = Boolean(this.state.accentSteps[step]);
      this.triggerSynthNote(freq, time, Math.max(0.07, this.state.noteDecay), accented);
    }

    // 3. Auto Chord Pad Progression on Step 0 of each bar
    if (step === 0 && this.state.autoChords && this.state.chords.length > 0) {
      this.activeChordIdx = this.barCounter % this.state.chords.length;
      const chord = this.state.chords[this.activeChordIdx];
      if (chord) {
        this.triggerChordSymbol(chord.label, time, stepDur * 14.5);
      }
    }
  }

  public triggerKick(time?: number): void {
    const ctx = this.ensureContext();
    if (!this.compressor) return;
    const t = time ?? ctx.currentTime;
    const lvl = this.state.drumLevel;
    if (lvl <= 0.01) return;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(156, t);
    osc.frequency.exponentialRampToValueAtTime(48, t + 0.055);
    osc.frequency.exponentialRampToValueAtTime(36, t + 0.34);

    gain.gain.setValueAtTime(0.95 * lvl, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.38);

    // Punchy click transient
    const clickOsc = ctx.createOscillator();
    const clickGain = ctx.createGain();
    clickOsc.type = "triangle";
    clickOsc.frequency.setValueAtTime(720, t);
    clickOsc.frequency.exponentialRampToValueAtTime(90, t + 0.016);
    clickGain.gain.setValueAtTime(0.32 * lvl, t);
    clickGain.gain.exponentialRampToValueAtTime(0.001, t + 0.018);

    osc.connect(gain);
    gain.connect(this.compressor);
    clickOsc.connect(clickGain);
    clickGain.connect(this.compressor);

    osc.start(t);
    osc.stop(t + 0.4);
    clickOsc.start(t);
    clickOsc.stop(t + 0.022);
  }

  public triggerSnare(time?: number): void {
    const ctx = this.ensureContext();
    if (!this.compressor || !this.noiseBuffer) return;
    const t = time ?? ctx.currentTime;
    const lvl = this.state.drumLevel;
    if (lvl <= 0.01) return;

    // Noise wire burst
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = "highpass";
    bp.frequency.setValueAtTime(1150, t);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.55 * lvl, t);
    nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.19);
    noise.connect(bp);
    bp.connect(nGain);
    nGain.connect(this.compressor);
    if (this.reverbNode) nGain.connect(this.reverbNode);

    // Body tone
    const body = ctx.createOscillator();
    body.type = "triangle";
    body.frequency.setValueAtTime(210, t);
    body.frequency.exponentialRampToValueAtTime(125, t + 0.08);
    const bGain = ctx.createGain();
    bGain.gain.setValueAtTime(0.45 * lvl, t);
    bGain.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
    body.connect(bGain);
    bGain.connect(this.compressor);

    noise.start(t);
    noise.stop(t + 0.21);
    body.start(t);
    body.stop(t + 0.12);
  }

  public triggerHat(time?: number, open = false): void {
    const ctx = this.ensureContext();
    if (!this.compressor || !this.noiseBuffer) return;
    const t = time ?? ctx.currentTime;
    const lvl = this.state.drumLevel;
    if (lvl <= 0.01) return;

    const dur = open ? 0.16 : 0.055;
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.setValueAtTime(7200, t);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime((open ? 0.34 : 0.26) * lvl, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);

    noise.connect(hp);
    hp.connect(gain);
    gain.connect(this.compressor);
    noise.start(t);
    noise.stop(t + dur + 0.01);
  }

  public triggerClap(time?: number): void {
    const ctx = this.ensureContext();
    if (!this.compressor || !this.noiseBuffer) return;
    const t = time ?? ctx.currentTime;
    const lvl = this.state.drumLevel;
    if (lvl <= 0.01) return;

    [0, 0.011, 0.022].forEach((offset, idx) => {
      const n = ctx.createBufferSource();
      n.buffer = this.noiseBuffer!;
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = 1350;
      bp.Q.value = 2.2;
      const g = ctx.createGain();
      const tail = idx === 2 ? 0.16 : 0.025;
      g.gain.setValueAtTime(0.36 * lvl, t + offset);
      g.gain.exponentialRampToValueAtTime(0.001, t + offset + tail);
      n.connect(bp);
      bp.connect(g);
      g.connect(this.compressor!);
      if (idx === 2 && this.reverbNode) g.connect(this.reverbNode);
      n.start(t + offset);
      n.stop(t + offset + tail + 0.01);
    });
  }

  public triggerSynthNote(freq: number, time?: number, decay = 0.26, accent = false): void {
    const ctx = this.ensureContext();
    if (!this.filterNode) return;
    const t = time ?? ctx.currentTime;
    const lvl = this.state.synthLevel * (accent ? 1.25 : 0.88);
    if (lvl <= 0.01) return;

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const subOsc = ctx.createOscillator();

    osc1.type = this.state.waveform;
    osc2.type = this.state.waveform;
    subOsc.type = "square";

    osc1.frequency.setValueAtTime(freq, t);
    osc2.frequency.setValueAtTime(freq, t);
    osc1.detune.setValueAtTime(-this.state.detuneCents, t);
    osc2.detune.setValueAtTime(this.state.detuneCents, t);
    subOsc.frequency.setValueAtTime(freq * 0.5, t);

    const voiceGain = ctx.createGain();
    voiceGain.gain.setValueAtTime(0.001, t);
    voiceGain.gain.linearRampToValueAtTime(0.32 * lvl, t + 0.006);
    voiceGain.gain.exponentialRampToValueAtTime(0.001, t + decay);

    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(this.state.subMix * 0.24 * lvl, t);
    subGain.gain.exponentialRampToValueAtTime(0.001, t + decay);

    // Per-note Acid Filter Envelope Sweep!
    const baseCut = Math.max(60, Math.min(12000, this.state.cutoffHz));
    const modPeak = Math.min(14500, baseCut + this.state.envMod * (accent ? 1.45 : 0.9));
    this.filterNode.frequency.cancelScheduledValues(t);
    this.filterNode.frequency.setValueAtTime(modPeak, t);
    this.filterNode.frequency.exponentialRampToValueAtTime(baseCut, t + Math.min(decay * 0.85, 0.24));

    osc1.connect(voiceGain);
    osc2.connect(voiceGain);
    subOsc.connect(subGain);
    voiceGain.connect(this.filterNode);
    subGain.connect(this.filterNode);

    osc1.start(t);
    osc2.start(t);
    subOsc.start(t);
    const stopAt = t + decay + 0.02;
    osc1.stop(stopAt);
    osc2.stop(stopAt);
    subOsc.stop(stopAt);
  }

  public triggerChordSymbol(symbol: string, time?: number, duration = 1.6, manualIndex?: number): void {
    const ctx = this.ensureContext();
    if (!this.compressor) return;
    if (manualIndex !== undefined) {
      this.activeChordIdx = manualIndex;
      this.emitStep(this.uiStep, manualIndex);
    }
    const t = time ?? ctx.currentTime;
    const lvl = this.state.padLevel;
    if (lvl <= 0.01) return;

    const freqs = chordSymbolToFreqs(symbol);
    const padFilter = ctx.createBiquadFilter();
    padFilter.type = "lowpass";
    padFilter.frequency.setValueAtTime(Math.min(4800, this.state.cutoffHz * 1.4 + 650), t);

    const padEnv = ctx.createGain();
    padEnv.gain.setValueAtTime(0.001, t);
    padEnv.gain.linearRampToValueAtTime((0.28 * lvl) / Math.max(1, freqs.length * 0.45), t + 0.09);
    padEnv.gain.exponentialRampToValueAtTime(0.001, t + duration);

    padFilter.connect(padEnv);
    padEnv.connect(this.compressor);
    if (this.reverbNode) padEnv.connect(this.reverbNode);
    if (this.delayNode) padEnv.connect(this.delayNode);

    freqs.forEach((f, idx) => {
      const o1 = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      o1.type = idx % 2 === 0 ? "sawtooth" : "triangle";
      o2.type = "sawtooth";
      o1.frequency.setValueAtTime(f, t);
      o2.frequency.setValueAtTime(f, t);
      o1.detune.value = -9;
      o2.detune.value = 9;
      o1.connect(padFilter);
      o2.connect(padFilter);
      o1.start(t);
      o2.start(t);
      o1.stop(t + duration + 0.04);
      o2.stop(t + duration + 0.04);
    });
  }

  public readWaveform(target: Uint8Array<ArrayBuffer>): boolean {
    if (!this.analyser) return false;
    this.analyser.getByteTimeDomainData(target);
    return true;
  }

  public readSpectrum(target: Uint8Array<ArrayBuffer>): boolean {
    if (!this.analyser) return false;
    this.analyser.getByteFrequencyData(target);
    return true;
  }

  public startRecording(): boolean {
    this.ensureContext();
    if (!this.streamDest || typeof MediaRecorder === "undefined") return false;
    this.recordedChunks = [];
    this.mediaRecorder = new MediaRecorder(this.streamDest.stream);
    this.mediaRecorder.ondataavailable = (ev) => {
      if (ev.data.size > 0) this.recordedChunks.push(ev.data);
    };
    this.mediaRecorder.start();
    return true;
  }

  public stopRecording(): Promise<Blob | null> {
    return new Promise((resolve) => {
      if (!this.mediaRecorder || this.mediaRecorder.state === "inactive") {
        resolve(null);
        return;
      }
      this.mediaRecorder.onstop = () => {
        const blob = new Blob(this.recordedChunks, { type: this.mediaRecorder?.mimeType || "audio/webm" });
        resolve(blob);
      };
      this.mediaRecorder.stop();
    });
  }
}

export const synthEngine = new ModularSynthEngine();
if (typeof window !== "undefined") {
  (window as unknown as Record<string, unknown>).__synthEngine = synthEngine;
}

