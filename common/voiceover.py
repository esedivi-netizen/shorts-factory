"""Script -> narrated voiceover with per-line timings (free, offline Kokoro TTS).

usage: python3 common/voiceover.py EPISODE_DIR [voice] [speed]
Reads EPISODE_DIR/script.txt (one sentence per line) and writes
EPISODE_DIR/voiceover.wav and EPISODE_DIR/timings.json.
"""
import sys, os, json
import numpy as np, soundfile as sf
from kokoro_onnx import Kokoro

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ep = sys.argv[1]
voice = sys.argv[2] if len(sys.argv) > 2 else "am_michael"
speed = float(sys.argv[3]) if len(sys.argv) > 3 else 1.12
k = Kokoro(os.path.join(ROOT, "assets/kokoro/kokoro.onnx"), os.path.join(ROOT, "assets/kokoro/voices.bin"))
lines = [l.strip() for l in open(os.path.join(ep, "script.txt")) if l.strip()]
out, segs, t, sr = [], [], 0.0, 24000
for l in lines:
    a, sr = k.create(l, voice=voice, speed=speed, lang="en-gb" if voice.startswith("b") else "en-us")
    segs.append({"text": l, "start": round(t, 3), "end": round(t + len(a) / sr, 3)})
    gap = np.zeros(int(0.18 * sr), dtype=np.float32)
    out += [a, gap]
    t += (len(a) + len(gap)) / sr
sf.write(os.path.join(ep, "voiceover.wav"), np.concatenate(out), sr)
json.dump(segs, open(os.path.join(ep, "timings.json"), "w"), indent=1)
print(f"{len(lines)} lines, {t:.1f}s")
