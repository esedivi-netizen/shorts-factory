import sys, json, numpy as np, soundfile as sf, sherpa_onnx
from scipy.signal import resample_poly
M = "asr/sherpa-onnx-zipformer-en-2023-06-26/"
rec = sherpa_onnx.OfflineRecognizer.from_transducer(
    encoder=M+"encoder-epoch-99-avg-1.int8.onnx", decoder=M+"decoder-epoch-99-avg-1.onnx",
    joiner=M+"joiner-epoch-99-avg-1.int8.onnx", tokens=M+"tokens.txt", num_threads=4)
a, sr = sf.read(sys.argv[1], dtype="float32")
if a.ndim > 1: a = a.mean(1)
if sr != 16000: a = resample_poly(a, 16000, sr).astype("float32"); sr = 16000
# chunk at quiet points ~20 s so the model keeps context short
win = int(0.02*sr); e = np.sqrt(np.convolve(a**2, np.ones(win)/win, "same"))
words = []; pos = 0; N = len(a)
while pos < N:
    end = min(N, pos + 20*sr)
    if end < N:
        lo = pos + 12*sr; seg = e[lo:end]; end = lo + int(np.argmin(seg))
    s = rec.create_stream(); s.accept_waveform(sr, a[pos:end]); rec.decode_stream(s)
    r = s.result; toks, ts = r.tokens, r.timestamps
    cur = None
    for i, (t, st) in enumerate(zip(toks, ts)):
        st += pos/sr
        if t.startswith((" ", "▁")) or cur is None:
            if cur: words.append(cur)
            cur = {"w": t.strip(" ▁"), "s": round(st, 3)}
        else:
            cur["w"] += t
        cur["e"] = round(st + 0.08, 3)
    if cur: words.append(cur)
    pos = end
for i in range(len(words)-1):
    words[i]["e"] = round(min(words[i]["e"] + 0.15, words[i+1]["s"]), 3)
json.dump(words, open(sys.argv[2], "w"), indent=0)
print(len(words), "words"); print(" ".join(f"{i}:{w['w']}@{w['s']:.1f}" for i, w in enumerate(words)))
