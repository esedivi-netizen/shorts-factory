import subprocess, sys
E = "/home/user/work/story-shorts-3d/engine"
SRC = f"{E}/out/liverpool-vs-blind-fc-1080p.mp4"
P = [(1112, 1157), (1382, 1508), (2171, 2227), (2295, 2396), (2940, 3004)]
TOTAL = 3006
inputs = ["-i", SRC] + sum([["-i", f"{E}/out/patch/p_{a}.mp4"] for a, _ in P], []) + ["-i", f"{E}/public/film/mix.wav"]
segs, cur, k = [], 0, 0
for i, (a, b) in enumerate(P):
    if a > cur:
        segs.append(f"[0:v]trim=start_frame={cur}:end_frame={a},setpts=PTS-STARTPTS[s{k}]"); k += 1
    segs.append(f"[{i+1}:v]trim=start_frame=0:end_frame={b-a+1},setpts=PTS-STARTPTS[s{k}]"); k += 1
    cur = b + 1
if cur < TOTAL:
    segs.append(f"[0:v]trim=start_frame={cur},setpts=PTS-STARTPTS[s{k}]"); k += 1
fc = ";".join(segs) + ";" + "".join(f"[s{j}]" for j in range(k)) + f"concat=n={k}:v=1:a=0[v]"
out = sys.argv[1]
subprocess.run(["ffmpeg", "-v", "error", "-y", *inputs, "-filter_complex", fc, "-map", "[v]", "-map", f"{len(P)+1}:a",
                "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p", "-r", "30",
                "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", out], check=True)
print("wrote", out)
