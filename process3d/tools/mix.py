"""Voice + upbeat music bed + synthesised SFX -> episodes/<ep>/mix.wav (48 kHz, mastered to about -14 LUFS).

usage: python3 process3d/tools/mix.py <ep>
Reads episodes/<ep>/voice.wav and cues.json (written by `node process3d/tools/render.mjs cues <ep>`).
Every sound is synthesised here: no downloads and no licences.
"""
import sys, os, json
import numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt, resample_poly

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "common"))
import sfx as S  # whoosh, pop, impact, riser

SR = 48000
R = np.random.default_rng(11)
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
t_ = lambda d: np.arange(int(d * SR)) / SR
lp = lambda x, f: sosfilt(butter(2, f, btype="low", fs=SR, output="sos"), x)
hp = lambda x, f: sosfilt(butter(2, f, btype="high", fs=SR, output="sos"), x)
bp = lambda x, lo, hi: sosfilt(butter(2, [lo, hi], btype="band", fs=SR, output="sos"), x)
norm = lambda x, p=0.9: x / (np.max(np.abs(x)) or 1) * p
noise = lambda d: R.standard_normal(int(d * SR))


def env(n, a=0.01, r=0.2):
    t = np.arange(n) / SR
    return np.minimum(1, t / max(a, 1e-4)) * np.exp(-t / r)


def fade(x, a=0.05, b=0.15):
    n = len(x); e = np.ones(n)
    ia, ib = min(n, int(a * SR)), min(n, int(b * SR))
    e[:ia] = np.linspace(0, 1, ia); e[n - ib:] *= np.linspace(1, 0, ib)
    return x * e


def pluck(f, d=0.5, bright=0.5):
    t = t_(d)
    x = np.sin(2 * np.pi * f * t) + bright * 0.5 * np.sin(4 * np.pi * f * t) + bright * 0.2 * np.sin(6 * np.pi * f * t)
    return x * env(len(t), 0.004, d / 4)


# ---------------------------------------------------------------- one-shots and loops
def chime(d=1.2):
    return norm(sum(pluck(f, d, 0.2) * g for f, g in [(1568, 1), (2093, 0.7), (2637, 0.5), (3136, 0.35)]), 0.6)
def swish(d=0.25):
    return norm(fade(bp(noise(d), 2500, 9000) * np.hanning(int(d * SR)), 0.01, 0.05), 0.5)
def stamp():
    x = S.impact(0.5) * 0.8; x[:int(0.12 * SR)] += lp(noise(0.12), 900) * env(int(0.12 * SR), 0.001, 0.03) * 2
    return norm(x, 0.9)
def pour(d=1.0):
    g = np.zeros(int(d * SR))
    for _ in range(int(d * 900)):   # thousands of tiny grain ticks
        a = R.integers(0, len(g) - 200); g[a:a + 120] += R.standard_normal(120) * np.exp(-np.arange(120) / 25) * R.uniform(0.2, 1)
    return norm(fade(hp(g, 1800), 0.08, 0.2), 0.5)
def splash():
    return norm(lp(noise(0.8), 3000) * env(int(0.8 * SR), 0.005, 0.18), 0.7)
def water(d):
    x = bp(noise(d), 300, 1500) * (0.6 + 0.4 * np.sin(2 * np.pi * 1.6 * t_(d)))
    for _ in range(int(d * 6)):   # bloops
        a = R.integers(0, max(1, int((d - 0.1) * SR))); f0 = R.uniform(300, 700); tt = t_(0.06)
        x[a:a + len(tt)] += np.sin(2 * np.pi * (f0 + 3000 * tt) * tt) * np.hanning(len(tt)) * 3
    return norm(fade(x, 0.2, 0.4), 0.45)
def rain(d):
    return norm(fade(hp(noise(d), 3000) * (0.5 + 0.5 * R.random(int(d * SR)) ** 8), 0.3, 0.5), 0.4)
def fire(d):
    x = lp(noise(d), 500) * 2 + bp(noise(d), 800, 2500) * 0.4
    for _ in range(int(d * 5)):   # crackles
        a = R.integers(0, max(1, int((d - 0.02) * SR))); x[a:a + 300] += R.standard_normal(300) * np.exp(-np.arange(300) / 40) * 4
    return norm(fade(x, 0.4, 0.6), 0.5)
def tick(d):
    x = np.zeros(int(d * SR)); click = hp(noise(0.01), 3000) * env(int(0.01 * SR), 0.0005, 0.002)
    for k in np.arange(0, d - 0.02, 0.09):   # fast clock: time flying
        a = int(k * SR); x[a:a + len(click)] += click * (1 if int(k / 0.09) % 2 else 0.6)
    return norm(x, 0.6)
def thud():
    return norm(lp(S.impact(0.4), 400), 0.8)
def sizzle(d=1.0):
    return norm(fade(hp(noise(d), 4000) * (0.4 + 0.6 * R.random(int(d * SR))), 0.05, 0.6), 0.5)
def blow(d=0.7):
    x = bp(noise(d), 200, 1200) * np.sin(np.linspace(0, np.pi, int(d * SR))) ** 0.7
    return norm(x, 0.6)
def shatter():
    x = np.zeros(int(1.4 * SR))
    x[:len(S.impact(0.4))] += S.impact(0.4) * 0.5
    for _ in range(90):
        a = R.integers(0, int(0.9 * SR)); f = R.uniform(2500, 7000); tt = t_(0.12)
        x[a:a + len(tt)] += np.sin(2 * np.pi * f * tt) * env(len(tt), 0.0005, 0.03) * R.uniform(0.2, 1) * np.exp(-a / SR * 2)
    x += hp(noise(1.4), 3000) * env(int(1.4 * SR), 0.001, 0.15) * 0.8
    return norm(x, 0.9)
def rewind():
    d = 0.6; t = t_(d); f = 300 + 2500 * (t / d) ** 2
    return norm(fade(np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.4 + bp(noise(d), 1500, 6000) * 0.6, 0.02, 0.1), 0.55)
def tink():
    return norm(sum(pluck(f, 0.9, 0.1) * g for f, g in [(2400, 1), (5900, 0.5), (3700, 0.4)]), 0.7)
SOUNDS = {"whoosh": lambda d: S.whoosh(0.45), "swish": lambda d: swish(), "pop": lambda d: S.pop(0.12), "chime": lambda d: chime(),
          "stamp": lambda d: stamp(), "pour": pour, "splash": lambda d: splash(), "water": water, "rain": rain, "fire": fire,
          "tick": tick, "thud": lambda d: thud(), "sizzle": sizzle, "blow": lambda d: blow(), "shatter": lambda d: shatter(),
          "rewind": lambda d: rewind(), "tink": lambda d: tink(), "riser": lambda d: S.riser(1.0)}


def music(d, bpm=100):
    """Bright, bouncy bed in C major (C G Am F): marimba arpeggio, bass, kick, clap, shaker."""
    beat = 60 / bpm; out = np.zeros(int((d + 1) * SR))
    prog = [[261.6, 329.6, 392.0], [196.0, 246.9, 293.7], [220.0, 261.6, 329.6], [174.6, 220.0, 261.6]]
    pattern = [0, 1, 2, 1, 0, 2, 1, 2]
    kick = lp(S.impact(0.3), 160) * 0.9
    clap = bp(noise(0.12), 900, 4000) * env(int(0.12 * SR), 0.002, 0.04) * 0.5
    shk = hp(noise(0.05), 6000) * env(int(0.05 * SR), 0.003, 0.012) * 0.18
    def add(x, at, g=1.0):
        a = int(at * SR); b = min(len(out), a + len(x))
        if a < len(out): out[a:b] += x[:b - a] * g
    n8 = int(d / (beat / 2)) + 1
    for i in range(n8):
        tt = i * beat / 2; ch = prog[(i // 8) % 4]
        add(pluck(ch[pattern[i % 8]] * 2, 0.45, 0.6), tt, 0.16)
        if i % 2 == 0: add(pluck(ch[0] / 2, 0.5, 0.2), tt, 0.32 if i % 4 == 0 else 0.2)
        if i % 4 == 0: add(kick, tt, 0.5)
        if i % 8 == 4: add(clap, tt, 0.5)
        add(shk, tt, 1.0); add(shk, tt + beat / 4, 0.6)
    return lp(out, 7000)[: int(d * SR)]


def main():
    ep = os.path.join(ROOT, "episodes", sys.argv[1])
    cues = json.load(open(os.path.join(ep, "cues.json")))
    D = cues["duration"]; n = int(D * SR)
    v, vsr = sf.read(os.path.join(ep, "voice.wav"), dtype="float32")
    if v.ndim > 1: v = v.mean(1)
    v = resample_poly(v, SR, vsr)
    voice = np.zeros(n); voice[: min(n, len(v))] = v[:n]
    m = cues.get("music", {})
    bed = music(D, m.get("bpm", 100))
    # duck the bed under the voice (smoothed envelope), and cut it dead on the shock moments
    ve = np.convolve(np.abs(voice), np.ones(int(0.05 * SR)) / int(0.05 * SR), "same")
    ve = np.convolve((ve > 0.01).astype(float), np.ones(int(0.25 * SR)) / int(0.25 * SR), "same")
    gain = 1 - m.get("duck", 0.45) * np.clip(ve, 0, 1)
    for a, b in m.get("cutAt", []):
        ia, ib = int(a * SR), int(b * SR); gain[ia:ib] = 0
        k = int(0.3 * SR); gain[ib:ib + k] *= np.linspace(0, 1, len(gain[ib:ib + k]))
    bed = bed * gain * 0.3 * m.get("level", 1.0)   # level 0 = no music bed (Zack D style)
    fx = np.zeros(n + SR * 2)
    for c in cues["sfx"]:
        if "f" in c:   # file cue (e.g. generated crowd), mono-mixed and resampled
            s, fsr = sf.read(os.path.join(ep, c["f"]), dtype="float32"); s = s.mean(1) if s.ndim > 1 else s
            s = resample_poly(s, SR, fsr)[: int(c.get("d", 99) * SR)]
            s = fade(s, 0.01, min(0.5, len(s) / SR / 3))
        else: s = SOUNDS[c["s"]](c.get("d", 1.0))
        a = int(c["t"] * SR)
        if a < 0: s = s[-a:]; a = 0
        b = min(len(fx), a + len(s)); fx[a:b] += s[: b - a] * c.get("g", 0.5)
    mix = voice * 1.0 + bed + fx[:n] * 0.55
    mix = fade(mix, 0.01, 0.25)
    try:
        import pyloudnorm as pyln
        lufs = pyln.Meter(SR).integrated_loudness(mix); mix = mix * 10 ** ((-14 - lufs) / 20); msg = f"{lufs:.1f} LUFS -> -14"
    except ImportError:
        mix = mix / (np.sqrt(np.mean(mix ** 2)) or 1) * 0.2; msg = "rms-normalised (pyloudnorm not installed)"
    mix = np.tanh(mix) * 0.97   # soft limiter: peaks stay below 0 dBFS
    sf.write(os.path.join(ep, "mix.wav"), mix.astype(np.float32), SR)
    print(f"mix.wav {D:.1f}s, {len(cues['sfx'])} sfx, {msg}, peak {np.max(np.abs(mix)):.2f}")


if __name__ == "__main__":
    main()
