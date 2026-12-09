"""Mood cues synthesized from instruments.py (MIT, upstream). Each cue(dur, seed, hits=()) -> stereo (2, n).
Cues are written to loop / truncate cleanly at any length; the mixer fades their edges.

  light    - bouncy plucked arpeggio + brushes, major (everyday opening, setup)
  tension  - low minor drone + ticking pluck pulse, filter slowly opening (conflict building)
  build    - resolute minor->major pad with timpani hits on `hits` (people standing up, momentum)
  warm     - soft major pad + music box melody (aftermath, kindness, resolution)
  sting    - one dark low hit + cymbal swell (a reveal)
"""
import numpy as np
from dsp import SR, ns, rng, lp, hp, pan, st, widen, curve, fades
import instruments as I

m2f = I.m2f


def _put(buf, x, t, g=1.0, p=0.0):
    x = np.asarray(x, float)
    x = pan(x, p) if x.ndim == 1 else x
    i = ns(t)
    a, b = max(0, i), min(buf.shape[1], i + x.shape[1])
    if b > a:
        buf[:, a:b] += g * x[:, a - i: b - i]


def light(dur, seed=1, hits=(), bpm=104):
    r = rng(seed); n = ns(dur); y = np.zeros((2, n)); beat = 60 / bpm
    prog = [[60, 64, 67], [55, 59, 62], [57, 60, 64], [53, 57, 60]]  # C G Am F
    bar = 4 * beat; t = 0.0; k = 0
    while t < dur:
        ch = prog[k % 4]
        _put(y, I.pad([m2f(m - 12) for m in ch], bar, vel=0.22, r=r, att=0.2, rel=0.4, warm=700), t, 0.5)
        _put(y, I.pluck(m2f(ch[0] - 24), vel=0.6, r=r, dur=bar * 0.9, bright=0.3), t, 0.6, 0)
        arp = [ch[0], ch[1], ch[2], ch[1] + 12, ch[2], ch[1], ch[0] + 12, ch[2]]
        for j, m in enumerate(arp):
            _put(y, I.pluck(m2f(m), vel=0.45 + 0.1 * (j % 2 == 0), r=r, dur=0.6, bright=0.55), t + j * beat / 2, 0.42, -0.35 + 0.1 * j)
        for j in (1, 3):
            _put(y, I.brush(vel=0.35, r=r), t + j * beat, 0.5, 0.2)
        t += bar; k += 1
    return y


def tension(dur, seed=2, hits=(), bpm=92):
    r = rng(seed); n = ns(dur); y = np.zeros((2, n)); beat = 60 / bpm
    y += I.pad([m2f(38), m2f(45), m2f(50)], dur, vel=0.4, r=r, att=1.2, rel=0.6, warm=380)[:, :n] * 0.8
    t = 0.0; j = 0
    while t < dur:
        m = [50, 50, 53, 50, 52, 50, 49, 50][j % 8]
        _put(y, I.pluck(m2f(m - 12), vel=0.55, r=r, dur=0.35, bright=0.25), t, 0.5, 0.25 * (-1) ** j)
        t += beat / 2; j += 1
    # dissonant high glass from the middle on
    if dur > 4:
        hi = I.pad([m2f(75), m2f(76)], dur / 2, vel=0.12, r=r, att=dur / 3, rel=0.3, warm=3000)
        _put(y, hi, dur / 2, 0.5)
    open_ = curve(n, [(0, 0.55), (dur, 1.0)])
    return y * open_


def build(dur, seed=3, hits=(), bpm=88):
    r = rng(seed); n = ns(dur); y = np.zeros((2, n))
    seg = dur / 3
    for i, ch in enumerate([[50, 53, 57], [46, 50, 53], [48, 52, 55]]):  # Dm Bb C
        _put(y, I.pad([m2f(m) for m in ch] + [m2f(ch[0] - 12)], seg + 0.4, vel=0.32 + 0.06 * i, r=r, att=0.5, rel=0.6, warm=900 + 300 * i), i * seg, 0.7)
    for h in hits:
        _put(y, I.timpani(m2f(38), vel=0.9, r=r), h, 1.0)
        _put(y, I.pluck(m2f(50), vel=0.7, r=r, dur=0.8, bright=0.4), h, 0.4)
    return y


def warm(dur, seed=4, hits=(), bpm=76):
    r = rng(seed); n = ns(dur); y = np.zeros((2, n)); beat = 60 / bpm; bar = 4 * beat
    prog = [[53, 57, 60], [52, 55, 60], [50, 53, 57], [46, 50, 53]]  # F C/E Dm Bb
    mel = [72, 69, 67, 69, 72, 74, 72, 69, 65, 67, 69, 67, 65, 62, 65, 65]
    t = 0.0; k = 0
    while t < dur:
        ch = prog[k % 4]
        _put(y, I.pad([m2f(m) for m in ch] + [m2f(ch[0] - 12)], bar + 0.2, vel=0.3, r=r, att=0.7, rel=0.8, warm=1100), t, 0.6)
        for j in range(4):
            _put(y, I.musicbox(m2f(mel[(k * 4 + j) % len(mel)]), vel=0.45, r=r), t + j * beat, 0.35, 0.2)
        t += bar; k += 1
    return y


def sting(dur, seed=5, hits=()):
    r = rng(seed); n = ns(max(dur, 2.5)); y = np.zeros((2, n))
    _put(y, I.timpani(m2f(33), vel=1.0, r=r), 0, 1.0)
    _put(y, I.cymbal(vel=0.5, r=r, dur=2.0), 0, 0.5)
    return y[:, : ns(dur)]


CUES = {"light": light, "tension": tension, "build": build, "warm": warm, "sting": sting}
