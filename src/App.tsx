import { mergeStatements, Renderer, type LibraryActionEvent } from "@openuidev/react-lang";
import React, { useCallback, useEffect, useRef, useState } from "react";
import "./App.css";
import { DEFAULT_PATCH_STATE, synthEngine } from "./audio/SynthEngine";
import { buildSynthSystemPrompt, synthRackLibrary } from "./library/synthLibrary";
import {
  LIVE_MUTATION_PATCHES,
  SYNTH_PRESETS,
  synthesizeOpenUIFromPrompt,
} from "./presets/synthPresets";

interface LLMConfig {
  endpoint: string;
  apiKey: string;
  model: string;
}

const DEFAULT_LLM_CONFIG: LLMConfig = {
  endpoint: "https://api.studio.nebius.com/v1",
  apiKey: "",
  model: "meta-llama/Llama-3.3-70B-Instruct",
};

export function App() {
  const [activePresetId, setActivePresetId] = useState<string>("berlin_acid");
  const [responseCode, setResponseCode] = useState<string>(SYNTH_PRESETS[0].code);
  const [isStreaming, setIsStreaming] = useState<boolean>(false);
  const [vibePrompt, setVibePrompt] = useState<string>("");
  const [showCodeDrawer, setShowCodeDrawer] = useState<boolean>(false);
  const [showApiModal, setShowApiModal] = useState<boolean>(false);
  const [llmConfig, setLlmConfig] = useState<LLMConfig>(DEFAULT_LLM_CONFIG);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [audioUnlocked, setAudioUnlocked] = useState<boolean>(false);

  const streamTimerRef = useRef<number | null>(null);
  const fullCodeRef = useRef<string>(SYNTH_PRESETS[0].code);

  const flashToast = useCallback((msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((cur) => (cur === msg ? null : cur));
    }, 2800);
  }, []);

  const clearStreamTimer = () => {
    if (streamTimerRef.current !== null) {
      window.clearInterval(streamTimerRef.current);
      streamTimerRef.current = null;
    }
  };

  /** Progressive chunk streamer — resets voices so modules audibly join as AST streams in! */
  const streamOpenUIProgram = useCallback(
    (targetCode: string, startAudio = true, label?: string) => {
      clearStreamTimer();
      fullCodeRef.current = targetCode;

      // Reset tracks before streaming so each module audibly locks in as its OpenUI node mounts!
      synthEngine.updatePatch({
        kickSteps: Array(16).fill(false),
        snareSteps: Array(16).fill(false),
        hatSteps: Array(16).fill(false),
        clapSteps: Array(16).fill(false),
        melodySteps: Array(16).fill("-"),
        autoChords: false,
      });

      if (startAudio) {
        synthEngine.ensureContext();
        synthEngine.start();
        setAudioUnlocked(true);
      }

      setIsStreaming(true);
      if (label) flashToast(`⚡ Streaming OpenUI Rack: ${label}`);

      // Mount $state + root SynthRack header immediately on tick 0 so chassis never flashes blank,
      // then progressively stream each hardware module into the Eurorack bay!
      const rootIdx = targetCode.indexOf("root =");
      let cursor = rootIdx > 0 ? Math.min(targetCode.length, rootIdx + 65) : Math.min(targetCode.length, 80);
      setResponseCode(targetCode.slice(0, cursor));

      const chunkSize = 36;
      streamTimerRef.current = window.setInterval(() => {
        cursor = Math.min(targetCode.length, cursor + chunkSize);
        const slice = targetCode.slice(0, cursor);
        setResponseCode(slice);
        if (cursor >= targetCode.length) {
          clearStreamTimer();
          setIsStreaming(false);
        }
      }, 34);
    },
    [flashToast],
  );

  /** Stream incremental OpenUI Lang patch via official mergeStatements() without stopping audio! */
  const streamLivePatch = useCallback(
    (patchStatements: string, summary: string) => {
      clearStreamTimer();
      synthEngine.ensureContext();
      if (!synthEngine.getState().playing) {
        synthEngine.start();
        setAudioUnlocked(true);
      }

      const baseProgram = fullCodeRef.current || responseCode;
      setIsStreaming(true);
      flashToast(`🎛 mergeStatements() → ${summary}`);

      let cursor = 0;
      const stepChars = 24;
      streamTimerRef.current = window.setInterval(() => {
        cursor = Math.min(patchStatements.length, cursor + stepChars);
        const partialPatch = patchStatements.slice(0, cursor);
        const merged = mergeStatements(baseProgram, partialPatch);
        setResponseCode(merged);
        if (cursor >= patchStatements.length) {
          fullCodeRef.current = merged;
          clearStreamTimer();
          setIsStreaming(false);
        }
      }, 28);
    },
    [flashToast, responseCode],
  );

  /** Stream from an OpenAI-compatible SSE endpoint (Nebius, OpenAI, OpenRouter, Ollama) or instant synth architect */
  const handleGenerateFromPrompt = async (e: React.FormEvent) => {
    e.preventDefault();
    const promptText = vibePrompt.trim() || "132 BPM Acid Cyberpunk Rave in F Minor";
    synthEngine.ensureContext();
    synthEngine.start();
    setAudioUnlocked(true);

    if (llmConfig.apiKey.trim()) {
      clearStreamTimer();
      setIsStreaming(true);
      setResponseCode("");
      flashToast(`⚡ Streaming live from ${llmConfig.model}...`);
      try {
        const res = await fetch(`${llmConfig.endpoint.replace(/\/$/, "")}/chat/completions`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${llmConfig.apiKey.trim()}`,
          },
          body: JSON.stringify({
            model: llmConfig.model,
            stream: true,
            temperature: 0.4,
            messages: [
              { role: "system", content: buildSynthSystemPrompt() },
              { role: "user", content: `Build a complete playable SynthRack for: ${promptText}` },
            ],
          }),
        });
        if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`);
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let acc = "";
        let buf = "";
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buf += decoder.decode(value, { stream: true });
          const lines = buf.split("\n");
          buf = lines.pop() || "";
          for (const ln of lines) {
            const trimmed = ln.trim();
            if (!trimmed.startsWith("data:")) continue;
            const payload = trimmed.slice(5).trim();
            if (payload === "[DONE]") continue;
            try {
              const parsed = JSON.parse(payload);
              const delta = parsed.choices?.[0]?.delta?.content;
              if (delta) {
                acc += delta;
                const cleaned = acc.replace(/^```\w*\n?/, "").replace(/```$/, "");
                setResponseCode(cleaned);
                fullCodeRef.current = cleaned;
              }
            } catch {
              // ignore partial SSE JSON line
            }
          }
        }
        setIsStreaming(false);
        return;
      } catch (err) {
        console.warn("External LLM fallback to built-in OpenUI Architect:", err);
      }
    }

    const generated = synthesizeOpenUIFromPrompt(promptText);
    setActivePresetId("custom");
    streamOpenUIProgram(generated, true, promptText);
  };

  const handleOpenUIAction = useCallback(
    (event: LibraryActionEvent<typeof synthRackLibrary>) => {
      if (event.type === "ApplyMutation") {
        const patch = LIVE_MUTATION_PATCHES[event.params.mutationId];
        if (patch) {
          streamLivePatch(patch, event.params.summary || event.params.mutationId);
        }
      } else if (event.type === "TriggerChord") {
        synthEngine.triggerChordSymbol(event.params.chord, undefined, 1.8);
      }
    },
    [streamLivePatch],
  );

  const toggleRecording = async () => {
    if (!isRecording) {
      const ok = synthEngine.startRecording();
      if (ok) {
        setIsRecording(true);
        flashToast("🔴 Recording live Web Audio stem...");
      }
    } else {
      const blob = await synthEngine.stopRecording();
      setIsRecording(false);
      if (blob) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `openui-synthrack-${Date.now()}.webm`;
        a.click();
        flashToast("💾 Exported recorded audio loop!");
      }
    }
  };

  // Global Hardware Keyboard Shortcuts (Space = Play/Stop, 1..4 = Chord Pads)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if (e.code === "Space") {
        e.preventDefault();
        const next = !synthEngine.getState().playing;
        synthEngine.updatePatch({ playing: next });
        setAudioUnlocked(true);
      } else if (["1", "2", "3", "4"].includes(e.key)) {
        const idx = Number(e.key) - 1;
        const ch = synthEngine.getState().chords[idx] || DEFAULT_PATCH_STATE.chords[idx];
        if (ch) synthEngine.triggerChordSymbol(ch.label, undefined, 1.8, idx);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="synthrack-shell">
      {/* Top Industrial Hardware Bar — 100% Zero Chat */}
      <header className="rack-topbar">
        <div className="brand-cluster">
          <div className="brand-led-emblem">
            <span className="emblem-wave" />
          </div>
          <div>
            <div className="brand-name">
              OPENUI SYNTHRACK <span className="model-tag">SR-01</span>
            </div>
            <div className="brand-sub">Zero-Chat Generative Modular Groovebox · Web Audio DSP</div>
          </div>
        </div>

        <form className="vibe-composer-bar" onSubmit={handleGenerateFromPrompt}>
          <input
            type="text"
            className="vibe-input"
            value={vibePrompt}
            onChange={(e) => setVibePrompt(e.target.value)}
            placeholder='Describe any sound or BPM (e.g. "136 BPM 8-bit NES boss chiptune" or "88 BPM rainy Tokyo lo-fi")...'
            aria-label="Generative Vibe Input"
          />
          <button type="submit" className="hw-action-btn primary">
            ⚡ STREAM RACK
          </button>
        </form>

        <div className="topbar-utility-btns">
          <button
            type="button"
            className={`hw-action-btn ${isRecording ? "recording" : ""}`}
            onClick={toggleRecording}
            title="Record live Web Audio output"
          >
            {isRecording ? "■ SAVE STEM" : "● REC AUDIO"}
          </button>
          <button
            type="button"
            className={`hw-action-btn ${showCodeDrawer ? "active" : ""}`}
            onClick={() => setShowCodeDrawer((v) => !v)}
          >
            {`{ } OpenUI 1.0`}
          </button>
          <button
            type="button"
            className="hw-action-btn"
            onClick={() => setShowApiModal(true)}
            title="Configure Nebius / OpenAI / Ollama Endpoint"
          >
            ⚙ LLM API
          </button>
        </div>
      </header>

      {/* Cartridge Preset Strip + Quick Power Banner */}
      <div className="cartridge-strip">
        <div className="cartridge-group">
          <span className="strip-label">ROM CARTRIDGES:</span>
          {SYNTH_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              className={`cartridge-pill ${activePresetId === p.id ? "active" : ""}`}
              onPointerDown={(e) => {
                e.preventDefault();
                setActivePresetId(p.id);
                streamOpenUIProgram(p.code, true, p.label);
              }}
            >
              <span className="cart-title">{p.label}</span>
              <span className="cart-meta">{p.tagline}</span>
            </button>
          ))}
        </div>

        <div className="shortcut-hints">
          {!audioUnlocked ? (
            <button
              type="button"
              className="unlock-audio-cta"
              onPointerDown={(e) => {
                e.preventDefault();
                streamOpenUIProgram(responseCode, true, "Live Studio Audio");
              }}
            >
              🔊 POWER ON &amp; STREAM LIVE SOUND
            </button>
          ) : (
            <span className="hint-text">SPACE: Play/Stop · KEYS 1–4: Chord Pads · DRAG: Knobs &amp; VCF Curve</span>
          )}
        </div>
      </div>

      {toastMsg && <div className="hud-toast">{toastMsg}</div>}

      {/* Main Eurorack + Optional Live OpenUI Lang Source Split */}
      <main className={`workspace-stage ${showCodeDrawer ? "with-drawer" : ""}`}>
        <div className="rack-viewport">
          <Renderer
            library={synthRackLibrary}
            response={responseCode}
            isStreaming={isStreaming}
            onAction={handleOpenUIAction}
          />
        </div>

        {showCodeDrawer && (
          <aside className="openui-drawer">
            <div className="drawer-hdr">
              <span>LIVE OPENUI LANG 1.0 AST (EDITABLE!)</span>
              <span className="drawer-tag">@openuidev/react-lang</span>
            </div>
            <textarea
              className="openui-code-editor"
              value={responseCode}
              spellCheck={false}
              onChange={(e) => {
                clearStreamTimer();
                setIsStreaming(false);
                setResponseCode(e.target.value);
                fullCodeRef.current = e.target.value;
              }}
            />
          </aside>
        )}
      </main>

      {/* Optional BYOK LLM Endpoint Configuration Modal */}
      {showApiModal && (
        <div className="modal-backdrop" onClick={() => setShowApiModal(false)}>
          <div className="hw-modal" onClick={(e) => e.stopPropagation()}>
            <div className="mod-hdr">
              <span className="mod-tag">OPENAI / NEBIUS / OLLAMA STREAMING ENDPOINT</span>
              <button type="button" className="mini-pill" onClick={() => setShowApiModal(false)}>
                ✕ CLOSE
              </button>
            </div>
            <p className="modal-help">
              SynthRack includes a zero-latency built-in OpenUI Lang synthesizer architect out of the box. Connect any OpenAI-compatible API key (e.g. Nebius Token Factory, OpenAI, OpenRouter, or local Ollama) to stream custom LLM patches with <code>synthRackLibrary.prompt()</code>.
            </p>
            <label className="modal-field">
              <span>Base URL</span>
              <input
                type="text"
                value={llmConfig.endpoint}
                onChange={(e) => setLlmConfig({ ...llmConfig, endpoint: e.target.value })}
              />
            </label>
            <label className="modal-field">
              <span>Model ID</span>
              <input
                type="text"
                value={llmConfig.model}
                onChange={(e) => setLlmConfig({ ...llmConfig, model: e.target.value })}
              />
            </label>
            <label className="modal-field">
              <span>API Key (stored only in memory)</span>
              <input
                type="password"
                placeholder="sk-..."
                value={llmConfig.apiKey}
                onChange={(e) => setLlmConfig({ ...llmConfig, apiKey: e.target.value })}
              />
            </label>
            <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 14 }}>
              <button type="button" className="hw-action-btn primary" onClick={() => setShowApiModal(false)}>
                SAVE &amp; READY
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
