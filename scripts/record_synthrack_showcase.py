#!/usr/bin/env python3
"""Record a 43s 1920x1080 30fps Showcase Video of OpenUI SynthRack SR-01:
- 0:00 - 0:03.8: Gemini Hardware Studio Macro Intro + Warm Analog Pad Riser
- 0:03.8 - 0:36.8: 100% REAL LIVE Chromium X11 + Real Web Audio MediaStream Capture
  (Streaming AST -> 808/303 Acid Groove -> Live VCF XY Filter Sweep -> mergeStatements() Rave Drop -> French House Chords -> 8-Bit Chiptune Vibe Stream)
- 0:36.8 - 0:43.0: Sleek Closing Showcase Card + Stereo Chord Tail
"""

import base64
import glob
import math
import os
from pathlib import Path
import signal
import subprocess
import time
import urllib.request
import wave
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from playwright.sync_api import sync_playwright

ROOT = Path("/home/boxd/openui-synthrack")
OUT_DIR = ROOT / "showcase_out"
OUT_DIR.mkdir(parents=True, exist_ok=True)
FONTS_DIR = Path("/home/boxd/openui-blender/dist/fonts")
FONTS_DIR.mkdir(parents=True, exist_ok=True)

W, H = 1920, 1080
FPS = 30
SR = 48000

AMBER = (255, 159, 28)
TEAL = (46, 196, 182)
CYAN = (56, 189, 248)
WHITE = (248, 250, 252)
MUTED = (203, 213, 225)


def ensure_fonts() -> dict[str, str]:
    urls = {
        "display": "https://github.com/google/fonts/raw/main/ofl/spacegrotesk/SpaceGrotesk%5Bwght%5D.ttf",
        "mono": "https://github.com/google/fonts/raw/main/ofl/jetbrainsmono/JetBrainsMono%5Bwght%5D.ttf",
    }
    fb = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
    fb_m = "/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf"
    out = {}
    for k, u in urls.items():
        fp = FONTS_DIR / f"{k}.ttf"
        if not fp.exists():
            try:
                urllib.request.urlretrieve(u, fp)
            except Exception:
                pass
        out[k] = str(fp) if fp.exists() else (fb_m if k == "mono" else fb)
    return out


def ease_out_cubic(x: float) -> float:
    x = max(0.0, min(1.0, x))
    return 1.0 - (1.0 - x) ** 3


def smoothstep(x: float) -> float:
    x = max(0.0, min(1.0, x))
    return x * x * (3.0 - 2.0 * x)


def synth_chord_wav(wav_path: Path, duration_s: float, freqs: list[float], riser: bool = False) -> None:
    n = int(duration_s * SR)
    t = np.arange(n, dtype=np.float64) / SR
    left = np.zeros(n, dtype=np.float64)
    right = np.zeros(n, dtype=np.float64)
    env = np.minimum(1.0, t / 0.45) * np.minimum(1.0, (duration_s - t) / 0.65)
    if riser:
        env *= 0.45 + 0.55 * (t / duration_s)
    for idx, f in enumerate(freqs):
        lfo = 1.0 + 0.002 * np.sin(2 * math.pi * (0.4 + idx * 0.17) * t)
        sig_l = 0.55 * np.sin(2 * math.pi * f * lfo * t) + 0.22 * np.sin(4 * math.pi * f * t)
        sig_r = 0.55 * np.sin(2 * math.pi * f * (2.0 - lfo) * t + 0.4) + 0.22 * np.sin(4 * math.pi * f * t + 0.2)
        pan = 0.25 + 0.5 * (idx / max(1, len(freqs) - 1))
        left += sig_l * (1.0 - pan * 0.45) * env * 0.22
        right += sig_r * (0.55 + pan * 0.45) * env * 0.22

    stereo = np.empty((n, 2), dtype=np.int16)
    stereo[:, 0] = np.clip(left * 32767, -32000, 32000).astype(np.int16)
    stereo[:, 1] = np.clip(right * 32767, -32000, 32000).astype(np.int16)
    with wave.open(str(wav_path), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(stereo.tobytes())


def render_intro_and_banner(intro_mp4: Path, banner_jpg: Path, hero_jpg: Path, fonts: dict[str, str]) -> None:
    total_f = 114  # 3.8s @ 30fps
    base_img = Image.open(hero_jpg).convert("RGB").resize((2160, 1215), Image.Resampling.LANCZOS)

    f_eye = ImageFont.truetype(fonts["mono"], 20)
    f_title = ImageFont.truetype(fonts["display"], 82)
    f_sub = ImageFont.truetype(fonts["display"], 29)
    f_pill = ImageFont.truetype(fonts["mono"], 19)

    wav_path = OUT_DIR / "_intro_pad.wav"
    # Warm F minor 9 analog synth swell (matches Berlin 303 Acid opening key!)
    synth_chord_wav(wav_path, 3.8, [174.61, 207.65, 261.63, 311.13, 392.00], riser=True)

    raw_vid = OUT_DIR / "_intro_vid.mp4"
    ff = subprocess.Popen(
        [
            "ffmpeg", "-y", "-loglevel", "error",
            "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS),
            "-i", "-",
            "-c:v", "libx264", "-preset", "medium", "-crf", "17", "-pix_fmt", "yuv420p",
            str(raw_vid),
        ],
        stdin=subprocess.PIPE,
    )

    for i in range(total_f):
        t = i / (total_f - 1)
        ox = int(110 + 55 * smoothstep(t))
        oy = int(60 - 20 * smoothstep(t))
        frame = base_img.crop((ox, oy, ox + W, oy + H)).convert("RGBA")

        ov = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        d = ImageDraw.Draw(ov)
        for x in range(0, 1140, 4):
            al = int(205 * ((1.0 - x / 1140.0) ** 1.45))
            d.rectangle([x, 0, x + 4, H], fill=(9, 11, 16, al))

        a1 = ease_out_cubic((t - 0.05) / 0.25)
        a2 = ease_out_cubic((t - 0.14) / 0.28)
        a3 = ease_out_cubic((t - 0.24) / 0.28)
        a4 = ease_out_cubic((t - 0.34) / 0.28)

        lx = 118
        if a1 > 0:
            y1 = int(300 + (1.0 - a1) * 20)
            d.rounded_rectangle([lx, y1, lx + 560, y1 + 42], radius=8, fill=(22, 28, 40, int(230 * a1)), outline=(*AMBER, int(210 * a1)), width=2)
            d.text((lx + 18, y1 + 9), "BURN THE CHAT  ·  TRACK 03: WILDCARD", font=f_eye, fill=(*AMBER, int(255 * a1)))

        if a2 > 0:
            y2 = int(368 + (1.0 - a2) * 24)
            d.text((lx, y2), "openui-synthrack", font=f_title, fill=(*WHITE, int(255 * a2)))

        if a3 > 0:
            y3 = int(482 + (1.0 - a3) * 20)
            d.text((lx, y3), "AI that answers with playable modular synths", font=f_sub, fill=(*MUTED, int(245 * a3)))
            d.text((lx, y3 + 42), "& live 16-step Web Audio DSP  ·  Zero Chat", font=f_sub, fill=(*TEAL, int(245 * a3)))

        if a4 > 0:
            y4 = int(598 + (1.0 - a4) * 18)
            pills = [
                ("@openuidev/react-lang", AMBER),
                ("808 / 303 Web Audio DSP", TEAL),
                ("Live mergeStatements()", CYAN),
            ]
            px = lx
            for p_txt, p_col in pills:
                bb = d.textbbox((0, 0), p_txt, font=f_pill)
                pw = (bb[2] - bb[0]) + 30
                d.rounded_rectangle([px, y4, px + pw, y4 + 38], radius=7, fill=(14, 19, 28, int(225 * a4)), outline=(*p_col, int(160 * a4)), width=1)
                d.text((px + 15, y4 + 7), p_txt, font=f_pill, fill=(*p_col, int(255 * a4)))
                px += pw + 12

        comp = Image.alpha_composite(frame, ov).convert("RGB")
        if i == int(total_f * 0.72):
            comp.save(banner_jpg, quality=88)
        if i < 10:
            comp = Image.fromarray((np.asarray(comp, dtype=np.float32) * (i / 10.0)).astype(np.uint8))

        assert ff.stdin is not None
        ff.stdin.write(comp.tobytes())

    assert ff.stdin is not None
    ff.stdin.close()
    ff.wait(timeout=30)

    subprocess.run(
        [
            "ffmpeg", "-y", "-loglevel", "error",
            "-i", str(raw_vid), "-i", str(wav_path),
            "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-ar", str(SR), "-shortest",
            str(intro_mp4),
        ],
        check=True,
    )
    print(f"[Intro] Rendered {intro_mp4} + {banner_jpg}")


def capture_live_synthrack(live_hud_mp4: Path, fonts: dict[str, str]) -> None:
    """Launch real Vite server + Xvfb + Chromium, drive SynthRack live for 33s,
    and capture BOTH 30fps X11 video AND real in-browser Web Audio MediaStream!"""
    subprocess.run(["pulseaudio", "--start", "--exit-idle-time=-1"], check=False)
    subprocess.run(["pactl", "load-module", "module-null-sink", "sink_name=synthrack_null"], check=False, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    vite_proc = subprocess.Popen(
        ["npx", "vite", "preview", "--port", "4173", "--host", "127.0.0.1"],
        cwd=str(ROOT),
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    xvfb_proc = subprocess.Popen(
        ["Xvfb", ":98", "-screen", "0", "1920x1080x24", "-ac"],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    time.sleep(1.8)

    env = os.environ.copy()
    env["DISPLAY"] = ":98"

    raw_x11_mp4 = OUT_DIR / "_raw_x11.mp4"
    audio_webm = OUT_DIR / "_live_webaudio.webm"

    bins = (
        glob.glob("/home/boxd/.cache/ms-playwright/**/chrome", recursive=True)
        + glob.glob("/home/boxd/.cloakbrowser/**/chrome", recursive=True)
    )
    chrome_bin = bins[0] if bins else None

    try:
        with sync_playwright() as p:
            launch_kwargs = {
                "headless": False,
                "env": env,
                "args": [
                    "--window-position=0,0",
                    "--window-size=1920,1080",
                    "--start-fullscreen",
                    "--kiosk",
                    "--force-dark-mode",
                    "--no-sandbox",
                    "--disable-infobars",
                    "--autoplay-policy=no-user-gesture-required",
                ],
            }
            if chrome_bin:
                launch_kwargs["executable_path"] = chrome_bin

            browser = p.chromium.launch(**launch_kwargs)
            ctx = browser.new_context(viewport={"width": 1920, "height": 1080}, color_scheme="dark", no_viewport=True)
            page = ctx.new_page()
            page.goto("http://127.0.0.1:4173/", wait_until="networkidle", timeout=30000)
            page.keyboard.press("F11")
            page.wait_for_timeout(900)

            # Start Web Audio MediaStream recorder AND X11 30fps grabber at the exact same moment!
            page.evaluate("window.__synthEngine.startRecording()")
            x11_ff = subprocess.Popen(
                [
                    "ffmpeg", "-y", "-loglevel", "error",
                    "-f", "x11grab", "-video_size", "1920x1080", "-framerate", "30",
                    "-i", ":98.0",
                    "-c:v", "libx264", "-preset", "ultrafast", "-crf", "16", "-pix_fmt", "yuv420p",
                    str(raw_x11_mp4),
                ],
            )

            print("[LiveCap] 1/5 Powering on & streaming Berlin 303 Acid...")
            power_btn = page.locator(".unlock-audio-cta").first
            if power_btn.count() > 0:
                power_btn.dispatch_event("pointerdown", {"button": 0})
            else:
                page.locator(".cartridge-pill").first.dispatch_event("pointerdown", {"button": 0})
            page.wait_for_timeout(6200)

            print("[LiveCap] 2/5 Sweeping VCF XY Resonant Filter & toggling 808 steps...")
            xy = page.locator(".vcf-xy-pad").first
            box = xy.bounding_box()
            if box:
                px0 = box["x"] + box["width"] * 0.28
                py0 = box["y"] + box["height"] * 0.65
                page.mouse.move(px0, py0)
                page.mouse.down()
                for step_i in range(36):
                    u = step_i / 35.0
                    # Sweep up to bright squelchy high Q, then settle back warm
                    sweep_x = 0.25 + 0.62 * math.sin(math.pi * u)
                    sweep_y = 0.65 - 0.48 * math.sin(math.pi * u)
                    page.mouse.move(box["x"] + box["width"] * sweep_x, box["y"] + box["height"] * sweep_y)
                    page.wait_for_timeout(85)
                page.mouse.up()

            # Toggle 2 extra hi-hat / clap steps
            pads = page.locator(".hw-step-pad")
            if pads.count() > 40:
                pads.nth(35).dispatch_event("pointerdown", {"button": 0})
                page.wait_for_timeout(400)
                pads.nth(50).dispatch_event("pointerdown", {"button": 0})
            page.wait_for_timeout(2400)

            print("[LiveCap] 3/5 Triggering Live mergeStatements() Macros + OpenUI Drawer...")
            macro_acid = page.locator(".hw-macro-btn", has_text="Acid Resonance Drop").first
            macro_acid.dispatch_event("pointerdown", {"button": 0})
            page.wait_for_timeout(3200)

            # Open live OpenUI 1.0 AST drawer & trigger Warehouse Overdrive (138 BPM!)
            drawer_btn = page.locator(".hw-action-btn", has_text="OpenUI 1.0").first
            drawer_btn.click()
            page.wait_for_timeout(900)
            macro_rave = page.locator(".hw-macro-btn", has_text="Warehouse Overdrive").first
            macro_rave.dispatch_event("pointerdown", {"button": 0})
            page.wait_for_timeout(3400)
            drawer_btn.click()
            page.wait_for_timeout(700)

            print("[LiveCap] 4/5 Streaming French Filter House Cartridge & Playing Chord Pads...")
            french_btn = page.locator(".cartridge-pill", has_text="French Filter House").first
            french_btn.dispatch_event("pointerdown", {"button": 0})
            page.wait_for_timeout(3800)
            chord_pads = page.locator(".mpc-chord-pad")
            if chord_pads.count() >= 2:
                chord_pads.nth(1).dispatch_event("pointerdown", {"button": 0})
                page.wait_for_timeout(1200)
                chord_pads.nth(2).dispatch_event("pointerdown", {"button": 0})
            page.wait_for_timeout(1800)

            print("[LiveCap] 5/5 Streaming Custom Zero-Chat 8-Bit NES Chiptune Prompt...")
            vibe_inp = page.locator(".vibe-input").first
            vibe_inp.fill("140 BPM 8-bit NES boss battle chiptune")
            page.wait_for_timeout(500)
            page.locator(".vibe-composer-bar button[type='submit']").click()
            page.wait_for_timeout(5400)

            # Stop X11 video & extract exact Web Audio MediaRecorder blob!
            x11_ff.send_signal(signal.SIGINT)
            x11_ff.wait(timeout=15)

            b64_audio = page.evaluate(
                """async () => {
                    const blob = await window.__synthEngine.stopRecording();
                    if (!blob) return "";
                    const buf = await blob.arrayBuffer();
                    const bytes = new Uint8Array(buf);
                    let bin = "";
                    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
                    return btoa(bin);
                }"""
            )
            audio_webm.write_bytes(base64.b64decode(b64_audio))
            print(f"[LiveCap] Captured real Web Audio stream: {audio_webm} ({audio_webm.stat().st_size:,} bytes)")
            browser.close()
    finally:
        vite_proc.terminate()
        xvfb_proc.terminate()

    # Overlay clean bottom-left HUD callout cards onto raw_x11_mp4 and mux with real Web Audio!
    hud_vid_only = OUT_DIR / "_live_hud_vid.mp4"
    f_badge = ImageFont.truetype(fonts["mono"], 18)
    f_desc = ImageFont.truetype(fonts["display"], 22)

    chapters = [
        (0.3, 5.9, "01 / LIVE OPENUI AST -> WEB AUDIO", "Modules audibly wire up & play as OpenUI Lang streams in"),
        (6.2, 12.2, "02 / TWO-WAY REACTIVE $STATE", "24dB Resonant VCF XY Pad & 16-Step TR-808 Matrix"),
        (12.6, 20.0, "03 / ZERO-CHAT mergeStatements()", "Live Performance Macros Morph Tempo & Acid Filter Mid-Beat"),
        (20.4, 26.8, "04 / POLYPHONIC CHORD VOICER", "French Filter House Cartridge + Backlit MPC Chord Pads"),
        (27.2, 33.0, "05 / GENERATIVE SYNTH ARCHITECT", 'Natural Language Vibe -> "140 BPM 8-Bit NES Chiptune"'),
    ]

    reader = subprocess.Popen(
        ["ffmpeg", "-loglevel", "error", "-i", str(raw_x11_mp4), "-vf", f"fps={FPS},scale={W}:{H}", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"],
        stdout=subprocess.PIPE,
    )
    writer = subprocess.Popen(
        [
            "ffmpeg", "-y", "-loglevel", "error",
            "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
            "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p",
            str(hud_vid_only),
        ],
        stdin=subprocess.PIPE,
    )

    frame_bytes = W * H * 3
    f_idx = 0
    while True:
        assert reader.stdout is not None
        buf = reader.stdout.read(frame_bytes)
        if len(buf) < frame_bytes:
            break
        cur_t = f_idx / FPS
        f_idx += 1

        active = next(((t0, t1, tg, ds) for (t0, t1, tg, ds) in chapters if t0 <= cur_t <= t1), None)
        if active is None:
            assert writer.stdin is not None
            writer.stdin.write(buf)
            continue

        t0, t1, tg, ds = active
        af = max(0.0, min(1.0, min((cur_t - t0) / 0.25, (t1 - cur_t) / 0.25)))
        img = Image.frombytes("RGB", (W, H), buf).convert("RGBA")
        hud = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        d = ImageDraw.Draw(hud)
        b1 = d.textbbox((0, 0), tg, font=f_badge)
        b2 = d.textbbox((0, 0), ds, font=f_desc)
        cw = max(b1[2] - b1[0], b2[2] - b2[0]) + 44
        ch = 72
        cx = 34
        cy = H - 108 + int((1.0 - af) * 10)
        d.rounded_rectangle([cx, cy, cx + cw, cy + ch], radius=10, fill=(11, 14, 21, int(232 * af)), outline=(*TEAL, int(205 * af)), width=2)
        d.rounded_rectangle([cx, cy, cx + 6, cy + ch], radius=3, fill=(*AMBER, int(255 * af)))
        d.text((cx + 20, cy + 11), tg, font=f_badge, fill=(*AMBER, int(255 * af)))
        d.text((cx + 20, cy + 36), ds, font=f_desc, fill=(*WHITE, int(255 * af)))
        assert writer.stdin is not None
        writer.stdin.write(Image.alpha_composite(img, hud).convert("RGB").tobytes())

    assert writer.stdin is not None
    writer.stdin.close()
    reader.wait(timeout=15)
    writer.wait(timeout=30)

    vid_dur = f_idx / FPS
    subprocess.run(
        [
            "ffmpeg", "-y", "-loglevel", "error",
            "-i", str(hud_vid_only),
            "-i", str(audio_webm),
            "-af", f"afade=t=in:st=0:d=0.25,afade=t=out:st={max(0.5, vid_dur - 0.6):.2f}:d=0.55",
            "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-ar", str(SR),
            "-t", f"{vid_dur:.2f}",
            str(live_hud_mp4),
        ],
        check=True,
    )
    print(f"[LiveCap] Muxed {f_idx} HUD frames + real Web Audio into {live_hud_mp4}")


def render_outro(outro_mp4: Path, hero_jpg: Path, fonts: dict[str, str]) -> None:
    total_f = 165  # 5.5s @ 30fps
    base_img = Image.open(hero_jpg).convert("RGB").resize((2100, 1181), Image.Resampling.LANCZOS)
    f_mono = ImageFont.truetype(fonts["mono"], 21)
    f_mono_sm = ImageFont.truetype(fonts["mono"], 18)
    f_title = ImageFont.truetype(fonts["display"], 68)
    f_sub = ImageFont.truetype(fonts["display"], 28)

    wav_path = OUT_DIR / "_outro_pad.wav"
    synth_chord_wav(wav_path, 5.5, [164.81, 196.00, 246.94, 293.66, 369.99], riser=False)

    raw_vid = OUT_DIR / "_outro_vid.mp4"
    ff = subprocess.Popen(
        [
            "ffmpeg", "-y", "-loglevel", "error",
            "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
            "-c:v", "libx264", "-preset", "medium", "-crf", "17", "-pix_fmt", "yuv420p",
            str(raw_vid),
        ],
        stdin=subprocess.PIPE,
    )

    for i in range(total_f):
        t = i / (total_f - 1)
        ox = int(85 - 35 * smoothstep(t))
        bg = base_img.crop((ox, 40, ox + W, 40 + H)).convert("RGBA")
        ov = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        d = ImageDraw.Draw(ov)
        for x in range(0, 1220, 4):
            al = int(205 * ((1.0 - x / 1220.0) ** 1.45))
            d.rectangle([x, 0, x + 4, H], fill=(9, 11, 16, al))

        u = ease_out_cubic(i / 28.0)
        lx = 122
        d.rounded_rectangle([lx, 255, lx + 565, 297], radius=8, fill=(22, 28, 40, int(230 * u)), outline=(*AMBER, int(205 * u)), width=2)
        d.text((lx + 18, 264), "ZERO-CHAT MODULAR GROOVEBOX  ·  WEB AUDIO DSP", font=f_mono_sm, fill=(*AMBER, int(255 * u)))

        d.text((lx, 324), "openui-synthrack", font=f_title, fill=(*WHITE, int(255 * u)))
        d.text((lx, 418), "Playable Eurorack modules streamed live in OpenUI Lang 1.0.", font=f_sub, fill=(*MUTED, int(250 * u)))

        d.rounded_rectangle([lx, 505, lx + 935, 655], radius=12, fill=(15, 20, 30, int(235 * u)), outline=(*TEAL, int(190 * u)), width=2)
        d.text((lx + 24, 528), "Live Web Studio:  https://wallysondevs.github.io/openui-synthrack/", font=f_mono, fill=(*AMBER, int(255 * u)))
        d.text((lx + 24, 574), "GitHub Source:    https://github.com/Wallysondevs/openui-synthrack", font=f_mono, fill=(*CYAN, int(255 * u)))
        d.text((lx + 24, 616), "Powered by:       @openuidev/react-lang + Pure Web Audio API (0 Samples)", font=f_mono_sm, fill=(*WHITE, int(225 * u)))

        comp = Image.alpha_composite(bg, ov).convert("RGB")
        if i >= total_f - 18:
            fade = (total_f - 1 - i) / 18.0
            comp = Image.fromarray((np.asarray(comp, dtype=np.float32) * fade).astype(np.uint8))
        assert ff.stdin is not None
        ff.stdin.write(comp.tobytes())

    assert ff.stdin is not None
    ff.stdin.close()
    ff.wait(timeout=30)

    subprocess.run(
        [
            "ffmpeg", "-y", "-loglevel", "error",
            "-i", str(raw_vid), "-i", str(wav_path),
            "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-ar", str(SR), "-shortest",
            str(outro_mp4),
        ],
        check=True,
    )
    print(f"[Outro] Rendered {outro_mp4}")


def main() -> None:
    fonts = ensure_fonts()
    hero_jpg = ROOT / "public" / "hero_hardware.jpg"
    banner_jpg = ROOT / "public" / "og-banner.jpg"
    intro_mp4 = OUT_DIR / "01_intro.mp4"
    live_mp4 = OUT_DIR / "02_live.mp4"
    outro_mp4 = OUT_DIR / "03_outro.mp4"
    concat_txt = OUT_DIR / "concat.txt"
    final_mp4 = OUT_DIR / "openui_synthrack_demo.mp4"

    render_intro_and_banner(intro_mp4, banner_jpg, hero_jpg, fonts)
    capture_live_synthrack(live_mp4, fonts)
    render_outro(outro_mp4, hero_jpg, fonts)

    concat_txt.write_text(
        f"file '{intro_mp4.name}'\n"
        f"file '{live_mp4.name}'\n"
        f"file '{outro_mp4.name}'\n"
    )
    subprocess.run(
        [
            "ffmpeg", "-y", "-loglevel", "error",
            "-f", "concat", "-safe", "0", "-i", str(concat_txt),
            "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p",
            "-c:a", "aac", "-b:a", "192k", "-ar", str(SR),
            "-movflags", "+faststart",
            str(final_mp4),
        ],
        check=True,
    )
    print(f"[Master] COMPLETE: {final_mp4} ({final_mp4.stat().st_size:,} bytes)")


if __name__ == "__main__":
    main()
