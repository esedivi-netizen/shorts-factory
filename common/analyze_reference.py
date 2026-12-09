"""Analyze a reference video to extract timing, objects, poses, and beats for your shorts.

  python common/analyze_reference.py REF.mp4 [--out report.json] [--frames 30]

Outputs: detected objects/people with positions, pose keypoints, speech/beat timing.
"""
import os, sys, json, argparse
import numpy as np
import cv2
import librosa
import librosa.display
from ultralytics import YOLO

def analyze_video(vid_path, frames_to_check=30, out_json=None):
    """Extract: objects, poses, motion, timing from a reference video."""
    cap = cv2.VideoCapture(vid_path)
    fps = cap.get(cv2.CAP_PROP_FPS)
    total = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    h, w = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT)), int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
    dur = total / fps

    model = YOLO("yolov8n-pose.pt")

    report = {
        "video": os.path.basename(vid_path),
        "duration": dur,
        "fps": fps,
        "resolution": (w, h),
        "frames_analyzed": frames_to_check,
        "detections": [],
        "poses": [],
        "motion": []
    }

    # Sample frames uniformly
    indices = np.linspace(0, total - 1, min(frames_to_check, total), dtype=int)
    prev_gray = None

    for idx in indices:
        cap.set(cv2.CAP_PROP_POS_FRAMES, idx)
        ret, frame = cap.read()
        if not ret:
            continue

        t = idx / fps
        gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)

        # Detect people, objects, poses
        results = model(frame, verbose=False)
        for r in results:
            boxes = r.boxes.xyxy.cpu().numpy()
            confs = r.boxes.conf.cpu().numpy()
            kpts = r.keypoints.xy.cpu().numpy() if r.keypoints else None

            for i, (box, conf) in enumerate(zip(boxes, confs)):
                if conf > 0.5:
                    report["detections"].append({
                        "time": round(t, 2),
                        "frame": int(idx),
                        "confidence": float(conf),
                        "bbox": [float(x) for x in box],
                    })
                    if kpts is not None and i < len(kpts):
                        kpt = kpts[i]
                        pose = [[float(x), float(y)] for x, y in kpt if not np.isnan(x)]
                        if pose:
                            report["poses"].append({
                                "time": round(t, 2),
                                "frame": int(idx),
                                "keypoints_count": len(pose),
                            })

        # Optical flow: motion magnitude
        if prev_gray is not None:
            flow = cv2.calcOpticalFlowFarneback(prev_gray, gray, None, 0.5, 3, 15, 3, 5, 1.2, 0)
            mag = np.sqrt(flow[..., 0]**2 + flow[..., 1]**2)
            report["motion"].append({
                "time": round(t, 2),
                "frame": int(idx),
                "motion_magnitude": float(np.mean(mag)),
            })

        prev_gray = gray

    cap.release()

    # Audio: beats and onsets
    try:
        import soundfile as sf
        from scipy import signal

        # Extract audio from video (requires ffmpeg)
        import subprocess
        wav = "/tmp/ref_audio.wav"
        subprocess.run(["ffmpeg", "-y", "-i", vid_path, "-q:a", "9", "-n", wav],
                      capture_output=True, timeout=30)

        if os.path.exists(wav):
            y, sr = librosa.load(wav, sr=22050)
            onsets = librosa.onset.onset_detect(y=y, sr=sr, units='time', backtrack=True)
            tempogram = librosa.feature.tempogram(y=y, sr=sr)
            tempo, _ = librosa.beat.tempo(y=y, sr=sr)

            report["audio"] = {
                "sample_rate": int(sr),
                "onset_times": [round(float(t), 2) for t in onsets[:20]],
                "estimated_tempo": float(tempo),
            }
            os.remove(wav)
    except Exception as e:
        report["audio_error"] = str(e)

    if out_json:
        with open(out_json, "w") as f:
            json.dump(report, f, indent=2)
        print(f"Report saved to {out_json}")

    # Print summary
    print(f"\n=== Reference Video Analysis: {os.path.basename(vid_path)} ===")
    print(f"Duration: {dur:.1f}s @ {fps} fps, {w}×{h}")
    print(f"Objects detected: {len(report['detections'])}")
    print(f"Poses found: {len(report['poses'])}")
    if "audio" in report:
        print(f"Beats detected: {len(report['audio'].get('onset_times', []))}")
        print(f"Estimated tempo: {report['audio'].get('estimated_tempo', 0):.0f} BPM")

    return report


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description="Analyze a reference video for shorts production")
    ap.add_argument("video", help="Reference video path")
    ap.add_argument("--out", default="ref_analysis.json", help="Output JSON file")
    ap.add_argument("--frames", type=int, default=30, help="Number of frames to analyze")
    args = ap.parse_args()

    analyze_video(args.video, frames_to_check=args.frames, out_json=args.out)
