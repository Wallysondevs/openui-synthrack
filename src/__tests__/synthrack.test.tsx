// @vitest-environment jsdom
import { mergeStatements, Renderer } from "@openuidev/react-lang";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
import {
  chordSymbolToFreqs,
  noteToFreq,
  parsePattern16,
  serializePattern16,
} from "../audio/SynthEngine";
import { buildSynthSystemPrompt, synthRackLibrary } from "../library/synthLibrary";
import { LIVE_MUTATION_PATCHES, SYNTH_PRESETS, synthesizeOpenUIFromPrompt } from "../presets/synthPresets";

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// Mock canvas getContext in jsdom
HTMLCanvasElement.prototype.getContext = vi.fn(() => ({
  fillRect: vi.fn(),
  clearRect: vi.fn(),
  beginPath: vi.fn(),
  moveTo: vi.fn(),
  lineTo: vi.fn(),
  stroke: vi.fn(),
  createLinearGradient: vi.fn(() => ({ addColorStop: vi.fn() })),
})) as unknown as typeof HTMLCanvasElement.prototype.getContext;

describe("SynthEngine music theory & step pattern utilities", () => {
  it("converts scientific pitch strings to exact concert frequencies", () => {
    expect(noteToFreq("A4")).toBeCloseTo(440, 2);
    expect(noteToFreq("A3")).toBeCloseTo(220, 2);
    expect(noteToFreq("F2")).toBeCloseTo(87.31, 1);
    expect(noteToFreq("-")).toBeNull();
  });

  it("voices extended jazz/electronic chord symbols into polyphonic frequency arrays", () => {
    expect(chordSymbolToFreqs("Fm9")).toHaveLength(5);
    expect(chordSymbolToFreqs("Dbmaj7")).toHaveLength(4);
    expect(chordSymbolToFreqs("Am7")).toHaveLength(4);
  });

  it("round-trips 16-step TR-808 pattern strings cleanly", () => {
    const pat = "x...x...x...x..x";
    const bools = parsePattern16(pat, []);
    expect(bools).toHaveLength(16);
    expect(bools[0]).toBe(true);
    expect(bools[1]).toBe(false);
    expect(bools[15]).toBe(true);
    expect(serializePattern16(bools)).toBe(pat);
  });
});

describe("OpenUI SynthRack Library & Live Streaming Renderer", () => {
  it("generates a complete OpenUI Lang 1.0 system prompt with SynthRack components and @ApplyMutation", () => {
    const prompt = buildSynthSystemPrompt();
    expect(prompt).toContain("SynthRack");
    expect(prompt).toContain("DrumSequencer16");
    expect(prompt).toContain("ApplyMutation");
    expect(prompt).toContain("StepDensity");
  });

  it("renders progressive streaming chunks and full Berlin 303 Acid preset without errors", async () => {
    const onError = vi.fn();
    const container = document.createElement("div");
    const root = createRoot(container);
    const fullCode = SYNTH_PRESETS[0].code;

    // 1. Mid-stream partial render (chassis + first modules mounted while later modules are still arriving)
    await act(async () => {
      root.render(
        <Renderer
          library={synthRackLibrary}
          response={fullCode.slice(0, 720)}
          isStreaming={true}
          onError={onError}
        />,
      );
    });
    expect(container.textContent).toContain("BERLIN BUNKER TB-303");
    expect(container.textContent).toContain("STREAMING MODULES...");

    // 2. Settled full rack render
    await act(async () => {
      root.render(
        <Renderer
          library={synthRackLibrary}
          response={fullCode}
          isStreaming={false}
          onError={onError}
        />,
      );
    });
    expect(container.textContent).toContain("130.0");
    expect(container.textContent).toContain("GROOVE 25%"); // @StepDensity("x...x...x...x...") === 25%!
    expect(container.textContent).toContain("Acid Resonance Drop");

    await act(async () => root.unmount());
  });

  it("delivers @ApplyMutation custom action and morphs reactive $bpm via mergeStatements()", async () => {
    const onAction = vi.fn();
    const container = document.createElement("div");
    const root = createRoot(container);
    const baseCode = SYNTH_PRESETS[0].code;

    await act(async () => {
      root.render(
        <Renderer library={synthRackLibrary} response={baseCode} onAction={onAction} />,
      );
    });

    const macroBtn = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Warehouse Overdrive"),
    );
    expect(macroBtn).toBeDefined();

    await act(async () => {
      macroBtn!.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
    });

    expect(onAction).toHaveBeenCalledTimes(1);
    expect(onAction.mock.calls[0][0].type).toBe("ApplyMutation");
    expect(onAction.mock.calls[0][0].params.mutationId).toBe("rave_overdrive");

    // Apply live mergeStatements() patch and verify BPM updates from 130.0 -> 138.0
    const merged = mergeStatements(baseCode, LIVE_MUTATION_PATCHES.rave_overdrive);
    await act(async () => {
      root.render(<Renderer library={synthRackLibrary} response={merged} />);
    });
    expect(container.textContent).toContain("138.0");

    await act(async () => root.unmount());
  });

  it("synthesizes valid OpenUI programs from custom natural language vibe prompts", () => {
    const chiptuneCode = synthesizeOpenUIFromPrompt("144 BPM 8-bit NES boss battle");
    expect(chiptuneCode).toContain("$bpm = 144");
    expect(chiptuneCode).toContain('$wave = "square"');
  });
});
