#!/usr/bin/env python3
"""Voice-over with Kokoro-82M (Apache-2.0, github.com/hexgrad/kokoro) through kokoro-onnx (MIT,
github.com/thewh1teagle/kokoro-onnx), with EXACT word timings taken from the model's own duration predictor.

The stock ONNX export only outputs audio; `--expose` patches a copy of the graph so the predicted per-phoneme frame
counts (/encoder/Clip_output_0) become a `duration` output, which kokoro-onnx's create_timed() turns into phoneme
timings. Words are the phoneme runs between ' ' tokens, so captions and lip flaps land on the real syllables.

  python3 tts.py --expose models/kokoro-v1.0.onnx             # once: writes models/kokoro-v1.0-timed.onnx
  python3 tts.py script.txt --out public/film --voices n=af_heart,jake=am_fenrir,lena=af_sky --speed 1.1

script.txt: one line per take, `tag: text [gap]` (gap = silence after the line, s; default 0.08). '#' = comment.
Writes voice.wav (48 kHz mono, -1 dBFS peak) and words.json [{w, s, e, line, tag}].
"""
import argparse, json, os, re, sys
import numpy as np
import soundfile as sf
from scipy.signal import resample_poly

HERE = os.path.dirname(os.path.abspath(__file__))
MODELS = os.path.join(os.path.dirname(HERE), "tts_models")


def expose(src):
    import onnx
    from onnx import helper, TensorProto
    m = onnx.load(src)
    if "duration" not in [o.name for o in m.graph.output]:
        m.graph.node.append(helper.make_node("Cast", ["/encoder/Clip_output_0"], ["duration"], to=TensorProto.INT64, name="expose_duration"))
        m.graph.output.append(helper.make_tensor_value_info("duration", TensorProto.INT64, None))
    dst = src.replace(".onnx", "-timed.onnx")
    onnx.save(m, dst)
    print("wrote", dst)


def words_of(timings, text, t0):
    """group phoneme timings into words (split on ' '), attach them to the text's words"""
    groups, cur = [], []
    for p in timings:
        if p.phoneme == " ":
            if cur: groups.append(cur); cur = []
            continue
        if p.phoneme in ",.!?;:…—-\"'“”" or p.end <= p.start:
            continue  # punctuation: pause, not speech
        cur.append(p)
    if cur: groups.append(cur)
    toks = [w for w in re.split(r"\s+", text.strip()) if re.search(r"[\w$£€%]", w)]
    if len(groups) != len(toks):  # phonemizer merged / split something: fall back to even split by letters
        print(f"  ! {len(groups)} phoneme groups vs {len(toks)} words in: {text!r} (proportional fallback)", file=sys.stderr)
        a, b = groups[0][0].start, groups[-1][-1].end
        L = [len(re.sub(r"\W", "", w)) + 1 for w in toks]; c = np.cumsum([0] + L) / sum(L)
        return [{"w": w, "s": round(t0 + a + (b - a) * c[i], 3), "e": round(t0 + a + (b - a) * c[i + 1] - 0.02, 3)} for i, w in enumerate(toks)]
    return [{"w": w, "s": round(t0 + g[0].start, 3), "e": round(t0 + g[-1].end, 3)} for w, g in zip(toks, groups)]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("script", nargs="?")
    ap.add_argument("--expose")
    ap.add_argument("--out", default=".")
    ap.add_argument("--voices", default="n=af_heart")
    ap.add_argument("--speed", type=float, default=1.1)
    ap.add_argument("--lead", type=float, default=0.25, help="silence before the first word (s)")
    ap.add_argument("--tail", type=float, default=0.6)
    ap.add_argument("--model", default=os.path.join(MODELS, "kokoro-v1.0-timed.onnx"))
    ap.add_argument("--voicebank", default=os.path.join(MODELS, "voices-v1.0.bin"))
    a = ap.parse_args()
    if a.expose: return expose(a.expose)
    from kokoro_onnx import Kokoro
    k = Kokoro(a.model, a.voicebank)
    if not k.has_timings: sys.exit("model has no duration output: run --expose on it first")
    vmap = dict(kv.split("=") for kv in a.voices.split(","))
    SR = 24000
    chunks, words, t = [np.zeros(int(a.lead * SR), np.float32)], [], a.lead
    for li, raw in enumerate(open(a.script, encoding="utf-8")):
        raw = raw.strip()
        if not raw or raw.startswith("#"): continue
        m = re.match(r"^(\w+):\s*(.*?)\s*(?:\[([\d.]+)\])?$", raw)
        tag, text, gap = m.group(1), m.group(2), float(m.group(3) or 0.08)
        voice = vmap.get(tag, vmap.get("n"))
        audio, sr, tim = k.create_timed(text, voice, speed=a.speed * (0.97 if tag != "n" else 1.0), lang="en-us", trim=True, sentence_pause=0.22, clause_pause=0.08)
        assert sr == SR
        # trim leading silence so the line starts on its first phoneme (keep 30 ms of air)
        first = max(0.0, (tim[0].start if tim else 0) - 0.03)
        audio = audio[int(first * SR):]
        for w in words_of(tim, text, t - first):
            w.update(line=li, tag=tag); words.append(w)
        last = max(x.end for x in tim) - first
        audio = audio[: int((last + 0.04) * SR)]
        chunks += [audio.astype(np.float32), np.zeros(int(gap * SR), np.float32)]
        t += len(audio) / SR + gap
        print(f"{t:6.2f}s  {tag:5s} {voice:10s} {text}")
    chunks.append(np.zeros(int(a.tail * SR), np.float32))
    y = np.concatenate(chunks)
    y = resample_poly(y, 2, 1).astype(np.float32)  # 24k -> 48k
    y *= 0.89 / max(1e-6, np.abs(y).max())
    os.makedirs(a.out, exist_ok=True)
    sf.write(os.path.join(a.out, "voice.wav"), y, 48000, subtype="PCM_24")
    json.dump(words, open(os.path.join(a.out, "words.json"), "w"), indent=0)
    print(f"voice.wav {len(y) / 48000:.2f}s, {len(words)} words")


if __name__ == "__main__":
    main()
