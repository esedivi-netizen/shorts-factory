#!/usr/bin/env python3
"""Print frame numbers for a contact sheet: mid-frame of every shot (or 'a' = shot starts+3, 'all' = start/mid/end)."""
import json, sys
LEAD = 2
film = json.load(open(sys.argv[1])); mode = sys.argv[2] if len(sys.argv) > 2 else "mid"
W, fps = film["words"], film["fps"]
def fr(a):
    if isinstance(a, (int, float)): return max(0, round(W[int(a)]["s"] * fps) - LEAD)
    if "t" in a: return round(a["t"] * fps)
    return max(0, round(W[a["w"]]["s"] * fps) - LEAD + a.get("o", 0))
T = -(-int((W[-1]["e"] + film.get("tail", 0.8)) * fps * 1000) // 1000)
st = [0] + [fr(s["start"]) for s in film["shots"][1:]]
en = st[1:] + [T]
out = []
for a, b in zip(st, en):
    out += [(a + b) // 2] if mode == "mid" else [a + 3, (a + b) // 2, b - 2]
print(",".join(map(str, out)))
