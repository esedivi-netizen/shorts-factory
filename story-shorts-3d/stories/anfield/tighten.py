"""Remove dead air from the voice-over and re-time the words exactly. Gaps become:
   0.22 s after . ? ! … :   0.12 s after , —   0.07 s elsewhere. 12 ms crossfades at every splice."""
import json, numpy as np, soundfile as sf, subprocess
SR = 48000
a, sr = sf.read("voice48.wav", dtype="float64"); assert sr == SR
W = json.load(open("words.json"))
hop = int(0.01*SR); n = len(a)//hop
e = np.sqrt(np.mean(a[:n*hop].reshape(n, hop)**2, 1)) + 1e-9
db = 20*np.log10(e/e.max()); quiet = db < -42
# silent runs >= 0.2 s
runs = []; i = 0
while i < n:
    if quiet[i]:
        j = i
        while j < n and quiet[j]: j += 1
        if (j-i)*0.01 >= 0.2: runs.append((i*0.01, j*0.01))
        i = j
    else: i += 1
def target(t0):
    prev = [w for w in W if w["s"] < t0]
    if not prev: return 0.05
    p = prev[-1]["w"][-1]
    return 0.22 if p in ".?!…:" else 0.12 if p in ",—;" else 0.07
cuts = []  # (start, end) of audio to delete, keeping the edges of each silence
for t0, t1 in runs:
    keep = target(t0); gap = t1 - t0
    if gap - keep > 0.03: m = t0 + keep/2; cuts.append((m, m + gap - keep))
F = int(0.012*SR); out = []; pos = 0; removed = []
for c0, c1 in cuts:
    s0, s1 = int(c0*SR), int(c1*SR)
    seg = a[pos:s0].copy()
    if out:
        prev = out[-1]; fade = np.linspace(0, 1, F)
        prev[-F:] = prev[-F:]*(1-fade) + seg[:F]*fade; seg = seg[F:]
    out.append(seg); pos = s1; removed.append((c0, c1))
seg = a[pos:].copy()
if out: fade = np.linspace(0, 1, F); out[-1][-F:] = out[-1][-F:]*(1-fade) + seg[:F]*fade; seg = seg[F:]
out.append(seg); y = np.concatenate(out)
def remap(t):
    d = 0.0
    for c0, c1 in removed:
        if t >= c1: d += c1 - c0
        elif t > c0: d += t - c0
    return round(t - d + 0.012*sum(1 for c0, c1 in removed if t >= c1)*0, 3)
NW = [{"w": w["w"], "s": remap(w["s"]), "e": remap(w["e"])} for w in W]
sf.write("tight_raw.wav", y, SR, subtype="PCM_24")
json.dump(NW, open("words_tight.json", "w"), indent=0)
print(f"{len(a)/SR:.2f}s -> {len(y)/SR:.2f}s, removed {sum(c1-c0 for c0,c1 in removed):.2f}s in {len(removed)} gaps")
