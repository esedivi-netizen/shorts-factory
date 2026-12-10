#!/usr/bin/env python3
"""Final mix from the film contract.  python3 mix.py <film.json> [--voice voice.wav] [--out mix.wav] [--stems dir]

Automatic events (no authoring needed):
  shot transitions   whip -> whip whoosh (panned with the whip), zoom -> short whoosh, wipe -> body whoosh, flash -> impact, dip -> low whoosh
  camera             kick -> impact, punch -> sub boom (quiet)
  overlays           label / map_pin / title -> pop, counter -> ticks + ding, stamp -> impact
  actors             act.sfx -> that sound, move -> footsteps (walk / run rate) for the move's length
Authored plan, film.json "sound": { music: [{cue, from, to, gain?, hits?}], amb: [{name, from, to, gain?, excite?}],
  sfx: [{at, name, gain?, pan?, dur?, args?}] }  - anchors as everywhere (word index / {w,o} / {t}); `to` may be "end".
Levels: voice -16 LUFS integrated; events by max momentary loudness (EVENT table); beds by integrated loudness;
beds duck under the voice (up to -9 dB music, -6 dB ambience); master -14 LUFS integrated, true peak <= -1 dBTP."""
import argparse, json, os, sys
import numpy as np
from scipy import signal
from dsp import SR, ns, rng, st, pan, dbg, integrated, true_peak, norm_to, read_wav, write_wav, fades, lp, momentary_max
import sfx as S
import music as MU

LEAD = 2
EVENT = {"slap": -12, "gasp": -17, "whoosh": -22, "whip": -20, "impact": -18, "boom": -23, "pop": -25, "tick": -29, "ding": -25,
         "riser": -19, "heartbeat": -18, "siren": -18, "cuffs": -16, "footsteps": -31, "murmur_rise": -21, "door_slam": -18, "step": -30,
         "ball_kick": -14, "net_swish": -19, "whistle": -20, "roar": -17}


class Film:
    def __init__(self, path):
        self.f = json.load(open(path)); self.W = self.f["words"]; self.fps = self.f["fps"]
        last = self.W[-1]["e"] if self.W else 5
        self.T = int(np.ceil((last + self.f.get("tail", 0.8)) * self.fps)) / self.fps

    def sec(self, a, picture=False):
        """anchor -> seconds. Sound lands ON the word; picture events (cuts) land LEAD frames early."""
        if a == "end": return self.T
        if isinstance(a, (int, float)):
            w = self.W[max(0, min(len(self.W) - 1, int(a)))]
            return max(0.0, w["s"] - (LEAD / self.fps if picture else 0))
        if "t" in a: return a["t"]
        w = self.W[a["w"]]
        return max(0.0, w["s"] - (LEAD / self.fps if picture else 0) + a.get("o", 0) / self.fps)

    def frame(self, a):
        if isinstance(a, (int, float)): return max(0, round(self.W[int(a)]["s"] * self.fps) - LEAD)
        if "t" in a: return round(a["t"] * self.fps)
        return max(0, round(self.W[a["w"]]["s"] * self.fps) - LEAD + a.get("o", 0))

    def spans(self):
        sh = self.f["shots"]; st_ = [0] + [self.frame(s["start"]) for s in sh[1:]]; T = round(self.T * self.fps)
        return [(s, st_[i] / self.fps, (st_[i + 1] if i + 1 < len(st_) else T) / self.fps) for i, s in enumerate(sh)]


def put(buf, x, t, g=1.0):
    x = st(x); i = ns(t); a, b = max(0, i), min(buf.shape[1], i + x.shape[1])
    if b > a: buf[:, a:b] += g * x[:, a - i: b - i]


def event(name, seed, **kw):
    fn = S.LIB[name]
    try: return fn(seed=seed, **kw)
    except TypeError: return fn(**kw)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("film"); ap.add_argument("--voice"); ap.add_argument("--out"); ap.add_argument("--stems")
    ap.add_argument("--lufs", type=float, default=-14.0); ap.add_argument("--tp", type=float, default=-1.0)
    a = ap.parse_args()
    F = Film(a.film); base = os.path.dirname(os.path.abspath(a.film))
    vpath = a.voice or os.path.join(base, "voice.wav"); out = a.out or os.path.join(base, "mix.wav")
    N = ns(F.T)
    v, sr = read_wav(vpath); assert sr == SR, f"voice must be {SR} Hz"
    voice = np.zeros((2, N)); put(voice, v[:, :N] if v.shape[0] == 2 else v[0, :N], 0)
    voice = voice * dbg(-16 - integrated(voice))
    fx = np.zeros((2, N)); mus = np.zeros((2, N)); amb = np.zeros((2, N)); log = []
    seed = 100

    def add_event(name, t, gain=None, p=0.0, **kw):
        nonlocal seed
        seed += 1
        x = event(name, kw.pop("seed", seed), **kw)
        x = norm_to(x, gain if gain is not None else EVENT.get(name, -22), "momentary")
        if p: x = np.stack([x[0] * min(1, 1 - p), x[1] * min(1, 1 + p)])
        put(fx, x, t); log.append(f"{t:7.2f}s  {name}")

    # ---- automatic events from the picture
    for s, t0, t1 in F.spans():
        tin = s.get("in") or {}; d = -1 if tin.get("dir") == "left" else 1
        if tin.get("type") == "whip": add_event("whip", t0 - 0.16, p=0.0, dirn=d)
        if tin.get("type") == "zoom": add_event("whoosh", t0 - 0.12, -24, dur=0.3)
        if tin.get("type") == "wipe": add_event("whoosh", t0 - 0.2, -23, dur=0.42, bright=0.7, dirn=d)
        if tin.get("type") == "flash": add_event("impact", t0, -19)
        if tin.get("type") == "dip": add_event("whoosh", t0 - 0.25, -27, dur=0.6, bright=0.5)
        for k in s.get("kick", []): add_event("impact", F.sec(k["at"]), -19)
        for p_ in s.get("punch", []): add_event("boom", F.sec(p_, True), -25)
        for o in s.get("overlays", []):
            ot = F.sec(o["at"], True)
            if o.get("sfx"): add_event(o["sfx"], ot)
            elif o["type"] in ("label", "map_pin", "title"): add_event("pop", ot, -26)
            elif o["type"] == "stamp": add_event("impact", ot, -18)
            elif o["type"] == "counter":
                for j in range(9): add_event("tick", ot + j * 0.13 * (1 + j * 0.08), -30)
                add_event("ding", ot + 1.25, -26)
        for ad in s.get("actors", []):
            for ac in ad.get("do", []):
                at = F.sec(ac["at"], True)
                if ac.get("sfx"): add_event(ac["sfx"], at)
                mv = ac.get("move")
                if mv:
                    dur = mv.get("dur", 2.0); run = mv.get("gait") == "run"
                    add_event("footsteps", at, -36 if not run else -31, dur=min(dur, t1 - at), rate=3.4 if run else 1.9)
    # ---- authored plan
    plan = F.f.get("sound", {})
    for e in plan.get("sfx", []):
        add_event(e["name"], F.sec(e["at"]) + e.get("o", 0), e.get("gain"), e.get("pan", 0.0), **e.get("args", {}))
    for c in plan.get("music", []):
        t0, t1 = F.sec(c["from"]), F.sec(c["to"]); dur = t1 - t0
        hits = [F.sec(h) - t0 for h in c.get("hits", [])]
        x = MU.CUES[c["cue"]](dur + 1.0, seed=c.get("seed", 7), hits=hits)[:, : ns(dur + c.get("tail", 0.8))]
        x = fades(x, c.get("fin", 0.4), c.get("fout", 0.8)); x = x * dbg(c.get("gain", -26) - integrated(x))
        put(mus, x, t0); log.append(f"{t0:7.2f}s  music {c['cue']} {dur:.1f}s")
    for b in plan.get("amb", []):
        t0, t1 = F.sec(b["from"]), F.sec(b["to"]); dur = t1 - t0
        x = event(b["name"], b.get("seed", 50), dur=dur + 0.5, **({"excite": b["excite"]} if "excite" in b else {}))[:, : ns(dur + b.get("tail", 0.2))]
        x = fades(x, b.get("fin", 0.5), b.get("fout", 0.15)); x = x * dbg(b.get("gain", -30) - integrated(x))
        put(amb, x, t0); log.append(f"{t0:7.2f}s  amb {b['name']} {dur:.1f}s")
    # ---- ducking: beds dip under the voice (100 Hz control rate, 40 ms attack / 350 ms release)
    hop = SR // 100; e = np.sqrt(np.mean(voice[0, : N // hop * hop].reshape(-1, hop) ** 2, axis=1))
    act = np.clip((20 * np.log10(e + 1e-9) + 45) / 15, 0, 1)
    g = np.zeros_like(act); cur = 0.0
    for i, x in enumerate(act):
        k = 0.45 if x > cur else 0.028
        cur += (x - cur) * k; g[i] = cur
    gi = np.interp(np.arange(N) / hop, np.arange(len(g)), g)
    mus *= dbg(-9 * gi); amb *= dbg(-6 * gi)
    # ---- master
    mix = voice + fx + mus + amb
    mix = mix * dbg(a.lufs - integrated(mix))
    for _ in range(3):
        mix = limit(mix, dbg(a.tp - 0.3))
        mix = mix * dbg(min(0.0, a.lufs - integrated(mix)))
    mix = fades(mix, 0.01, 0.4)
    write_wav(out, mix)
    if a.stems:
        os.makedirs(a.stems, exist_ok=True)
        for k, x in dict(voice=voice, fx=fx, music=mus, amb=amb).items(): write_wav(os.path.join(a.stems, f"{k}.wav"), x)
    print("\n".join(log))
    print(f"wrote {out}: {F.T:.2f}s  integrated {integrated(mix):.1f} LUFS  true peak {true_peak(mix):.2f} dBTP  max momentary {momentary_max(mix):.1f}")


def limit(x, ceil, look=0.005, rel=0.08):
    """look-ahead peak limiter on 4x-oversampled peaks: gain = min(1, ceil / peak), held over the look-ahead,
    attack ramp = look-ahead, exponential release"""
    up = np.abs(signal.resample_poly(x, 4, 1, axis=-1)).max(axis=0)
    pk = up[: (len(up) // 4) * 4].reshape(-1, 4).max(axis=1)
    pk = np.pad(pk, (0, x.shape[1] - len(pk)), mode="edge")
    L = ns(look)
    held = np.lib.stride_tricks.sliding_window_view(np.pad(pk, (0, L), mode="edge"), L + 1).max(axis=1)[: x.shape[1]]
    tgt = np.minimum(1.0, ceil / np.maximum(held, 1e-9))
    g = np.empty_like(tgt); cur = 1.0; ra = np.exp(-1 / max(1, L / 3)); rr = np.exp(-1 / ns(rel))
    for i in range(len(tgt)):
        t = tgt[i]
        cur = t + (cur - t) * (ra if t < cur else rr)
        g[i] = cur
    return x * g


if __name__ == "__main__":
    main()
