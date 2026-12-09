import json, re, difflib, sys
raw = json.load(open(sys.argv[1] if len(sys.argv) > 1 else "asr/raw_words.json"))
txt = open("asr/script.txt").read()
# spoken forms for digits so they align with the audio
txt = txt.replace("81%", "eighty one percent").replace("90th", "ninetieth").replace("Liverpool 0", "Liverpool nought").replace("Club 1", "Club one")
toks = re.findall(r"[A-Za-zÀ-ÿ0-9'’]+(?:-[A-Za-zÀ-ÿ]+)*[.,?!:…—]*", txt.replace("—", " "))
def norm(w): return re.sub(r"[^a-z0-9]", "", w.lower().replace("ñ","n"))
# split hyphenated script tokens into parts for matching, remember the display token
parts = []
for i, t in enumerate(toks):
    for p in re.split(r"-", re.sub(r"[.,?!:…]+$", "", t)):
        parts.append((i, norm(p)))
A = [p for _, p in parts]; B = [norm(w["w"]) for w in raw]
sm = difflib.SequenceMatcher(None, A, B, autojunk=False)
pt = [None]*len(parts)
for blk in sm.get_matching_blocks():
    for k in range(blk.size): pt[blk.a+k] = (raw[blk.b+k]["s"], raw[blk.b+k]["e"])
# fill gaps from neighbouring opcodes (replace blocks): spread the raw span over the script parts
for tag, a0, a1, b0, b1 in sm.get_opcodes():
    if tag in ("replace", "delete") and a1 > a0:
        if b1 > b0: s, e = raw[b0]["s"], raw[b1-1]["e"]
        else:
            s = pt[a0-1][1] if a0 and pt[a0-1] else 0; e = s + 0.3*(a1-a0)
        for k in range(a0, a1):
            f0 = (k-a0)/(a1-a0); f1 = (k-a0+1)/(a1-a0)
            pt[k] = (round(s+(e-s)*f0, 3), round(s+(e-s)*f1, 3))
words = []
for i, t in enumerate(toks):
    spans = [pt[k] for k, (j, _) in enumerate(parts) if j == i]
    disp = t.replace("eighty", "81").replace("percent", "%")
    words.append({"w": t, "s": spans[0][0], "e": spans[-1][1]})
# merge "eighty one percent" -> "81%", "nought"->"0", "ninetieth"->"90th", "one"(score) handled in captions
out = []; i = 0
while i < len(words):
    w = words[i]
    if w["w"].lower() == "eighty" and i+2 < len(words):
        out.append({"w": "81%", "s": w["s"], "e": words[i+2]["e"]}); i += 3; continue
    if w["w"].lower() == "ninetieth": w = dict(w, w="90th")
    if w["w"].lower() == "nought": w = dict(w, w="0")
    out.append(w); i += 1
json.dump(out, open(sys.argv[2] if len(sys.argv) > 2 else "asr/words.json", "w"), indent=0)
print(len(out), "words, ratio", round(sm.ratio(), 3))
print(" ".join(f"{i}:{w['w']}@{w['s']:.2f}" for i, w in enumerate(out)))
