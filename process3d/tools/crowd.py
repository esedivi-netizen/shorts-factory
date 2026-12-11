"""Generated stadium sound (free, offline): Kokoro 'HAA-LAND!' chant from many voices + noise roar.
Writes episodes/<ep>/crowd_chant.wav and crowd_roar.wav (48 kHz mono) for file cues in mix.py:
  {"t": 3.0, "f": "crowd_chant.wav", "g": 0.4}
usage: python3 tools/crowd.py haaland"""
import os, sys, numpy as np, soundfile as sf
from scipy.signal import resample_poly, butter, sosfilt, fftconvolve
from kokoro_onnx import Kokoro

SR = 48000
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
rng = np.random.default_rng(7)


def bp(x, lo, hi): return sosfilt(butter(2, [lo, hi], "bandpass", fs=SR, output="sos"), x)


def reverb(x, sec=1.6, wet=0.5):
    n = int(sec * SR); ir = rng.standard_normal(n) * np.exp(-np.linspace(0, 7, n))
    ir = bp(ir, 200, 5000); ir /= np.abs(ir).sum() ** 0.5 * 20
    y = fftconvolve(x, ir)[: len(x)]
    return x * (1 - wet) + y * wet / (np.abs(y).max() + 1e-9) * np.abs(x).max()


def chant(k, reps=6, period=1.05):
    voices = [v for v in k.get_voices() if v[:2] in ("am", "bm", "af", "bf")][:14]
    out = np.zeros(int((reps * period + 2) * SR))
    for v in voices:
        for word, sp in (("Haaa-land!", 0.9), ("Ha-land!", 1.0)):
            a, sr = k.create(word, voice=v, speed=sp, lang="en-us")
            a = resample_poly(a, SR, sr)
            for ps in (0.94, 1.0, 1.07):           # pitch/time-shift copies = more people
                b = resample_poly(a, 100, int(100 * ps))
                for r in range(reps):
                    at = max(0, int((r * period + rng.uniform(-0.06, 0.06)) * SR))
                    seg = b * rng.uniform(0.4, 1.0); e = min(len(out), at + len(seg))
                    out[at:e] += seg[: e - at]
    out = bp(out, 150, 6000)
    out = reverb(out / np.abs(out).max(), 2.2, 0.6)
    return out / np.abs(out).max() * 0.9


def roar(d=4.0):
    n = int(d * SR); x = rng.standard_normal(n)
    body = bp(x, 300, 2500) + 0.5 * bp(rng.standard_normal(n), 2500, 6000)
    # many overlapping shouts: amplitude-modulated narrow bands
    for _ in range(40):
        f = rng.uniform(250, 900); s = bp(rng.standard_normal(n), f, f * 1.4)
        am = np.clip(np.sin(np.linspace(0, rng.uniform(2, 8), n) + rng.uniform(0, 6)), 0, 1)
        body += s * am * 0.6
    env = np.minimum(1, np.linspace(0, 1, n) / 0.15) * np.exp(-np.linspace(0, 1.3, n))
    y = reverb(body * env, 1.8, 0.4)
    return y / np.abs(y).max() * 0.9


if __name__ == "__main__":
    ep = os.path.join(ROOT, "process3d", "episodes", sys.argv[1])
    k = Kokoro(os.path.join(ROOT, "assets/kokoro/kokoro.onnx"), os.path.join(ROOT, "assets/kokoro/voices.bin"))
    sf.write(os.path.join(ep, "crowd_chant.wav"), chant(k).astype(np.float32), SR)
    sf.write(os.path.join(ep, "crowd_roar.wav"), roar().astype(np.float32), SR)
    print("crowd_chant.wav + crowd_roar.wav written")
