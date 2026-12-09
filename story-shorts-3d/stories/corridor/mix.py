"""Sound for the corridor test: room drone, fluorescent hum, accelerating footsteps, shriek, riser, impact, voice.
usage: python3 story-shorts-3d/stories/corridor/mix.py  -> story-shorts-3d/engine/public/corridor/mix.wav"""
import os, sys
import numpy as np, soundfile as sf
from scipy.signal import resample_poly
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "../../.."))
sys.path.insert(0, os.path.join(ROOT, "common"))
import sfx
from sfx import SR, _t, _bp, _lp, _norm

FPS, TOTAL = 30, 255 / 30
RUN = 112 / FPS
rng = np.random.default_rng(3)

def drone(d):
    t = _t(d)
    x = 0.5 * np.sin(2 * np.pi * 43 * t) + 0.3 * np.sin(2 * np.pi * 64.5 * t + np.sin(t * 0.7))
    x += _lp(rng.standard_normal(len(t)), 180) * 0.6
    return _norm(x, 0.5)

def hum(d):
    t = _t(d)
    x = np.sign(np.sin(2 * np.pi * 120 * t)) * 0.3 + np.sin(2 * np.pi * 240 * t) * 0.2
    return _norm(_bp(x, 100, 2000), 0.25)

def step(gain):
    t = _t(0.18)
    body = np.sin(2 * np.pi * (70 + 60 * np.exp(-t * 30)) * t) * np.exp(-t * 28)
    slap = _bp(rng.standard_normal(len(t)), 900, 4000) * np.exp(-t * 60) * 0.5
    return (body + slap) * gain

def shriek(d=1.8):
    t = _t(d)
    f0 = 520 + 380 * np.minimum(1, t / 0.6) + 25 * np.sin(2 * np.pi * 7 * t)
    ph = 2 * np.pi * np.cumsum(f0) / SR
    x = np.tanh(3 * (np.sin(ph) + 0.6 * np.sin(2.01 * ph) + 0.4 * np.sin(3.02 * ph)))
    x += _bp(rng.standard_normal(len(t)), 1500, 6000) * 0.8
    x = _bp(x, 400, 7000) * np.minimum(1, t / 0.25) * np.exp(-np.maximum(0, t - 1.2) * 4)
    return _norm(x, 0.8)

ev = [(0, drone(TOTAL + 0.5), 0.55), (0, hum(TOTAL + 0.5), 0.35)]
for c in (66, 112, 182):
    ev.append((c / FPS - 0.25, sfx.whoosh(0.45), 0.55))
# footsteps: cadence quickens and gets louder as it closes in
t, k = RUN, 0
while t < 247 / FPS:
    p = (t - RUN) / (247 / FPS - RUN)
    ev.append((t, step(0.35 + 0.65 * p), 0.9))
    t += 0.26 - 0.09 * p; k += 1
ev += [(RUN - 0.1, shriek(1.9), 0.55), (182 / FPS + 0.6, shriek(1.7), 0.7), (5.9, sfx.riser(2.3), 0.5), (247 / FPS, sfx.impact(1.2), 1.0)]

voice, vsr = sf.read(os.path.join(HERE, "voiceover.wav"), dtype="float32")
if voice.ndim > 1: voice = voice.mean(1)
voice = resample_poly(voice, SR, vsr)
out = sfx.mix(TOTAL + 0.3, ev)
# duck the bed under the voice, then lay the voice on top
env = np.zeros(len(out)); env[: len(voice)] = np.abs(voice)
env = np.convolve(env, np.ones(4800) / 4800, mode="same")
out *= 1 - 0.45 * np.clip(env * 12, 0, 1)
out[: len(voice)] += voice * 1.0
out = out[: int(TOTAL * SR)]
out = np.tanh(out / np.max(np.abs(out)) * 1.6) * 0.89
sf.write(os.path.join(ROOT, "story-shorts-3d/engine/public/corridor/mix.wav"), np.stack([out, out], 1).astype(np.float32), SR)
print("mix.wav", round(len(out) / SR, 2), "s")
