"""Listen to a video/audio file: a timeline of sound events (AudioSet's 527 classes), so references' SFX can be studied.
Model: sherpa-onnx zipformer audio tagging (downloaded from GitHub releases; no Hugging Face needed).
  python3 audio/listen.py ref.mp4 [--win 0.8] [--hop 0.4] [--min 0.18] [--json out.json]
Prints one line per detected event (speech/music shown separately as beds)."""
import argparse, json, os, subprocess, sys, tempfile
import numpy as np, sherpa_onnx

HERE = os.path.dirname(os.path.abspath(__file__))
MODEL_DIR = os.environ.get("TAG_MODEL", os.path.join(HERE, "..", "tts_models", "sherpa-onnx-zipformer-audio-tagging-2024-04-09"))
URL = "https://github.com/k2-fsa/sherpa-onnx/releases/download/audio-tagging-models/sherpa-onnx-zipformer-audio-tagging-2024-04-09.tar.bz2"
BEDS = {"Speech", "Music", "Male speech, man speaking", "Female speech, woman speaking", "Narration, monologue", "Conversation",
        "Speech synthesizer", "Inside, small room", "Silence", "Background music", "Musical instrument"}

def ensure_model():
    if os.path.exists(os.path.join(MODEL_DIR, "model.int8.onnx")): return
    os.makedirs(os.path.dirname(MODEL_DIR), exist_ok=True)
    subprocess.run(f"curl -sL {URL} | tar xj -C {os.path.dirname(MODEL_DIR)}", shell=True, check=True)

def load(path):
    with tempfile.TemporaryDirectory() as d:
        w = os.path.join(d, "a.raw")
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", path, "-ac", "1", "-ar", "16000", "-f", "f32le", w], check=True)
        return np.fromfile(w, np.float32)

def main():
    ap = argparse.ArgumentParser(); ap.add_argument("src"); ap.add_argument("--win", type=float, default=0.8)
    ap.add_argument("--hop", type=float, default=0.4); ap.add_argument("--min", type=float, default=0.18); ap.add_argument("--json")
    a = ap.parse_args(); ensure_model()
    cfg = sherpa_onnx.AudioTaggingConfig(model=sherpa_onnx.AudioTaggingModelConfig(
        zipformer=sherpa_onnx.OfflineZipformerAudioTaggingModelConfig(model=os.path.join(MODEL_DIR, "model.int8.onnx")), num_threads=4),
        labels=os.path.join(MODEL_DIR, "class_labels_indices.csv"), top_k=6)
    tagger = sherpa_onnx.AudioTagging(cfg); x = load(a.src); sr = 16000
    W, H = int(a.win * sr), int(a.hop * sr); events, beds = [], {}
    for i in range(0, max(1, len(x) - W + 1), H):
        s = tagger.create_stream(); s.accept_waveform(sr, x[i:i + W])
        for e in tagger.compute(s):
            t = round(i / sr, 2)
            if e.name in BEDS: beds[e.name] = beds.get(e.name, 0) + a.hop
            elif e.prob >= a.min: events.append((t, e.name, round(e.prob, 2)))
    # merge consecutive windows of the same label
    merged = []
    for t, n, p in events:
        m = next((m for m in reversed(merged[-8:]) if m["name"] == n and t - m["end"] <= a.hop + 1e-6), None)
        if m: m["end"] = t; m["p"] = max(m["p"], p)
        else: merged.append({"start": t, "end": t, "name": n, "p": p})
    merged.sort(key=lambda m: m["start"])
    dur = len(x) / sr
    print(f"{a.src}: {dur:.1f}s  beds: " + ", ".join(f"{k} {v / dur * 100:.0f}%" for k, v in sorted(beds.items(), key=lambda kv: -kv[1])[:5]))
    for m in merged: print(f"{m['start']:6.2f}-{m['end'] + a.win:6.2f}  {m['name']:<40s} {m['p']:.2f}")
    counts = {}
    for m in merged: counts[m["name"]] = counts.get(m["name"], 0) + 1
    print("\nSFX summary:", ", ".join(f"{k} x{v}" for k, v in sorted(counts.items(), key=lambda kv: -kv[1])[:20]))
    if a.json: json.dump({"duration": dur, "beds": beds, "events": merged}, open(a.json, "w"), indent=1)

if __name__ == "__main__":
    main()
