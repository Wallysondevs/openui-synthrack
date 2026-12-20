# OpenUI SynthRack (`SR-01`)

**Zero-Chat Generative Modular Synthesizer & 16-Step Hardware Groovebox Powered by OpenUI Lang 1.0 + Real-Time Web Audio DSP**

**Live Interactive Studio:** [https://wallysondevs.github.io/openui-synthrack/](https://wallysondevs.github.io/openui-synthrack/) · **1080p Live Audio Demo Video:** [Watch Showcase MP4](https://github.com/Wallysondevs/openui-synthrack/releases/tag/v1.0.0)

Built for the **OpenUI "Burn the Chat" Buildathon — Track 03: Wildcard ("Playing with Fire")**.

Instead of dropping text or forms into a chat window, **OpenUI SynthRack** turns **OpenUI Lang 1.0** (`@openuidev/react-lang`) into a **live modular synthesizer patching language**. Describe any musical genre, tempo, or mood — or load a ROM cartridge — and watch AI stream Eurorack hardware modules (`TransportMaster`, `OscillatorModule`, `FilterModule`, `DrumSequencer16`, `MelodicSequencer16`, `ChordPadDeck`, `EffectsUnit`, `SpectrumScope`, `MutationStrip`) that **audibly wire up and start playing synthesized music mid-stream** at 60 FPS!

![OpenUI SynthRack SR-01 Live Eurorack Workstation](public/og-banner.jpg)

---

## Why It Fits "Playing with Fire" (Wildcard)

1. **You Literally Hear the AST Stream In**:
   - Powered by a sample-accurate lookahead **Web Audio API** DSP engine (`src/audio/SynthEngine.ts`) with **zero external audio samples or dependencies**:
     - Procedural **TR-808/909 4-Channel Drum Synthesizer** (`BD`, `SD`, `CH`, `CP`)
     - **Dual-Oscillator Unison VCO + Sub-Octave Voice** routed through a **24dB Resonant Acid VCF** (`BiquadFilterNode` with per-note TB-303 accent filter envelopes and interactive XY frequency curve)
     - **Polyphonic Detuned Chorus Chord Voicer** parsing arbitrary jazz/electronic chord symbols (`Fm9`, `Dbmaj7`, `Am9`, `G7`, etc.) on the fly
     - **Master Studio FX Bus** (Tanh Tape Saturation, BPM-Synced `3/16` Dotted-Eighth Delay, Procedural Stereo Shimmer Hall Reverb, Compressor, and 2048-point `AnalyserNode` CRT Spectrum + Oscilloscope)
2. **Two-Way Reactive `$state` Hardware Controls**:
   - Every tactile rotary knob, 16-step LED pad, filter XY pad, and waveform switch binds two-way via `reactive()` + `useStateField()` in `@openuidev/react-lang`.
3. **Zero-Chat Live `mergeStatements()` Musical Drops**:
   - Clicking any **Performance Scene Morph** macro (`@ApplyMutation("acid_drop")`, `rave_overdrive`, `dub_breakdown`, `octave_lift`) streams an incremental OpenUI Lang patch through `mergeStatements()` — morphing tempo, filter cutoff/resonance, drum patterns, and octave lead **mid-beat without stopping the clock**.
4. **Works Immediately + BYOK LLM Streaming**:
   - Includes 3 instant ROM cartridges + a built-in OpenUI Synth Architect for instant zero-key play, plus native SSE streaming support for **Nebius Token Factory, OpenAI, OpenRouter, or local Ollama** via `synthRackLibrary.prompt()`.

---

## Quickstart

```bash
git clone https://github.com/Wallysondevs/openui-synthrack.git
cd openui-synthrack
npm install

# Run unit & OpenUI Renderer integration tests
npx vitest run

# Start local 60 FPS studio
npm run dev
```

## License

MIT
