import {
  createLibrary,
  defineAction,
  defineComponent,
  defineFunction,
  reactive,
  tagSchemaId,
  useIsStreaming,
  useStateField,
  useTriggerAction,
} from "@openuidev/react-lang";
import React, { useEffect, useRef, useState } from "react";
import { z } from "zod/v4";
import {
  parsePattern16,
  serializePattern16,
  synthEngine,
  type FilterMode,
  type WaveformType,
} from "../audio/SynthEngine";
import { RotaryKnob } from "../components/RotaryKnob";

const actionExpr = z.any();
tagSchemaId(actionExpr, "ActionExpression");

// ─── Custom OpenUI Actions & Functions ───

export const ApplyMutationAction = defineAction({
  name: "ApplyMutation",
  description: "Streams a live OpenUI mergeStatements() musical mutation onto the active rack without stopping playback",
  params: z.object({
    mutationId: z.string(),
    summary: z.string().default("Mutate live rack"),
  }),
});

export const TriggerChordAction = defineAction({
  name: "TriggerChord",
  description: "Immediately voices a polyphonic synth chord on the Web Audio bus",
  params: z.object({
    chord: z.string(),
  }),
});

export const StepDensityFn = defineFunction({
  name: "StepDensity",
  description: "Computes percentage (0..100) of active hits in a 16-step pattern string like 'x...x...x...x...'",
  params: z.object({
    pattern: z.string(),
  }),
  fn: ({ pattern }) => {
    const steps = parsePattern16(pattern, []);
    const active = steps.filter(Boolean).length;
    return Math.round((active / 16) * 100);
  },
});

// ─── Shared Hook for Live Step Playhead ───

function useLiveStep() {
  const [stepState, setStepState] = useState<{ step: number; chordIdx: number }>({
    step: synthEngine.getCurrentStep(),
    chordIdx: synthEngine.getActiveChordIndex(),
  });
  useEffect(() => {
    return synthEngine.subscribeStep((step, chordIdx) => {
      setStepState({ step, chordIdx });
    });
  }, []);
  return stepState;
}

// ─── 1. TransportMaster Module ───

export const TransportMaster = defineComponent({
  name: "TransportMaster",
  description: "Master studio clock, BPM, swing groove, and master output level module",
  props: z.object({
    patchName: z.string(),
    bpm: reactive(z.number()),
    swing: reactive(z.number()),
    masterVol: reactive(z.number()),
  }),
  component: ({ props }) => {
    const bpmField = useStateField("bpm", props.bpm);
    const swingField = useStateField("swing", props.swing);
    const volField = useStateField("masterVol", props.masterVol);
    const { step } = useLiveStep();
    const [playing, setPlaying] = useState<boolean>(() => synthEngine.getState().playing);

    const bpm = Number(bpmField.value ?? 126);
    const swing = Number(swingField.value ?? 0.12);
    const vol = Number(volField.value ?? 0.82);

    useEffect(() => {
      synthEngine.updatePatch({ bpm, swing, masterVolume: vol });
    }, [bpm, swing, vol]);

    useEffect(() => {
      const id = window.setInterval(() => {
        setPlaying(synthEngine.getState().playing);
      }, 150);
      return () => window.clearInterval(id);
    }, []);

    const togglePlay = () => {
      const next = !synthEngine.getState().playing;
      synthEngine.updatePatch({ playing: next });
      setPlaying(next);
    };

    return (
      <section className="rack-module span-4 module-transport">
        <header className="mod-hdr">
          <span className="mod-tag">01 // MASTER CLOCK</span>
          <span className="mod-sub">{props.patchName}</span>
        </header>

        <div className="transport-main-row">
          <button
            type="button"
            className={`hw-transport-btn ${playing ? "is-playing" : ""}`}
            onPointerDown={(e) => {
              e.preventDefault();
              togglePlay();
            }}
          >
            <span className="transport-led" />
            {playing ? "■ STOP CLOCK" : "▶ RUN RACK"}
          </button>

          <div className="led-display-box" aria-label="BPM Readout">
            <span className="led-caption">TEMPO</span>
            <span className="led-digits">{bpm.toFixed(1)}</span>
            <span className="led-unit">BPM</span>
          </div>
        </div>

        <div className="beat-led-strip" aria-hidden="true">
          {Array.from({ length: 16 }).map((_, idx) => (
            <span
              key={idx}
              className={`mini-step-led ${step === idx ? "active" : ""} ${idx % 4 === 0 ? "downbeat" : ""}`}
            />
          ))}
        </div>

        <div className="knob-row-3">
          <RotaryKnob
            label="TEMPO"
            value={bpm}
            min={70}
            max={175}
            step={1}
            accentColor="#ff9f1c"
            onChange={(v) => bpmField.setValue(v)}
          />
          <RotaryKnob
            label="SWING"
            value={Math.round(swing * 100)}
            min={0}
            max={60}
            step={1}
            unit="%"
            accentColor="#2ec4b6"
            onChange={(v) => swingField.setValue(Number((v / 100).toFixed(2)))}
          />
          <RotaryKnob
            label="MASTER"
            value={Math.round(vol * 100)}
            min={0}
            max={100}
            step={1}
            unit="%"
            accentColor="#38bdf8"
            onChange={(v) => volField.setValue(Number((v / 100).toFixed(2)))}
          />
        </div>
      </section>
    );
  },
});

// ─── 2. OscillatorModule (Dual-Oscillator Lead / Acid Synth) ───

const WAVEFORMS: Array<{ id: WaveformType; label: string }> = [
  { id: "sawtooth", label: "SAW" },
  { id: "square", label: "SQR" },
  { id: "triangle", label: "TRI" },
  { id: "sine", label: "SIN" },
];

export const OscillatorModule = defineComponent({
  name: "OscillatorModule",
  description: "Dual-oscillator analog voice with waveform selector, unison detune, sub-octave mix, and envelope decay",
  props: z.object({
    title: z.string(),
    waveform: reactive(z.string()),
    detune: reactive(z.number()),
    subMix: reactive(z.number()),
    decay: reactive(z.number()),
    octave: reactive(z.number()).optional(),
  }),
  component: ({ props }) => {
    const waveField = useStateField("waveform", props.waveform);
    const detuneField = useStateField("detune", props.detune);
    const subField = useStateField("subMix", props.subMix);
    const decayField = useStateField("decay", props.decay);
    const octField = useStateField("octave", props.octave);

    const rawWave = String(waveField.value ?? "sawtooth").toLowerCase();
    const waveform: WaveformType =
      rawWave === "square" || rawWave === "triangle" || rawWave === "sine" ? rawWave : "sawtooth";
    const detune = Number(detuneField.value ?? 14);
    const subMix = Number(subField.value ?? 0.45);
    const decay = Number(decayField.value ?? 0.26);
    const octave = Number(octField.value ?? 0);

    useEffect(() => {
      synthEngine.updatePatch({
        waveform,
        detuneCents: detune,
        subMix,
        noteDecay: decay,
        octaveOffset: octave,
      });
    }, [waveform, detune, subMix, decay, octave]);

    return (
      <section className="rack-module span-4">
        <header className="mod-hdr">
          <span className="mod-tag">02 // VCO VOICE</span>
          <button
            type="button"
            className="mod-audition-btn"
            onPointerDown={(e) => {
              e.preventDefault();
              synthEngine.triggerSynthNote(174.61 * Math.pow(2, octave), undefined, decay, true);
            }}
          >
            ♪ TEST VCO
          </button>
        </header>

        <div className="wave-selector-bar">
          {WAVEFORMS.map((w) => (
            <button
              key={w.id}
              type="button"
              className={`hw-seg-btn ${waveform === w.id ? "active" : ""}`}
              onPointerDown={(e) => {
                e.preventDefault();
                waveField.setValue(w.id);
              }}
            >
              {w.label}
            </button>
          ))}
        </div>

        <div className="knob-row-4">
          <RotaryKnob
            label="UNISON"
            value={detune}
            min={0}
            max={45}
            step={1}
            unit="ct"
            accentColor="#a855f7"
            size={54}
            onChange={(v) => detuneField.setValue(v)}
          />
          <RotaryKnob
            label="SUB OCT"
            value={Math.round(subMix * 100)}
            min={0}
            max={100}
            step={1}
            unit="%"
            accentColor="#38bdf8"
            size={54}
            onChange={(v) => subField.setValue(Number((v / 100).toFixed(2)))}
          />
          <RotaryKnob
            label="DECAY"
            value={decay}
            min={0.08}
            max={0.95}
            step={0.02}
            unit="s"
            accentColor="#2ec4b6"
            size={54}
            onChange={(v) => decayField.setValue(v)}
          />
          <RotaryKnob
            label="OCTAVE"
            value={octave}
            min={-2}
            max={2}
            step={1}
            accentColor="#ff9f1c"
            size={54}
            formatValue={(v) => (v > 0 ? `+${v}` : `${v}`)}
            onChange={(v) => octField.setValue(v)}
          />
        </div>
      </section>
    );
  },
});

// ─── 3. FilterModule (Interactive XY Curve + Resonant Acid Filter) ───

export const FilterModule = defineComponent({
  name: "FilterModule",
  description: "24dB/oct resonant TB-303 style filter with interactive frequency response XY pad",
  props: z.object({
    mode: reactive(z.string()),
    cutoff: reactive(z.number()),
    resonance: reactive(z.number()),
    envMod: reactive(z.number()),
  }),
  component: ({ props }) => {
    const modeField = useStateField("mode", props.mode);
    const cutField = useStateField("cutoff", props.cutoff);
    const resField = useStateField("resonance", props.resonance);
    const envField = useStateField("envMod", props.envMod);

    const rawMode = String(modeField.value ?? "lowpass").toLowerCase();
    const mode: FilterMode =
      rawMode === "bandpass" || rawMode === "highpass" ? rawMode : "lowpass";
    const cutoff = Number(cutField.value ?? 1450);
    const resonance = Number(resField.value ?? 7.5);
    const envMod = Number(envField.value ?? 1850);

    useEffect(() => {
      synthEngine.updatePatch({
        filterType: mode,
        cutoffHz: cutoff,
        resonanceQ: resonance,
        envMod,
      });
    }, [mode, cutoff, resonance, envMod]);

    // Logarithmic cutoff X position (60 Hz .. 12000 Hz)
    const minLog = Math.log10(60);
    const maxLog = Math.log10(12000);
    const normX = Math.max(0.04, Math.min(0.96, (Math.log10(Math.max(60, cutoff)) - minLog) / (maxLog - minLog)));
    const normQ = Math.max(0, Math.min(1, (resonance - 0.5) / 19.5));

    const W = 240;
    const H = 68;
    const cx = normX * W;
    const peakY = H * 0.62 - normQ * (H * 0.48);

    let curvePath = "";
    if (mode === "lowpass") {
      curvePath = `M 0 ${H * 0.62} L ${Math.max(0, cx - 22)} ${H * 0.62} Q ${cx} ${peakY - 12} ${Math.min(W, cx + 18)} ${H * 0.85} L ${Math.min(W, cx + 44)} ${H} L ${W} ${H}`;
    } else if (mode === "highpass") {
      curvePath = `M 0 ${H} L ${Math.max(0, cx - 44)} ${H} L ${Math.max(0, cx - 18)} ${H * 0.85} Q ${cx} ${peakY - 12} ${Math.min(W, cx + 22)} ${H * 0.62} L ${W} ${H * 0.62}`;
    } else {
      curvePath = `M 0 ${H} L ${Math.max(0, cx - 45)} ${H} Q ${cx} ${peakY - 16} ${Math.min(W, cx + 45)} ${H} L ${W} ${H}`;
    }

    const handlePadPointer = (e: React.PointerEvent<SVGSVGElement>) => {
      if (e.buttons !== 1 && e.type !== "pointerdown") return;
      const rect = e.currentTarget.getBoundingClientRect();
      const ux = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      const uy = 1 - Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
      const nextCut = Math.round(Math.pow(10, minLog + ux * (maxLog - minLog)));
      const nextRes = Number((0.5 + uy * 18.5).toFixed(1));
      cutField.setValue(nextCut);
      resField.setValue(nextRes);
    };

    return (
      <section className="rack-module span-4">
        <header className="mod-hdr">
          <span className="mod-tag">03 // VCF RESONATOR</span>
          <div className="mini-mode-pills">
            {(["lowpass", "bandpass", "highpass"] as const).map((m) => (
              <button
                key={m}
                type="button"
                className={`mini-pill ${mode === m ? "active" : ""}`}
                onPointerDown={(e) => {
                  e.preventDefault();
                  modeField.setValue(m);
                }}
              >
                {m === "lowpass" ? "LPF" : m === "bandpass" ? "BPF" : "HPF"}
              </button>
            ))}
          </div>
        </header>

        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="vcf-xy-pad"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            handlePadPointer(e);
          }}
          onPointerMove={handlePadPointer}
        >
          <path d={curvePath} fill="rgba(46, 196, 182, 0.14)" stroke="#2ec4b6" strokeWidth={2.2} />
          <circle cx={cx} cy={Math.max(8, peakY)} r={4.5} fill="#ff9f1c" />
        </svg>

        <div className="knob-row-3">
          <RotaryKnob
            label="CUTOFF"
            value={cutoff}
            min={80}
            max={11000}
            step={20}
            accentColor="#2ec4b6"
            size={54}
            formatValue={(v) => (v >= 1000 ? `${(v / 1000).toFixed(1)}k` : `${Math.round(v)}Hz`)}
            onChange={(v) => cutField.setValue(v)}
          />
          <RotaryKnob
            label="RESO Q"
            value={resonance}
            min={0.5}
            max={19}
            step={0.2}
            accentColor="#ff9f1c"
            size={54}
            onChange={(v) => resField.setValue(v)}
          />
          <RotaryKnob
            label="ENV MOD"
            value={envMod}
            min={0}
            max={4200}
            step={50}
            accentColor="#f43f5e"
            size={54}
            formatValue={(v) => `${Math.round(v / 42)}%`}
            onChange={(v) => envField.setValue(v)}
          />
        </div>
      </section>
    );
  },
});

// ─── 4. DrumSequencer16 (TR-808 / 909 4-Track 16-Step Matrix) ───

export const DrumSequencer16 = defineComponent({
  name: "DrumSequencer16",
  description: "4-channel 16-step TR-808/909 drum machine matrix using compact 16-char pattern strings ('x...x...x...x...')",
  props: z.object({
    kick: reactive(z.string()),
    snare: reactive(z.string()),
    hat: reactive(z.string()),
    clap: reactive(z.string()),
    level: reactive(z.number()).optional(),
  }),
  component: ({ props }) => {
    const kickField = useStateField("kick", props.kick);
    const snareField = useStateField("snare", props.snare);
    const hatField = useStateField("hat", props.hat);
    const clapField = useStateField("clap", props.clap);
    const lvlField = useStateField("level", props.level);
    const { step } = useLiveStep();

    const kickSteps = parsePattern16(kickField.value, synthEngine.getState().kickSteps);
    const snareSteps = parsePattern16(snareField.value, synthEngine.getState().snareSteps);
    const hatSteps = parsePattern16(hatField.value, synthEngine.getState().hatSteps);
    const clapSteps = parsePattern16(clapField.value, synthEngine.getState().clapSteps);
    const drumLevel = Number(lvlField.value ?? 0.84);

    useEffect(() => {
      synthEngine.updatePatch({
        kickSteps,
        snareSteps,
        hatSteps,
        clapSteps,
        drumLevel,
      });
    }, [
      kickField.value,
      snareField.value,
      hatField.value,
      clapField.value,
      drumLevel,
    ]);

    const rows = [
      {
        id: "BD",
        label: "BD 808",
        color: "#ef4444",
        steps: kickSteps,
        set: (next: boolean[]) => kickField.setValue(serializePattern16(next)),
        audition: () => synthEngine.triggerKick(),
      },
      {
        id: "SD",
        label: "SD 909",
        color: "#ff9f1c",
        steps: snareSteps,
        set: (next: boolean[]) => snareField.setValue(serializePattern16(next)),
        audition: () => synthEngine.triggerSnare(),
      },
      {
        id: "CH",
        label: "CH HAT",
        color: "#facc15",
        steps: hatSteps,
        set: (next: boolean[]) => hatField.setValue(serializePattern16(next)),
        audition: () => synthEngine.triggerHat(undefined, false),
      },
      {
        id: "CP",
        label: "CP CLAP",
        color: "#38bdf8",
        steps: clapSteps,
        set: (next: boolean[]) => clapField.setValue(serializePattern16(next)),
        audition: () => synthEngine.triggerClap(),
      },
    ];

    return (
      <section className="rack-module span-7">
        <header className="mod-hdr">
          <span className="mod-tag">04 // RHYTHM MATRIX TR-16</span>
          <span className="mod-sub">CLICK STEPS TO TOGGLE · CLICK LABEL TO AUDITION</span>
        </header>

        <div className="drum-grid-rows">
          {rows.map((row) => (
            <div key={row.id} className="drum-track-row">
              <button
                type="button"
                className="drum-track-trig"
                style={{ borderLeftColor: row.color }}
                onPointerDown={(e) => {
                  e.preventDefault();
                  row.audition();
                }}
              >
                {row.label}
              </button>
              <div className="step-buttons-16">
                {row.steps.map((on, idx) => (
                  <button
                    key={idx}
                    type="button"
                    aria-label={`${row.label} step ${idx + 1}`}
                    className={`hw-step-pad ${on ? "is-on" : ""} ${step === idx ? "is-playhead" : ""} ${Math.floor(idx / 4) % 2 === 1 ? "alt-group" : ""}`}
                    style={on ? ({ "--pad-color": row.color } as React.CSSProperties) : undefined}
                    onPointerDown={(e) => {
                      e.preventDefault();
                      const copy = [...row.steps];
                      copy[idx] = !copy[idx];
                      row.set(copy);
                    }}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>
    );
  },
});

// ─── 5. MelodicSequencer16 (16-Step Bassline / Arp Note Sequencer) ───

const SCALE_CYCLE = ["F2", "Ab2", "Bb2", "C3", "Eb3", "F3", "Db2", "-"];

export const MelodicSequencer16 = defineComponent({
  name: "MelodicSequencer16",
  description: "16-step acid bassline and arpeggiator note sequencer with per-step TB-303 filter accents",
  props: z.object({
    title: z.string(),
    notes: reactive(z.array(z.string())),
    accents: reactive(z.string()).optional(),
    synthLevel: reactive(z.number()).optional(),
  }),
  component: ({ props }) => {
    const notesField = useStateField("notes", props.notes);
    const accField = useStateField("accents", props.accents);
    const lvlField = useStateField("synthLevel", props.synthLevel);
    const { step } = useLiveStep();

    const rawNotes = Array.isArray(notesField.value)
      ? (notesField.value as string[])
      : synthEngine.getState().melodySteps;
    const notes = Array.from({ length: 16 }, (_, i) => String(rawNotes[i] ?? "-"));
    const accentSteps = parsePattern16(accField.value, synthEngine.getState().accentSteps);
    const synthLevel = Number(lvlField.value ?? 0.7);

    useEffect(() => {
      synthEngine.updatePatch({
        melodySteps: notes,
        accentSteps,
        synthLevel,
      });
    }, [JSON.stringify(notes), accField.value, synthLevel]);

    const cycleNoteAt = (idx: number) => {
      const cur = notes[idx] || "-";
      const pos = SCALE_CYCLE.indexOf(cur);
      const nextNote = SCALE_CYCLE[(pos + 1) % SCALE_CYCLE.length];
      const nextArr = [...notes];
      nextArr[idx] = nextNote;
      notesField.setValue(nextArr);
    };

    const toggleAccentAt = (idx: number) => {
      const copy = [...accentSteps];
      copy[idx] = !copy[idx];
      accField.setValue(serializePattern16(copy));
    };

    return (
      <section className="rack-module span-5">
        <header className="mod-hdr">
          <span className="mod-tag">05 // {props.title.toUpperCase()}</span>
          <span className="mod-sub">NOTE + ACCENT (!)</span>
        </header>

        <div className="melodic-grid-16">
          {notes.map((n, idx) => {
            const isRest = n === "-" || n === ".";
            const isAcc = accentSteps[idx];
            return (
              <div key={idx} className={`melodic-cell ${step === idx ? "is-playhead" : ""}`}>
                <button
                  type="button"
                  className={`melodic-note-btn ${!isRest ? "has-note" : ""}`}
                  onPointerDown={(e) => {
                    e.preventDefault();
                    cycleNoteAt(idx);
                  }}
                >
                  {isRest ? "·" : n}
                </button>
                <button
                  type="button"
                  title="Toggle TB-303 Filter Accent"
                  className={`melodic-acc-dot ${isAcc ? "active" : ""}`}
                  onPointerDown={(e) => {
                    e.preventDefault();
                    toggleAccentAt(idx);
                  }}
                >
                  !
                </button>
              </div>
            );
          })}
        </div>
      </section>
    );
  },
});

// ─── 6. ChordPadDeck (4 Backlit Polyphonic Synth Pads) ───

export const ChordPadDeck = defineComponent({
  name: "ChordPadDeck",
  description: "4 velocity-style backlit polyphonic chord pads with automatic bar progression mode",
  props: z.object({
    chords: z.array(z.string()),
    autoPlay: reactive(z.boolean()),
    padLevel: reactive(z.number()),
  }),
  component: ({ props }) => {
    const autoField = useStateField("autoPlay", props.autoPlay);
    const lvlField = useStateField("padLevel", props.padLevel);
    const { chordIdx } = useLiveStep();

    const chords = (props.chords?.length ? props.chords : ["Fm9", "Dbmaj7", "Abmaj7", "Eb6"]).slice(0, 4);
    const autoPlay = Boolean(autoField.value ?? true);
    const padLevel = Number(lvlField.value ?? 0.36);

    useEffect(() => {
      synthEngine.updatePatch({
        chords: chords.map((label) => ({ label })),
        autoChords: autoPlay,
        padLevel,
      });
    }, [JSON.stringify(chords), autoPlay, padLevel]);

    return (
      <section className="rack-module span-4">
        <header className="mod-hdr">
          <span className="mod-tag">06 // POLY CHORD PADS</span>
          <button
            type="button"
            className={`mini-pill ${autoPlay ? "active" : ""}`}
            onPointerDown={(e) => {
              e.preventDefault();
              autoField.setValue(!autoPlay);
            }}
          >
            {autoPlay ? "AUTO BAR: ON" : "MANUAL"}
          </button>
        </header>

        <div className="chord-deck-layout">
          <div className="chord-pads-2x2">
            {chords.map((ch, idx) => (
              <button
                key={`${ch}-${idx}`}
                type="button"
                className={`mpc-chord-pad ${chordIdx === idx ? "is-lit" : ""}`}
                onPointerDown={(e) => {
                  e.preventDefault();
                  synthEngine.triggerChordSymbol(ch, undefined, 1.8, idx);
                }}
              >
                <span className="pad-idx">PAD {idx + 1}</span>
                <span className="pad-chord">{ch}</span>
              </button>
            ))}
          </div>
          <RotaryKnob
            label="PAD MIX"
            value={Math.round(padLevel * 100)}
            min={0}
            max={90}
            step={2}
            unit="%"
            accentColor="#a855f7"
            size={56}
            onChange={(v) => lvlField.setValue(Number((v / 100).toFixed(2)))}
          />
        </div>
      </section>
    );
  },
});

// ─── 7. EffectsUnit (Tape Saturation, Dotted-8th Delay & Shimmer Reverb) ───

export const EffectsUnit = defineComponent({
  name: "EffectsUnit",
  description: "Master studio FX processor with analog tape drive, BPM-synced dotted-eighth delay, and stereo hall reverb",
  props: z.object({
    drive: reactive(z.number()),
    delayMix: reactive(z.number()),
    delayFeedback: reactive(z.number()),
    reverbMix: reactive(z.number()),
  }),
  component: ({ props }) => {
    const driveField = useStateField("drive", props.drive);
    const dMixField = useStateField("delayMix", props.delayMix);
    const dFbField = useStateField("delayFeedback", props.delayFeedback);
    const revField = useStateField("reverbMix", props.reverbMix);

    const drive = Number(driveField.value ?? 0.22);
    const delayMix = Number(dMixField.value ?? 0.28);
    const delayFeedback = Number(dFbField.value ?? 0.38);
    const reverbMix = Number(revField.value ?? 0.32);

    useEffect(() => {
      synthEngine.updatePatch({
        driveAmount: drive,
        delayMix,
        delayFeedback,
        reverbMix,
      });
    }, [drive, delayMix, delayFeedback, reverbMix]);

    return (
      <section className="rack-module span-4">
        <header className="mod-hdr">
          <span className="mod-tag">07 // MASTER FX BUS</span>
          <span className="mod-sub">3/16 SYNC + HALL</span>
        </header>

        <div className="knob-row-4">
          <RotaryKnob
            label="DRIVE"
            value={Math.round(drive * 100)}
            min={0}
            max={95}
            step={2}
            unit="%"
            accentColor="#f43f5e"
            size={54}
            onChange={(v) => driveField.setValue(Number((v / 100).toFixed(2)))}
          />
          <RotaryKnob
            label="DELAY"
            value={Math.round(delayMix * 100)}
            min={0}
            max={75}
            step={2}
            unit="%"
            accentColor="#38bdf8"
            size={54}
            onChange={(v) => dMixField.setValue(Number((v / 100).toFixed(2)))}
          />
          <RotaryKnob
            label="FEEDBK"
            value={Math.round(delayFeedback * 100)}
            min={0}
            max={78}
            step={2}
            unit="%"
            accentColor="#2ec4b6"
            size={54}
            onChange={(v) => dFbField.setValue(Number((v / 100).toFixed(2)))}
          />
          <RotaryKnob
            label="REVERB"
            value={Math.round(reverbMix * 100)}
            min={0}
            max={85}
            step={2}
            unit="%"
            accentColor="#a855f7"
            size={54}
            onChange={(v) => revField.setValue(Number((v / 100).toFixed(2)))}
          />
        </div>
      </section>
    );
  },
});

// ─── 8. SpectrumScope (60 FPS Web Audio FFT + Oscilloscope CRT) ───

export const SpectrumScope = defineComponent({
  name: "SpectrumScope",
  description: "Real-time 60 FPS Web Audio FFT 32-band spectrum analyzer and phosphor oscilloscope",
  props: z.object({
    title: z.string(),
    densityMetric: z.number().optional(),
  }),
  component: ({ props }) => {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);

    useEffect(() => {
      let raf = 0;
      const wave = new Uint8Array(new ArrayBuffer(512));
      const freq = new Uint8Array(new ArrayBuffer(256));

      const draw = () => {
        raf = requestAnimationFrame(draw);
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        const w = canvas.width;
        const h = canvas.height;
        ctx.fillStyle = "#070a0f";
        ctx.fillRect(0, 0, w, h);

        // Subtle CRT graticule lines
        ctx.strokeStyle = "rgba(46, 196, 182, 0.09)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, h / 2);
        ctx.lineTo(w, h / 2);
        ctx.stroke();

        const hasSpec = synthEngine.readSpectrum(freq);
        const hasWave = synthEngine.readWaveform(wave);

        if (hasSpec) {
          const bars = 28;
          const barW = (w - (bars - 1) * 3) / bars;
          for (let i = 0; i < bars; i++) {
            const val = freq[Math.floor(i * 3.5)] / 255;
            const bh = Math.max(2, val * (h * 0.84));
            const grad = ctx.createLinearGradient(0, h, 0, h - bh);
            grad.addColorStop(0, "rgba(46, 196, 182, 0.55)");
            grad.addColorStop(0.7, "rgba(56, 189, 248, 0.7)");
            grad.addColorStop(1, "rgba(255, 159, 28, 0.92)");
            ctx.fillStyle = grad;
            ctx.fillRect(i * (barW + 3), h - bh, barW, bh);
          }
        }

        if (hasWave) {
          ctx.beginPath();
          ctx.strokeStyle = "#5eead4";
          ctx.lineWidth = 2;
          for (let i = 0; i < wave.length; i++) {
            const x = (i / (wave.length - 1)) * w;
            const y = (wave[i] / 255) * h;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
      };

      raf = requestAnimationFrame(draw);
      return () => cancelAnimationFrame(raf);
    }, []);

    return (
      <section className="rack-module span-4">
        <header className="mod-hdr">
          <span className="mod-tag">08 // {props.title.toUpperCase()}</span>
          {props.densityMetric !== undefined && (
            <span className="mod-sub">GROOVE {props.densityMetric}%</span>
          )}
        </header>
        <canvas ref={canvasRef} width={320} height={108} className="crt-scope-canvas" />
      </section>
    );
  },
});

// ─── 9. MutationStrip & Performance Macro Buttons ───

export const MacroButton = defineComponent({
  name: "MacroButton",
  description: "Hardware performance macro button that triggers an OpenUI Action (such as @ApplyMutation or @TriggerChord)",
  props: z.object({
    label: z.string(),
    subtitle: z.string().optional(),
    variant: z.enum(["acid", "rave", "dub", "lift"]).default("acid"),
    action: actionExpr,
  }),
  component: ({ props }) => {
    const trigger = useTriggerAction();
    return (
      <button
        type="button"
        className={`hw-macro-btn macro-${props.variant}`}
        onPointerDown={(e) => {
          e.preventDefault();
          void trigger(props.label, undefined, props.action);
        }}
      >
        <span className="macro-title">{props.label}</span>
        {props.subtitle && <span className="macro-sub">{props.subtitle}</span>}
      </button>
    );
  },
});

export const MutationStrip = defineComponent({
  name: "MutationStrip",
  description: "Live performance strip of zero-chat OpenUI mergeStatements() musical mutations",
  props: z.object({
    title: z.string(),
    macros: z.array(MacroButton.ref),
  }),
  component: ({ props, renderNode }) => (
    <section className="rack-module span-12 mutation-strip">
      <header className="mod-hdr">
        <span className="mod-tag">09 // {props.title.toUpperCase()} — LIVE OPENUI mergeStatements() MORPHING</span>
        <span className="mod-sub">ZERO-CHAT PERFORMANCE MACROS · MUTATES LIVE AST MID-BEAT</span>
      </header>
      <div className="macro-btn-grid">{renderNode(props.macros)}</div>
    </section>
  ),
});

// ─── 10. Root SynthRack Chassis ───

export const SynthRack = defineComponent({
  name: "SynthRack",
  description: "Root modular synthesizer Eurorack chassis containing real-time Web Audio modules",
  props: z.object({
    title: z.string(),
    genreTag: z.string(),
    keySignature: z.string(),
    modules: z.array(
      z.union([
        TransportMaster.ref,
        OscillatorModule.ref,
        FilterModule.ref,
        DrumSequencer16.ref,
        MelodicSequencer16.ref,
        ChordPadDeck.ref,
        EffectsUnit.ref,
        SpectrumScope.ref,
        MutationStrip.ref,
      ]),
    ),
  }),
  component: ({ props, renderNode }) => {
    const isStreaming = useIsStreaming();
    return (
      <div className="eurorack-chassis">
        <div className="chassis-header">
          <div className="chassis-title-group">
            <span className="screw-bolt" />
            <div>
              <div className="chassis-eyebrow">OPENUI LANG 1.0 MODULAR DSP WORKSTATION</div>
              <h2 className="chassis-title">{props.title}</h2>
            </div>
          </div>
          <div className="chassis-badges">
            <span className="hw-badge key-badge">KEY: {props.keySignature}</span>
            <span className="hw-badge genre-badge">{props.genreTag}</span>
            <span className={`hw-badge status-badge ${isStreaming ? "streaming" : "locked"}`}>
              <i className="status-dot" />
              {isStreaming ? "STREAMING MODULES..." : "DSP SYNC LOCKED"}
            </span>
            <span className="screw-bolt" />
          </div>
        </div>
        <div className="rack-bay-grid">{renderNode(props.modules)}</div>
      </div>
    );
  },
});

export const synthRackLibrary = createLibrary({
  root: "SynthRack",
  components: [
    SynthRack,
    TransportMaster,
    OscillatorModule,
    FilterModule,
    DrumSequencer16,
    MelodicSequencer16,
    ChordPadDeck,
    EffectsUnit,
    SpectrumScope,
    MutationStrip,
    MacroButton,
  ],
  actions: [ApplyMutationAction, TriggerChordAction],
  functions: [StepDensityFn],
});

export function buildSynthSystemPrompt(): string {
  return synthRackLibrary.prompt({
    bindings: true,
    editMode: true,
    additionalRules: [
      "You are OpenUI SynthRack, an AI modular synthesizer architect that NEVER replies with prose — ONLY valid OpenUI Lang 1.0.",
      "Always declare reactive $variables at the top ($bpm, $swing, $vol, $wave, $detune, $sub, $decay, $oct, $fmode, $cutoff, $reso, $envmod, $kick, $snare, $hat, $clap, $notes, $accents, $autochord, $padlvl, $drive, $dlmix, $dlfb, $revmix) so every hardware knob and 16-step pad stays two-way bound.",
      "Drum patterns ($kick, $snare, $hat, $clap, $accents) MUST be 16-character strings of 'x' (hit) and '.' (rest), e.g. \"x...x...x...x...\".",
      "$notes MUST be a 16-element array of scientific pitch strings like [\"F2\", \"-\", \"Ab2\", \"C3\", ...] using '-' for rests.",
      "Always include TransportMaster, OscillatorModule, FilterModule, DrumSequencer16, MelodicSequencer16, ChordPadDeck, EffectsUnit, SpectrumScope, and MutationStrip inside SynthRack.",
    ],
  });
}
