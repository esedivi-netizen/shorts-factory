"""script.txt -> voice.wav + words.json (offline Kokoro TTS, word timings estimated per sentence).

usage: python3 process3d/tools/voice.py EPISODE_DIR [voice] [speed]
Each line of script.txt is one sentence. Word times inside a sentence are spread by syllable weight
over the trimmed speech span, which is accurate enough for one-word captions and cuts.
"""
import sys, os, re, json
import numpy as np, soundfile as sf
from kokoro_onnx import Kokoro

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
ep = sys.argv[1]
voice = sys.argv[2] if len(sys.argv) > 2 else "am_michael"
speed = float(sys.argv[3]) if len(sys.argv) > 3 else 1.15
GAP = 0.10  # dead air between sentences: the references have almost none
k = Kokoro(os.path.join(ROOT, "assets/kokoro/kokoro.onnx"), os.path.join(ROOT, "assets/kokoro/voices.bin"))


def syl(w):
    w = re.sub(r"[^a-z]", "", w.lower()) or "x"
    n = len(re.findall(r"[aeiouy]+", w)) - (1 if w.endswith("e") and len(w) > 3 else 0)
    return max(1, n)


def trim(a, sr, thr=0.012):
    env = np.convolve(np.abs(a), np.ones(int(0.01 * sr)) / int(0.01 * sr), "same")
    idx = np.where(env > thr)[0]
    if not len(idx):
        return a
    return a[max(0, idx[0] - int(0.02 * sr)): idx[-1] + int(0.04 * sr)]


lines = [l.strip() for l in open(os.path.join(ep, "script.txt")) if l.strip()]
out, words, t, sr = [], [], 0.0, 24000
for li, l in enumerate(lines):
    a, sr = k.create(l, voice=voice, speed=speed, lang="en-us")
    a = trim(a, sr)
    dur = len(a) / sr
    toks = l.split()
    # punctuation inside a sentence = a short pause the TTS really makes
    wts = [syl(w) + (0.9 if re.search(r"[,.;:!?]$", w) else 0) for w in toks]
    tot, acc = sum(wts), 0.0
    for w, wt in zip(toks, wts):
        s = t + dur * acc / tot
        acc += wt
        e = t + dur * acc / tot
        words.append({"w": w, "s": round(s, 3), "e": round(e, 3), "line": li})
    out += [a, np.zeros(int(GAP * sr), dtype=np.float32)]
    t += dur + GAP
sf.write(os.path.join(ep, "voice.wav"), np.concatenate(out), sr)
json.dump({"duration": round(t, 3), "words": words}, open(os.path.join(ep, "words.json"), "w"), indent=0)
print(f"{len(lines)} lines, {len(words)} words, {t:.1f}s, {len(words) / t * 60:.0f} wpm")
print(" ".join(f"{i}:{w['w']}" for i, w in enumerate(words)))
