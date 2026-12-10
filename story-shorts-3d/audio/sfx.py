"""Synthesized sound effects (numpy / scipy only, no samples, no licences to track). Every function returns a
stereo float array (2, n) at dsp.SR, peak-free (the mixer sets levels by loudness, not by peak).

  whoosh  whip    impact  boom    slap    pop     tick    ding    riser   heartbeat
  crowd   gasp    murmur_rise     siren   cuffs   step    footsteps       market  birds   door_slam

All are seeded: the same call gives the same sound (renders are reproducible)."""
import numpy as np
from dsp import SR, ns, tt, rng, lp, hp, bp, reson, resbank, colored, smooth_noise, ramp, fades, curve, pan, st, widen, make_ir, convolve_st, phase, dbg

TAU = 2 * np.pi


def _env(n, a, d, curve_k=3.0):
    """attack (s) then exponential-ish decay over d (s)"""
    e = np.ones(n)
    na = max(1, ns(a))
    e[:na] = np.linspace(0, 1, na)
    t = np.arange(n - na) / SR
    e[na:] = np.exp(-curve_k * t / max(d, 1e-3))
    return e


def _room(x, rt=0.5, seed=3, wet=0.18):
    ir = make_ir(rt, seed)
    w = convolve_st(st(x), ir)[:, : st(x).shape[1]]
    return st(x) * (1 - wet) + w * wet


# ------------------------------------------------------------------ transitions / UI
def whoosh(dur=0.45, seed=1, bright=1.0, dirn=1.0):
    """air whoosh: noise through a sweeping band-pass, panned across with the move"""
    r = rng(seed); n = ns(dur); x = colored(n, r, 0.6)
    u = np.linspace(0, 1, n)
    env = np.sin(np.pi * u) ** 1.6 * (0.6 + 0.4 * u)
    out = np.zeros(n)
    blocks = 48
    for k in range(blocks):  # piecewise band-pass sweep (cheap time-varying filter)
        a, b = k * n // blocks, (k + 1) * n // blocks
        fc = (500 + 3800 * bright * np.sin(np.pi * (a / n)) ** 2)
        seg = bp(x[max(0, a - 2048): b], fc * 0.6, min(fc * 1.7, 18000))[-(b - a):]
        out[a:b] = seg
    out *= env
    L = out * (0.5 - 0.45 * dirn * (u - 0.5)); R = out * (0.5 + 0.45 * dirn * (u - 0.5))
    return fades(np.stack([L, R]) * 2, 0.005, 0.03)


def whip(seed=2, dirn=1.0):
    w = whoosh(0.4, seed, 1.3, dirn); h = impact(0.4, seed, low=False)
    w[:, ns(0.16): ns(0.16) + h.shape[1]] += 0.45 * h[:, : w.shape[1] - ns(0.16)]  # the cut lands mid-whoosh
    return w


def impact(dur=0.6, seed=4, low=True):
    """hit: click transient + body thump (+ sub drop when low)"""
    r = rng(seed); n = ns(dur); t = tt(dur)
    click = hp(colored(n, r, 0.3), 1800) * _env(n, 0.0005, 0.012, 4)
    body = lp(colored(n, r, 1.5), 700) * _env(n, 0.001, 0.08, 3)
    y = 0.6 * click + 0.9 * body
    if low:
        f = 90 * np.exp(-t * 6) + 42
        y += 0.9 * np.sin(phase(f)) * _env(n, 0.002, 0.35, 3)
    return _room(fades(y, 0.0005, 0.05), 0.6, seed, 0.15)


def boom(dur=1.4, seed=5):
    """cinematic sub boom for punch-ins"""
    t = tt(dur); n = len(t); r = rng(seed)
    f = 70 * np.exp(-t * 2.5) + 34
    y = np.sin(phase(f)) * _env(n, 0.004, 0.7, 3) + 0.25 * lp(colored(n, r, 2.0), 300) * _env(n, 0.002, 0.25, 3)
    return st(fades(y, 0.002, 0.2))


def slap(seed=7):
    """a sharp open-hand slap: bright crack + skin smack + short room slap-back (used under an implied, unseen hit)"""
    r = rng(seed); dur = 0.9; n = ns(dur); t = tt(dur)
    crack = bp(colored(n, r, 0.2), 1500, 9000) * _env(n, 0.0003, 0.018, 5)
    smack = bp(colored(n, r, 0.8), 300, 2500) * _env(n, 0.0008, 0.05, 4)
    thud = np.sin(phase(180 * np.exp(-t * 30) + 90)) * _env(n, 0.001, 0.04, 4)
    y = 1.0 * crack + 0.8 * smack + 0.35 * thud
    return _room(fades(y, 0.0002, 0.1), 0.9, seed, 0.28)


def pop(seed=8, f0=900):
    t = tt(0.12); n = len(t)
    y = np.sin(phase(f0 * np.exp(-t * 18) + 300)) * _env(n, 0.001, 0.05, 4)
    return st(fades(y, 0.001, 0.02))


def tick(seed=9, f=2400):
    n = ns(0.05); r = rng(seed)
    y = reson(colored(n, r, 0.0), f, 30) * _env(n, 0.0003, 0.012, 5)
    return st(y / (np.abs(y).max() + 1e-9))


def ding(f=1320, dur=1.2):
    t = tt(dur); n = len(t)
    y = sum(a * np.sin(TAU * f * k * t) * np.exp(-t * (3 + 2 * k)) for k, a in [(1, 1), (2.76, 0.4), (5.4, 0.15)])
    return st(fades(y * _env(n, 0.001, dur, 1), 0.001, 0.05))


def riser(dur=2.0, seed=10):
    """tension swell: noise + rising tone, stops dead at the end"""
    r = rng(seed); t = tt(dur); n = len(t); u = t / dur
    noise = colored(n, r, 0.8)
    out = np.zeros(n); blocks = 32
    for k in range(blocks):
        a, b = k * n // blocks, (k + 1) * n // blocks
        fc = 300 + 5000 * (a / n) ** 2
        out[a:b] = bp(noise[max(0, a - 2048): b], fc * 0.7, min(fc * 1.5, 18000))[-(b - a):]
    tone = np.sin(phase(110 * 2 ** (u * 2))) * 0.35 + np.sin(phase(220 * 2 ** (u * 2) * 1.003)) * 0.2
    y = (out * 0.8 + tone) * u ** 2.2
    return widen(fades(y, 0.05, 0.004), r, 9, 0.6)


def heartbeat(beats=4, bpm=62, seed=11):
    t0 = 60 / bpm; dur = beats * t0 + 0.4; n = ns(dur); y = np.zeros(n)
    for b in range(beats):
        for off, a in [(0, 1.0), (0.22, 0.65)]:
            i = ns(b * t0 + off); m = ns(0.25); tt_ = np.arange(m) / SR
            y[i:i + m] += a * np.sin(phase(55 * np.exp(-tt_ * 8) + 38))[: len(y[i:i + m])] * np.exp(-tt_ * 18)[: len(y[i:i + m])]
    return st(lp(y, 200))


# ------------------------------------------------------------------ people
def _voice(n, r, f0, rate=4.5, bright=1.0):
    """one babbling voice: glottal buzz with drifting pitch through moving formants, syllable AM"""
    t = np.arange(n) / SR
    pitch = f0 * (1 + 0.08 * smooth_noise(n, r, 1.5)) * (1 + 0.04 * np.sin(TAU * 5.5 * t))
    buzz = np.sign(np.sin(phase(pitch))) * 0.5 + 0.5 * colored(n, r, 1.0) * 0.3
    out = np.zeros(n); blocks = max(1, int(n / SR * rate * 2))
    for k in range(blocks):  # each syllable: a vowel (two formants)
        a, b = k * n // blocks, (k + 1) * n // blocks
        F1, F2 = r.uniform(300, 850), r.uniform(900, 2400) * bright
        seg = buzz[max(0, a - 1024): b]
        out[a:b] = (reson(seg, F1, 6) + 0.6 * reson(seg, F2, 9))[-(b - a):]
    syl = np.clip(0.55 + 0.45 * np.sin(TAU * rate * t + r.uniform(0, TAU)) + 0.35 * smooth_noise(n, r, 2.0), 0, 1) ** 1.5
    phr = np.clip(0.4 + 0.8 * smooth_noise(n, r, 0.35), 0, 1)  # phrases and pauses
    return lp(out * syl * phr, 3500)


def crowd(dur=6.0, voices=18, seed=12, excite=0.0):
    """crowd babble bed: many distant voices, stereo spread, slight room. excite 0..1 = calmer..agitated"""
    r = rng(seed); n = ns(dur); out = np.zeros((2, n))
    for v in range(voices):
        f0 = r.choice([r.uniform(95, 140), r.uniform(170, 260)]) * (1 + 0.25 * excite)
        y = _voice(n, r, f0, 4.0 + 2.5 * excite + r.uniform(-0.5, 0.5), 1 + 0.2 * excite)
        y /= np.std(y) + 1e-9
        out += pan(y * r.uniform(0.4, 1.0), r.uniform(-0.9, 0.9))
    out = np.stack([lp(hp(c, 160), 3000 + 1500 * excite) for c in out])
    return _room(out / voices ** 0.5, 0.8, seed, 0.3)


def gasp(seed=13, people=9):
    """crowd gasp: sharp collective inhale ('hhuh!'), many breaths slightly offset"""
    r = rng(seed); dur = 1.1; n = ns(dur); out = np.zeros((2, n))
    for p in range(people):
        d = r.uniform(0, 0.08); m = ns(0.45); i = ns(d)
        x = colored(m, r, 0.5)
        x = reson(x, r.uniform(700, 1300), 3) + 0.7 * reson(x, r.uniform(1800, 2800), 4) + 0.3 * hp(x, 3000)
        u = np.linspace(0, 1, m)
        e = np.clip(u / 0.12, 0, 1) ** 0.6 * np.exp(-np.clip(u - 0.12, 0, None) * 9)
        y = np.zeros(n); y[i:i + m] = (x * e)[: len(y[i:i + m])]
        out += pan(y / (np.std(x) + 1e-9), r.uniform(-0.8, 0.8)) * r.uniform(0.5, 1)
    return _room(out / people ** 0.5, 0.7, seed, 0.25)


def murmur_rise(dur=3.0, seed=14):
    """the crowd reacting: starts silent, swells into agitated murmur"""
    c = crowd(dur, 16, seed, excite=0.8)
    return c * curve(c.shape[1], [(0, 0), (dur * 0.5, 0.7), (dur, 1.0)])


def step(seed=15, surface="stone"):
    r = rng(seed); n = ns(0.16)
    heel = lp(colored(n, r, 1.0), 900) * _env(n, 0.001, 0.03, 4)
    scuff = bp(colored(n, r, 0.5), 1500, 6000) * _env(n, 0.004, 0.05, 3) * 0.3
    return st(fades(heel + scuff, 0.0005, 0.03))


def footsteps(dur=2.0, rate=1.9, seed=16, pan_p=0.0):
    n = ns(dur); y = np.zeros((2, n)); r = rng(seed); k = 0
    while (t := k / rate) < dur - 0.2:
        place(y, pan(step(seed + k)[0] * r.uniform(0.7, 1.0), pan_p), t + r.uniform(-0.015, 0.015)); k += 1
    return y


def place(buf, x, t, gain=1.0):
    x = st(x); i = ns(t); a, b = max(0, i), min(buf.shape[1], i + x.shape[1])
    if b > a: buf[:, a:b] += gain * x[:, a - i: b - i]


# ------------------------------------------------------------------ police
def siren(dur=5.0, seed=17, approach=True, kind="wail"):
    """police siren: wail (slow sweep) or yelp (fast), square-ish tone through a horn; approaching = louder + brighter"""
    t = tt(dur); n = len(t); u = t / dur
    if kind == "wail":
        f = 700 + 650 * (0.5 - 0.5 * np.cos(TAU * t / 3.2))
    else:
        f = 700 + 650 * (0.5 - 0.5 * np.cos(TAU * t * 3.0))
    ph = phase(f)
    y = np.tanh(2.5 * np.sin(ph)) + 0.3 * np.tanh(2 * np.sin(2 * ph + 0.3))
    y = reson(y, 1400, 2) * 0.6 + bp(y, 500, 4000) * 0.7
    g = (0.25 + 0.75 * u ** 1.5) if approach else np.ones(n)
    y = y * g
    if approach:  # the far siren is duller
        y = lp(y, 2500) * (1 - u) + y * u
    return _room(widen(fades(y, 0.3, 0.3), rng(seed), 7, 0.4), 1.4, seed, 0.3)


def cuffs(seed=18):
    """handcuffs: two ratchet bursts of metal clicks + a ring"""
    r = rng(seed); dur = 0.9; n = ns(dur); y = np.zeros(n)
    times = [0.0, 0.035, 0.065, 0.09, 0.112, 0.40, 0.432, 0.46, 0.485]
    modes = [(3100, 0.6, 30), (4700, 0.4, 40), (6900, 0.25, 50), (8800, 0.15, 60)]
    for k, t0 in enumerate(times):
        m = ns(0.12); x = colored(m, r, 0.0) * _env(m, 0.0001, 0.004, 5)
        ring = resbank(x, [(f * r.uniform(0.97, 1.03), q, a) for f, a, q in modes])
        i = ns(t0); y[i:i + m] += ring[: len(y[i:i + m])] * (1.0 if k in (0, 5) else 0.6)
    return _room(st(y / (np.abs(y).max() + 1e-9)), 0.5, seed, 0.15)


def door_slam(seed=19):
    return impact(0.9, seed, low=True)


# ------------------------------------------------------------------ ambience
def birds(dur=6.0, seed=20, rate=0.8):
    r = rng(seed); n = ns(dur); y = np.zeros((2, n)); t = 0.3
    while t < dur - 0.5:
        k = int(r.integers(2, 5)); f0 = r.uniform(2800, 4200)
        for j in range(k):
            m = ns(0.07); tt_ = np.arange(m) / SR
            f = f0 * (1 + 0.25 * np.sin(np.pi * tt_ / 0.07)) * r.uniform(0.95, 1.05)
            s = np.sin(phase(f)) * np.sin(np.pi * tt_ / 0.07) ** 2
            place(y, pan(s, r.uniform(-0.7, 0.7)), t + j * 0.09, 0.5)
        t += r.exponential(1 / rate) + 0.4
    return y


def market(dur=10.0, seed=21, excite=0.0):
    """open-air market bed: crowd babble + birds + distant cart / crate knocks"""
    r = rng(seed)
    y = crowd(dur, 22, seed, excite) * 1.0 + birds(dur, seed + 1) * 0.12
    t = 0.7
    while t < dur - 0.5:
        place(y, pan(impact(0.3, int(r.integers(0, 999)), low=False)[0] * 0.12, r.uniform(-0.8, 0.8)), t)
        t += r.uniform(0.8, 2.6)
    return y


# ------------------------------------------------------------------ football
def ball_kick(seed=30, hard=1.0):
    """boot on a leather ball: sharp slap transient + a hollow 'thock' (ball cavity resonance) + a little turf thud"""
    r = rng(seed); dur = 0.45; n = ns(dur); t = tt(dur)
    click = bp(colored(n, r, 0.2), 1500, 7000) * _env(n, 0.0003, 0.008, 4)
    shell = resbank(colored(n, r, 0.8) * _env(n, 0.0005, 0.02, 4), [(260, 9, 1.0), (520, 7, 0.45), (910, 6, 0.2)])
    thud = np.sin(phase(110 * np.exp(-t * 18) + 55)) * _env(n, 0.001, 0.09, 3)
    turf = lp(colored(n, r, 1.0), 900) * _env(n, 0.004, 0.06, 3)
    y = 0.7 * click * hard + 0.9 * shell / (np.std(shell) + 1e-9) * 0.25 + 0.8 * thud + 0.3 * turf
    return _room(fades(y, 0.0003, 0.05), 0.9, seed, 0.12)


def net_swish(seed=31, dur=0.9):
    """ball into the net: a rush of rope rustle (band noise, fast attack) + soft rattle of the frame"""
    r = rng(seed); n = ns(dur)
    rust = bp(colored(n, r, 0.4), 1800, 7500) * _env(n, 0.012, 0.35, 3)
    gr = np.zeros(n); k = 0.0
    while k < 0.4:
        i = ns(0.02 + k); m = ns(0.01)
        if i + m < n: gr[i:i + m] += bp(colored(m, r, 0.2), 2500, 9000) * np.hanning(m) * r.uniform(0.3, 1) * np.exp(-k * 5)
        k += r.uniform(0.008, 0.03)
    body = lp(colored(n, r, 1.2), 400) * _env(n, 0.01, 0.15, 3)
    y = rust + 0.8 * gr + 0.5 * body
    return _room(widen(fades(y, 0.002, 0.08), r, 9, 0.6), 0.9, seed, 0.2)


def whistle(seed=32, dur=0.55, blasts=1):
    """referee's pea whistle: ~2.9 kHz tone with the pea's fast trill (amplitude + pitch flutter), breathy edge"""
    r = rng(seed); total = dur * blasts + 0.12 * (blasts - 1) + 0.3; out = np.zeros(ns(total))
    for b in range(blasts):
        n = ns(dur); t = tt(dur)
        trill = 1 + 0.5 * np.sin(TAU * 38 * t + r.uniform(0, 6))
        f = 2900 * (1 + 0.012 * np.sin(TAU * 38 * t)) * (1 + 0.01 * np.minimum(1, t / 0.05))
        y = np.sin(phase(f)) * trill + 0.25 * np.sin(phase(2 * f)) + 0.2 * bp(colored(n, r, 0.3), 2400, 5200)
        y *= np.minimum(1, t / 0.015) * np.minimum(1, (dur - t) / 0.06)
        i = ns(b * (dur + 0.12)); out[i:i + n] += y
    return _room(out, 1.6, seed, 0.3)


def roar(dur=4.0, seed=33, peak=0.25):
    """stadium goal roar: a big crowd jumping from murmur to full cheer (fast swell ~0.25 s), holding, then slowly
    settling; many excited voices + a broad noise wash (the bowl) + a few whistles and claps"""
    r = rng(seed); n = ns(dur); u = np.arange(n) / SR
    env = np.clip(u / peak, 0, 1) ** 0.7 * np.exp(-np.clip(u - peak - 0.6, 0, None) / (dur * 0.45))
    v = crowd(dur, voices=34, seed=seed, excite=1.0)[:, :n]
    wash = np.stack([bp(colored(n, r, 0.9), 250, 4200) for _ in range(2)])
    y = (v / (np.std(v) + 1e-9) + 0.9 * wash / (np.std(wash) + 1e-9)) * env
    for k in range(10):  # claps
        i = ns(r.uniform(0.3, dur * 0.7)); m = ns(0.02)
        if i + m < n: y[:, i:i + m] += 0.6 * hp(colored(m, r, 0.1), 1200) * np.hanning(m) * r.uniform(0.3, 1)
    return _room(fades(y, 0.01, 0.4), 1.8, seed, 0.35)


def stadium(dur=10.0, seed=34, excite=0.35):
    """night stadium bed: a big distant crowd murmur + the bowl's air (low noise) + occasional chant swells"""
    r = rng(seed); n = ns(dur)
    v = crowd(dur, voices=30, seed=seed, excite=excite)[:, :n]
    air = np.stack([lp(colored(n, r, 1.4), 500) for _ in range(2)])
    sw = 1 + 0.35 * np.sin(TAU * np.arange(n) / SR / 3.7 + r.uniform(0, 6)) ** 2
    y = v / (np.std(v) + 1e-9) * sw + 0.5 * air / (np.std(air) + 1e-9)
    return _room(y, 2.0, seed, 0.4)


def squeak(seed=40, up=True, dur=0.22):
    """comic rubber-toy squeak / honk for punchlines (the reference's 'quack' stinger): nasal pitch glide"""
    t = tt(dur); n = len(t)
    f = (620 + 520 * (t / dur) ** 0.6) if up else (1150 - 520 * (t / dur) ** 0.6)
    y = np.sign(np.sin(phase(f))) * 0.35 + np.sin(phase(f * 2)) * 0.4
    y = bp(y, 500, 4200) * _env(n, 0.01, dur * 0.85, 2)
    return st(fades(y / (np.abs(y).max() + 1e-9), 0.005, 0.03))


def bounce(seed=41, hard=0.6):
    """ball bounce / light touch on turf: hollow thock without the boot slap"""
    return ball_kick(seed, hard * 0.15)


def zap(dur=0.32, seed=40, f0=3200, f1=380):
    """laser shot: a fast descending chirp with buzzy harmonics, a click attack and a short sizzle tail"""
    r = rng(seed); t = tt(dur); u = t / dur
    f = f1 + (f0 - f1) * np.exp(-u * 5.0)
    ph = phase(f)
    tone = np.sin(ph) * 0.6 + np.sign(np.sin(ph * 0.5)) * 0.18 + np.sin(ph * 2.01) * 0.2
    sizzle = hp(colored(len(t), r, 0.2), 3000) * 0.25 * np.exp(-u * 3)
    y = (tone + sizzle) * np.exp(-u * 4.2)
    return widen(fades(y, 0.002, 0.03), r, 7, 0.4)

def rewind(dur=1.2, seed=41):
    """tape rewind: warbling high squeal + chattering descending blips"""
    r = rng(seed); t = tt(dur); u = t / dur
    f = 900 + 1400 * u + 120 * np.sin(TAU * 7 * t)
    y = np.sin(phase(f)) * 0.35 + np.sin(phase(f * 1.5)) * 0.15
    chat = np.zeros_like(t)
    for k in range(int(dur * 22)):
        a = int((k / 22) * SR)
        n = min(len(t) - a, int(0.03 * SR))
        if n > 0: chat[a:a + n] += np.sin(TAU * (2400 - 60 * k) * np.arange(n) / SR) * np.exp(-np.arange(n) / (0.008 * SR)) * 0.5
    y = (y + chat + hp(colored(len(t), r, 0.4), 2000) * 0.08) * np.minimum(1, u * 8) * np.minimum(1, (1 - u) * 10)
    return widen(fades(y, 0.01, 0.02), r, 9, 0.5)

def teleport(dur=0.6, seed=42):
    """shimmering upward sweep + a bright ping (appearance in a flash)"""
    r = rng(seed); t = tt(dur); u = t / dur
    y = np.zeros_like(t)
    for k, m in enumerate([1, 1.5, 2, 3]):
        y += np.sin(phase((500 + 2500 * u ** 1.5) * m * (1 + 0.004 * k))) * 0.25 / (k + 1)
    ping = np.sin(TAU * 2600 * t) * np.exp(-np.maximum(0, t - dur * 0.6) / 0.08) * (t > dur * 0.6) * 0.5
    y = y * np.sin(np.pi * np.minimum(1, u / 0.7)) + ping
    return widen(fades(y, 0.01, 0.05), r, 11, 0.7)

def zapline(dur=0.9, seed=43):
    """electric crackle (lightning aura)"""
    r = rng(seed); t = tt(dur); n = len(t)
    y = np.zeros(n)
    for k in range(int(dur * 30)):
        a = int(r.uniform(0, n - 400)); m = int(r.uniform(80, 400))
        y[a:a + m] += hp(colored(m, r, 0.0), 1500) * r.uniform(0.3, 1.0)
    y += np.sin(phase(np.full(n, 120.0))) * 0.15
    return widen(fades(y * 0.7, 0.005, 0.05), r, 5, 0.6)

LIB = {"zap": zap, "rewind": rewind, "teleport": teleport, "zapline": zapline, "squeak": squeak, "bounce": bounce, "ball_kick": ball_kick, "net_swish": net_swish, "whistle": whistle, "roar": roar, "stadium": stadium, "whoosh": whoosh, "whip": whip, "impact": impact, "boom": boom, "slap": slap, "pop": pop, "tick": tick, "ding": ding,
       "riser": riser, "heartbeat": heartbeat, "crowd": crowd, "gasp": gasp, "murmur_rise": murmur_rise, "step": step,
       "footsteps": footsteps, "siren": siren, "cuffs": cuffs, "door_slam": door_slam, "birds": birds, "market": market}
