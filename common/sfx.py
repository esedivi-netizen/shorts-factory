"""Synthesised sound effects and music bed: no downloads, no licences needed."""
import numpy as np
from scipy.signal import butter, sosfilt

SR = 48000
rng = np.random.default_rng(7)


def _t(d):
    return np.arange(int(d * SR)) / SR


def _bp(x, lo, hi):
    return sosfilt(butter(2, [lo, hi], btype="band", fs=SR, output="sos"), x)


def _lp(x, f):
    return sosfilt(butter(2, f, btype="low", fs=SR, output="sos"), x)


def _norm(x, peak=0.9):
    m = np.max(np.abs(x)) or 1
    return x / m * peak


def whoosh(d=0.45):
    n = rng.standard_normal(int(d * SR))
    # sweep a band-pass upward by processing in short chunks
    out = np.zeros_like(n)
    chunks = 24
    L = len(n) // chunks
    for i in range(chunks):
        f = 300 + 4500 * (i / chunks) ** 1.5
        seg = n[i * L:(i + 1) * L + 256]
        out[i * L:i * L + len(seg)] += _bp(seg, f * 0.6, min(f * 1.6, 20000))[: len(out) - i * L]
    env = np.sin(np.linspace(0, np.pi, len(out))) ** 2
    return _norm(out * env, 0.5)


def impact(d=1.2):
    t = _t(d)
    f = 110 * np.exp(-t * 6) + 38
    body = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 3.5)
    click = _lp(rng.standard_normal(len(t)), 3000) * np.exp(-t * 40)
    return _norm(body + 0.5 * click, 0.95)


def whistle(d=0.7):
    t = _t(d)
    trill = 1 + 0.03 * np.sign(np.sin(2 * np.pi * 28 * t))
    x = np.sin(2 * np.pi * 3000 * trill * t) + 0.5 * np.sin(2 * np.pi * 3150 * trill * t)
    env = np.minimum(1, t * 40) * np.minimum(1, (d - t) * 15)
    return _norm(x * env, 0.35)


def scratch(d=0.5):
    t = _t(d)
    f = 900 * (1 - t / d) ** 2 + 120
    saw = 2 * ((np.cumsum(f) / SR) % 1) - 1
    x = _bp(saw + 0.6 * rng.standard_normal(len(t)), 200, 4000)
    return _norm(x * np.exp(-t * 3), 0.55)


def pop(d=0.12):
    t = _t(d)
    x = np.sin(2 * np.pi * (900 - 5000 * t) * t) * np.exp(-t * 45)
    return _norm(x, 0.5)


def crowd(d=4.0):
    n = rng.standard_normal(int(d * SR))
    x = _bp(n, 300, 2500) + 0.5 * _bp(rng.standard_normal(len(n)), 120, 600)
    t = _t(d)
    swell = 0.6 + 0.4 * np.sin(2 * np.pi * 0.4 * t) * np.sin(2 * np.pi * 0.17 * t + 1)
    env = np.minimum(1, t / 0.3) * np.minimum(1, (d - t) / 1.0)
    return _norm(x * swell * env, 0.5)


def riser(d=1.6):
    t = _t(d)
    n = rng.standard_normal(len(t))
    out = np.zeros_like(n)
    chunks = 32
    L = len(n) // chunks
    for i in range(chunks):
        f = 200 + 6000 * (i / chunks) ** 2
        seg = n[i * L:(i + 1) * L]
        out[i * L:i * L + len(seg)] = _bp(seg, f * 0.7, min(f * 1.4, 20000))
    tone = np.sin(2 * np.pi * np.cumsum(200 + 600 * (t / d) ** 2) / SR)
    return _norm((out + 0.4 * tone) * (t / d) ** 2, 0.45)


def music_bed(d, bpm=96):
    """Dark, tense pulse: kick + sub bass + minor pad + ticking hats."""
    t = _t(d)
    beat = 60 / bpm
    out = np.zeros_like(t)
    # pad: A minor -> F -> C -> G (2 bars each)
    chords = [[220, 261.6, 329.6], [174.6, 220, 261.6], [130.8, 196, 261.6], [196, 246.9, 293.7]]
    bar = beat * 4
    for i, c in enumerate(chords * int(d / (bar * 2 * 4) + 2)):
        s = i * bar * 2
        if s >= d:
            break
        seg = _t(min(bar * 2, d - s))
        tone = sum(np.sin(2 * np.pi * f * seg) + 0.3 * np.sin(2 * np.pi * f * 2.003 * seg) for f in c)
        env = np.minimum(1, seg / 0.8) * np.minimum(1, (seg[-1] - seg + 1e-3) / 0.8)
        a = int(s * SR)
        out[a:a + len(seg)] += 0.05 * tone * env
        # sub bass on root
        out[a:a + len(seg)] += 0.12 * np.sin(2 * np.pi * c[0] / 2 * seg) * env
    out = _lp(out, 2500)
    # kick on every beat, hat on off-beats
    k = impact(0.35) * 0.5
    h = _bp(rng.standard_normal(int(0.04 * SR)), 7000, 12000) * np.exp(-np.arange(int(0.04 * SR)) / SR * 120) * 0.12
    nb = int(d / beat)
    for b in range(nb):
        a = int(b * beat * SR)
        out[a:a + len(k)] += k[: len(out) - a]
        a2 = int((b + 0.5) * beat * SR)
        out[a2:a2 + len(h)] += h[: max(0, len(out) - a2)]
    return _norm(out, 0.5)


def mix(total, events, voice=None):
    """events: list of (time_seconds, sound_array, gain)."""
    out = np.zeros(int(total * SR) + SR)
    for when, snd, g in events:
        a = int(when * SR)
        b = min(len(out), a + len(snd))
        if a < len(out):
            out[a:b] += snd[: b - a] * g
    return out
