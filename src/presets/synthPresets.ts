export interface SynthPresetItem {
  id: string;
  label: string;
  tagline: string;
  bpm: number;
  code: string;
}

export const SYNTH_PRESETS: SynthPresetItem[] = [
  {
    id: "berlin_acid",
    label: "Berlin 303 Acid",
    tagline: "130 BPM · F Minor · Squelchy Saw",
    bpm: 130,
    code: `$bpm = 130
$swing = 0.10
$vol = 0.84
$wave = "sawtooth"
$detune = 12
$sub = 0.50
$decay = 0.22
$oct = 0
$fmode = "lowpass"
$cutoff = 1150
$reso = 11.2
$envmod = 2650
$kick = "x...x...x...x..."
$snare = "....x.......x..."
$hat = "..x...x...x...xx"
$clap = "....x.......x..x"
$notes = ["F2", "F2", "Ab2", "F2", "C3", "-", "Eb3", "C3", "Db2", "F2", "Ab2", "-", "Bb2", "C3", "Eb3", "F3"]
$accents = "x..xx..x.x..x.x."
$autochord = true
$padlvl = 0.30
$drive = 0.34
$dlmix = 0.26
$dlfb = 0.42
$revmix = 0.28

root = SynthRack("BERLIN BUNKER TB-303", "Acid Techno", "F Minor", [
  transport,
  vco,
  vcf,
  drums,
  bassSeq,
  chords,
  fx,
  scope,
  mutations
])
transport = TransportMaster("Bunker 303 Live", $bpm, $swing, $vol)
vco = OscillatorModule("Dual Acid VCO", $wave, $detune, $sub, $decay, $oct)
vcf = FilterModule($fmode, $cutoff, $reso, $envmod)
drums = DrumSequencer16($kick, $snare, $hat, $clap, 0.86)
bassSeq = MelodicSequencer16("303 Acid Line", $notes, $accents, 0.74)
chords = ChordPadDeck(["Fm9", "Dbmaj7", "Bbm7", "C7"], $autochord, $padlvl)
fx = EffectsUnit($drive, $dlmix, $dlfb, $revmix)
scope = SpectrumScope("Master FFT Scope", @StepDensity($kick))
mutations = MutationStrip("Performance Scene Morphs", [
  MacroButton("Acid Resonance Drop", "Cutoff 3200Hz + Q 16.5 + Offbeat Fill", "acid", @ApplyMutation("acid_drop", "Open 303 filter and intensify acid accents")),
  MacroButton("Warehouse Overdrive", "138 BPM + Four-on-Floor + Square Wave", "rave", @ApplyMutation("rave_overdrive", "Accelerate to 138 BPM warehouse rave")),
  MacroButton("Dub Berlin Breakdown", "Cut Kick + Deep Dotted-8th Space Echo", "dub", @ApplyMutation("dub_breakdown", "Strip kick and drench in stereo dub delay")),
  MacroButton("Euphoric Octave Lift", "+1 Octave Lead + Lush Shimmer Pads", "lift", @ApplyMutation("octave_lift", "Shift lead +1 octave with wide pads"))
])`,
  },
  {
    id: "french_touch",
    label: "French Filter House",
    tagline: "123 BPM · A Minor · Funky Disco Chords",
    bpm: 123,
    code: `$bpm = 123
$swing = 0.22
$vol = 0.84
$wave = "sawtooth"
$detune = 18
$sub = 0.58
$decay = 0.30
$oct = 0
$fmode = "lowpass"
$cutoff = 1850
$reso = 6.4
$envmod = 1650
$kick = "x...x...x...x..x"
$snare = "....x.......x..."
$hat = "..x...x...x...x."
$clap = "....x..x....x..."
$notes = ["A2", "-", "A2", "C3", "E3", "G3", "E3", "-", "F2", "-", "A2", "C3", "D3", "E3", "G3", "E3"]
$accents = "x...x..x.x..x..."
$autochord = true
$padlvl = 0.48
$drive = 0.18
$dlmix = 0.30
$dlfb = 0.36
$revmix = 0.36

root = SynthRack("PARIS 1999 FILTER HOUSE", "French Touch", "A Dorian", [
  transport,
  vco,
  vcf,
  drums,
  bassSeq,
  chords,
  fx,
  scope,
  mutations
])
transport = TransportMaster("Daft Filter Rig", $bpm, $swing, $vol)
vco = OscillatorModule("SuperSaw Funk VCO", $wave, $detune, $sub, $decay, $oct)
vcf = FilterModule($fmode, $cutoff, $reso, $envmod)
drums = DrumSequencer16($kick, $snare, $hat, $clap, 0.85)
bassSeq = MelodicSequencer16("Disco Octave Bass", $notes, $accents, 0.68)
chords = ChordPadDeck(["Am9", "Fmaj7", "Dm9", "G6"], $autochord, $padlvl)
fx = EffectsUnit($drive, $dlmix, $dlfb, $revmix)
scope = SpectrumScope("Master FFT Scope", @StepDensity($hat))
mutations = MutationStrip("Performance Scene Morphs", [
  MacroButton("Acid Resonance Drop", "Sweep Filter to 3400Hz + High Q", "acid", @ApplyMutation("acid_drop", "Sweep French filter wide open")),
  MacroButton("Warehouse Overdrive", "134 BPM Peak-Hour Club Energy", "rave", @ApplyMutation("rave_overdrive", "Push tempo to 134 BPM")),
  MacroButton("Dub Berlin Breakdown", "Filter Strip + Echo Wash", "dub", @ApplyMutation("dub_breakdown", "Breakdown echo wash")),
  MacroButton("Euphoric Octave Lift", "Hands-Up Synth Lead +1 Oct", "lift", @ApplyMutation("octave_lift", "Octave lead lift"))
])`,
  },
  {
    id: "tokyo_drift_synthwave",
    label: "Cyberpunk Outrun",
    tagline: "114 BPM · C Minor · Blade Runner Pads",
    bpm: 114,
    code: `$bpm = 114
$swing = 0.06
$vol = 0.85
$wave = "square"
$detune = 22
$sub = 0.65
$decay = 0.34
$oct = 0
$fmode = "lowpass"
$cutoff = 1520
$reso = 5.2
$envmod = 1400
$kick = "x...x...x..x...."
$snare = "....x.......x..."
$hat = "x.x.x.x.x.x.x.xx"
$clap = "....x.......x..."
$notes = ["C2", "C2", "G2", "C3", "Eb2", "Eb2", "Bb2", "Eb3", "Ab1", "Ab1", "Eb2", "Ab2", "G1", "G1", "D2", "G2"]
$accents = "x...x...x...x..."
$autochord = true
$padlvl = 0.52
$drive = 0.26
$dlmix = 0.38
$dlfb = 0.46
$revmix = 0.48

root = SynthRack("NEO-TOKYO NIGHTRUNNER", "Darksynth / Outrun", "C Minor", [
  transport,
  vco,
  vcf,
  drums,
  bassSeq,
  chords,
  fx,
  scope,
  mutations
])
transport = TransportMaster("Nightrunner 1984", $bpm, $swing, $vol)
vco = OscillatorModule("Pulse Arpeggiator", $wave, $detune, $sub, $decay, $oct)
vcf = FilterModule($fmode, $cutoff, $reso, $envmod)
drums = DrumSequencer16($kick, $snare, $hat, $clap, 0.84)
bassSeq = MelodicSequencer16("Rolling 16th Bass", $notes, $accents, 0.70)
chords = ChordPadDeck(["Cm9", "Eb6", "Abmaj7", "G7"], $autochord, $padlvl)
fx = EffectsUnit($drive, $dlmix, $dlfb, $revmix)
scope = SpectrumScope("Master FFT Scope", @StepDensity($hat))
mutations = MutationStrip("Performance Scene Morphs", [
  MacroButton("Acid Resonance Drop", "Laser Filter Open + High Env", "acid", @ApplyMutation("acid_drop", "Open resonant synthwave filter")),
  MacroButton("Warehouse Overdrive", "132 BPM Cyber-Pursuit Chase", "rave", @ApplyMutation("rave_overdrive", "Cyber-pursuit overdrive")),
  MacroButton("Dub Berlin Breakdown", "Vangelis Blade Runner Ambient", "dub", @ApplyMutation("dub_breakdown", "Vangelis ambient breakdown")),
  MacroButton("Euphoric Octave Lift", "Neon Arpeggio +1 Octave", "lift", @ApplyMutation("octave_lift", "Neon arpeggio octave lift"))
])`,
  },
];

/** Compact OpenUI Lang 1.0 statement patches merged live via mergeStatements()! */
export const LIVE_MUTATION_PATCHES: Record<string, string> = {
  acid_drop: `$cutoff = 3250
$reso = 16.4
$envmod = 3600
$drive = 0.56
$hat = "x.xxx.xxx.xxx.xx"
$accents = "x.xxx.x.x.xxx.xx"`,

  rave_overdrive: `$bpm = 138
$wave = "square"
$cutoff = 2450
$reso = 9.8
$kick = "x...x...x...x.x."
$hat = "..x...x...x..xxx"
$clap = "....x..x....x.x."`,

  dub_breakdown: `$kick = "x.......x......."
$snare = "............x..."
$cutoff = 620
$reso = 8.5
$dlmix = 0.58
$dlfb = 0.66
$revmix = 0.68
$padlvl = 0.58`,

  octave_lift: `$oct = 1
$wave = "sawtooth"
$detune = 26
$cutoff = 3800
$reso = 6.2
$padlvl = 0.55
$revmix = 0.46`,
};

/** Generate a tailored OpenUI Lang 1.0 program locally if no external LLM API key is configured */
export function synthesizeOpenUIFromPrompt(prompt: string): string {
  const p = prompt.toLowerCase();
  const bpmMatch = p.match(/\b(\d{2,3})\s*bpm\b/);
  const isFast = p.includes("fast") || p.includes("dnb") || p.includes("jungle") || p.includes("rave") || p.includes("hard");
  const isChill = p.includes("lofi") || p.includes("lo-fi") || p.includes("chill") || p.includes("ambient") || p.includes("slow");
  const isChiptune = p.includes("8-bit") || p.includes("8bit") || p.includes("nes") || p.includes("chip") || p.includes("game");

  const bpm = bpmMatch ? Math.max(72, Math.min(174, Number(bpmMatch[1]))) : isFast ? 142 : isChill ? 88 : isChiptune ? 136 : 128;
  const wave = isChiptune ? "square" : isChill ? "triangle" : "sawtooth";
  const swing = isChill ? 0.28 : 0.12;
  const cutoff = isChill ? 780 : isChiptune ? 4200 : 1680;
  const reso = isChill ? 3.2 : isChiptune ? 4.5 : 10.4;
  const title = prompt.trim().slice(0, 34).toUpperCase() || "CUSTOM AI SYNTHTRACK";
  const genre = isChiptune ? "8-Bit Chiptune" : isChill ? "Lo-Fi Ambient" : isFast ? "Peak-Time Rave" : "Generative Electro";

  const kick = isChill ? "x.....x...x....." : isFast ? "x..x..x.x...x.x." : "x...x...x...x...";
  const snare = "....x.......x...";
  const hat = isChill ? "x.x.x.x.x.x.x.x." : "..x...x...x...xx";
  const clap = isChill ? "............x..." : "....x.......x..x";
  const notes = isChill
    ? '["D2", "-", "A2", "-", "F2", "-", "C3", "-", "Bb1", "-", "F2", "-", "A1", "-", "E2", "-"]'
    : isChiptune
      ? '["E3", "G3", "B3", "E4", "D3", "F#3", "A3", "D4", "C3", "E3", "G3", "C4", "B2", "Eb3", "F#3", "B3"]'
      : '["F2", "-", "F2", "Ab2", "C3", "Eb3", "C3", "-", "Db2", "-", "F2", "Ab2", "Bb2", "C3", "Eb3", "F3"]';
  const chords = isChill
    ? '["Dm9", "Bbmaj7", "Fmaj7", "A7"]'
    : isChiptune
      ? '["Em7", "D6", "Cmaj7", "B7"]'
      : '["Fm9", "Dbmaj7", "Abmaj7", "Eb6"]';

  return `$bpm = ${bpm}
$swing = ${swing}
$vol = 0.84
$wave = "${wave}"
$detune = ${isChiptune ? 4 : 18}
$sub = ${isChill ? 0.62 : 0.48}
$decay = ${isChill ? 0.48 : 0.24}
$oct = 0
$fmode = "lowpass"
$cutoff = ${cutoff}
$reso = ${reso}
$envmod = ${isChill ? 650 : 2300}
$kick = "${kick}"
$snare = "${snare}"
$hat = "${hat}"
$clap = "${clap}"
$notes = ${notes}
$accents = "x..xx..x.x..x.x."
$autochord = true
$padlvl = ${isChill ? 0.56 : 0.38}
$drive = ${isChill ? 0.10 : 0.30}
$dlmix = ${isChill ? 0.42 : 0.28}
$dlfb = 0.44
$revmix = ${isChill ? 0.58 : 0.34}

root = SynthRack("${title.replace(/"/g, "")}", "${genre}", "${isChill ? "D Minor" : isChiptune ? "E Minor" : "F Minor"}", [
  transport,
  vco,
  vcf,
  drums,
  bassSeq,
  chords,
  fx,
  scope,
  mutations
])
transport = TransportMaster("AI Streamed Patch", $bpm, $swing, $vol)
vco = OscillatorModule("Generative VCO", $wave, $detune, $sub, $decay, $oct)
vcf = FilterModule($fmode, $cutoff, $reso, $envmod)
drums = DrumSequencer16($kick, $snare, $hat, $clap, 0.84)
bassSeq = MelodicSequencer16("Melodic Step Matrix", $notes, $accents, 0.72)
chords = ChordPadDeck(${chords}, $autochord, $padlvl)
fx = EffectsUnit($drive, $dlmix, $dlfb, $revmix)
scope = SpectrumScope("Master FFT Scope", @StepDensity($kick))
mutations = MutationStrip("Performance Scene Morphs", [
  MacroButton("Acid Resonance Drop", "Cutoff 3250Hz + High Q", "acid", @ApplyMutation("acid_drop", "Open acid filter")),
  MacroButton("Warehouse Overdrive", "138 BPM Peak Energy", "rave", @ApplyMutation("rave_overdrive", "Overdrive tempo")),
  MacroButton("Dub Berlin Breakdown", "Deep Space Echo Wash", "dub", @ApplyMutation("dub_breakdown", "Dub echo breakdown")),
  MacroButton("Euphoric Octave Lift", "+1 Octave Lead + Lush Pads", "lift", @ApplyMutation("octave_lift", "Octave lead lift"))
])`;
}
