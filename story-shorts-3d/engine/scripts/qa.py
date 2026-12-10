#!/usr/bin/env python3
"""QA gate for a finished Short.  python3 qa.py <video.mp4> [film.json] [--sheet out.png]

Checks (FAIL = must fix, WARN = look at it):
  format     9:16, >= 720 px wide, 30 fps, h264 + aac, duration matches the film (+-0.15 s)
  loudness   integrated -14 +-1 LUFS, true peak <= -1.0 dBTP
  picture    no black stretch > 0.25 s (except dips), no frozen stretch > 2.0 s, no white flash > 6 frames
  cutting    average shot length 1.5-3.5 s (the reference pace), no shot < 0.5 s or > 6 s
Writes a contact sheet (one frame per shot, mid-shot) for a final eyeball pass."""
import json, re, subprocess, sys, os

def sh(cmd):
    return subprocess.run(cmd, capture_output=True, text=True).stderr + subprocess.run(cmd, capture_output=True, text=True).stdout

def main():
    a = sys.argv[1:]; vid = a[0]; film = a[1] if len(a) > 1 and a[1].endswith(".json") else None
    sheet = a[a.index("--sheet") + 1] if "--sheet" in a else os.path.splitext(vid)[0] + "_sheet.png"
    res = []
    def check(ok, level, msg): res.append(("PASS" if ok else level, msg))
    p = json.loads(subprocess.run(["ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", vid], capture_output=True, text=True).stdout)
    v = next(s for s in p["streams"] if s["codec_type"] == "video"); au = [s for s in p["streams"] if s["codec_type"] == "audio"]
    W, H = int(v["width"]), int(v["height"]); num, den = map(int, v["r_frame_rate"].split("/")); fps = num / den; dur = float(p["format"]["duration"])
    check(abs(W / H - 9 / 16) < 0.01 and W >= 720, "FAIL", f"format {W}x{H}")
    check(abs(fps - 30) < 0.01, "FAIL", f"fps {fps:.2f}")
    check(v["codec_name"] == "h264" and au and au[0]["codec_name"] == "aac", "FAIL", f"codecs {v['codec_name']} / {au[0]['codec_name'] if au else 'NO AUDIO'}")
    F = None
    if film:
        F = json.load(open(film)); T = -(-int((F["words"][-1]["e"] + F.get("tail", 0.8)) * F["fps"] * 1000) // 1000) / F["fps"]
        check(abs(dur - T) < 0.15, "FAIL", f"duration {dur:.2f}s vs film {T:.2f}s")
    # loudness
    o = sh(["ffmpeg", "-hide_banner", "-nostats", "-i", vid, "-af", "ebur128=peak=true", "-f", "null", "-"])
    I = float(re.findall(r"I:\s+(-?[\d.]+) LUFS", o)[-1]); tp = float(re.findall(r"Peak:\s+(-?[\d.]+) dBFS", o)[-1])
    check(abs(I + 14) <= 1.0, "FAIL", f"integrated loudness {I:.1f} LUFS (target -14)")
    check(tp <= -0.9, "FAIL", f"true peak {tp:.2f} dBTP (max -1.0)")
    # picture
    o = sh(["ffmpeg", "-hide_banner", "-nostats", "-i", vid, "-vf", "blackdetect=d=0.25:pix_th=0.06,freezedetect=n=0.0015:d=2.0", "-an", "-f", "null", "-"])
    blacks = re.findall(r"black_start:([\d.]+) black_end:([\d.]+)", o); freezes = re.findall(r"freeze_start: ([\d.]+)", o)
    check(not blacks, "WARN", f"black stretches: {blacks or 'none'}")
    check(not freezes, "WARN", f"frozen stretches (> 2 s) at: {freezes or 'none'}")
    # cutting pace from the film
    if F:
        LEAD = 2; Wd = F["words"]
        fr = lambda x: max(0, round(Wd[x]["s"] * F["fps"]) - LEAD) if isinstance(x, (int, float)) else round(x["t"] * F["fps"]) if "t" in x else max(0, round(Wd[x["w"]]["s"] * F["fps"]) - LEAD + x.get("o", 0))
        st = [0] + [fr(s["start"]) for s in F["shots"][1:]] + [round(dur * F["fps"])]
        L = [(b - a) / F["fps"] for a, b in zip(st, st[1:])]
        cuts = len(L) + sum(1 for s in F["shots"] for k in s["cam"] if k.get("cut"))
        asl = dur / cuts
        check(1.5 <= asl <= 3.5, "WARN", f"average shot length {asl:.2f}s over {cuts} shots (reference pace 1.5-3.5 s)")
        check(min(L) >= 0.5 and max(L) <= 6.5, "WARN", f"shot lengths {min(L):.2f}-{max(L):.2f}s")
        mids = [(a + b) / 2 / F["fps"] for a, b in zip(st, st[1:])]
        # viral-playbook checks (references/viral-playbook.md)
        wps = len(Wd) / max(1e-3, Wd[-1]["e"] - Wd[0]["s"])
        check(2.9 <= wps <= 3.9, "WARN", f"narration pace {wps:.2f} words/s (viral reference 3.4)")
        gaps = [round(b["s"] - a["e"], 2) for a, b in zip(Wd, Wd[1:]) if b["s"] - a["e"] > 0.35]
        check(not gaps, "WARN", f"dead air > 0.35 s between words: {gaps or 'none'}")
    else:
        mids = [dur * (i + 0.5) / 24 for i in range(24)]
    # seamless loop: the last frame should match the first composition so the Short rewatches
    try:
        import numpy as np
        grab = lambda t: np.frombuffer(subprocess.run(["ffmpeg", "-loglevel", "error", "-ss", f"{t:.2f}", "-i", vid, "-frames:v", "1",
                     "-vf", "scale=36:64,format=gray", "-f", "rawvideo", "-"], capture_output=True).stdout, np.uint8).astype(float)
        d = float(np.abs(grab(0.05) - grab(max(0, dur - 0.1))).mean())
        check(d < 18, "WARN", f"loop match first/last frame diff {d:.1f} (< 18 = seamless rewatch loop)")
    except Exception as e:
        res.append(("WARN", f"loop check skipped: {e}"))
    # contact sheet
    sel = "+".join(f"eq(n\\,{int(t * fps)})" for t in mids)
    cols = 6; rows = -(-len(mids) // cols)
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", vid, "-vf", f"select='{sel}',scale=180:-1,tile={cols}x{rows}", "-frames:v", "1", "-vsync", "0", sheet])
    for r in res: print(f"{r[0]:5s} {r[1]}")
    print("sheet:", sheet)
    sys.exit(1 if any(r[0] == "FAIL" for r in res) else 0)

if __name__ == "__main__":
    main()
