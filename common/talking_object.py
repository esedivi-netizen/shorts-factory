"""Googly-eyed talking object: any object photo + a voice line -> vertical mp4.

  python common/talking_object.py OBJECT.png "Line to say" OUT.mp4 [--voice am_puck] [--bg BG.jpg]
                                  [--wav VOICE.wav] [--no-rembg] [--eyes-y 0.38] [--eye-size 0.17]

OBJECT may be a photo (background removed with rembg) or an RGBA png (use --no-rembg).
If --wav is not given the line is spoken with Kokoro. Mouth shapes come from Rhubarb.
As a library: make_video(obj_path, wav_path, out_path, ...).
"""
import os, sys, json, math, subprocess, argparse, tempfile
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RHUBARB = os.path.join(ROOT, "assets", "rhubarb", "rhubarb")
W, H, FPS = 1080, 1920, 30
OL = (22, 18, 18)

# Rhubarb mouth shape -> (width, height) as fractions of the mouth box. X = closed/rest.
MOUTH = {"X": (0.55, 0.05), "A": (0.6, 0.04), "B": (0.7, 0.18), "C": (0.75, 0.42),
         "D": (0.8, 0.70), "E": (0.55, 0.48), "F": (0.38, 0.30), "G": (0.6, 0.14), "H": (0.7, 0.35)}


def speak(text, voice, out_wav):
    import soundfile as sf
    from kokoro_onnx import Kokoro
    k = Kokoro(os.path.join(ROOT, "assets/kokoro/kokoro.onnx"), os.path.join(ROOT, "assets/kokoro/voices.bin"))
    s, sr = k.create(text, voice=voice, speed=1.0, lang="en-us")
    sf.write(out_wav, s, sr)


def mouth_cues(wav):
    out = wav + ".json"
    subprocess.run([RHUBARB, "-q", "-f", "json", "-o", out, wav], check=True)
    return json.load(open(out))["mouthCues"]


def cutout(path, use_rembg=True):
    im = Image.open(path).convert("RGBA")
    if use_rembg:
        from rembg import new_session, remove
        im = remove(im, session=new_session("u2netp"))
    box = im.getchannel("A").point(lambda a: 255 if a > 16 else 0).getbbox()
    return im.crop(box) if box else im


def cue_at(cues, t):
    for c in cues:
        if c["start"] <= t < c["end"]:
            return c["value"]
    return "X"


def draw_eye(d, cx, cy, r, px, py):
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(255, 255, 255), outline=OL, width=max(3, int(r * 0.12)))
    pr = r * 0.42
    lim = r - pr - r * 0.08
    n = math.hypot(px, py)
    if n > 1:
        px, py = px / n, py / n
    d.ellipse([cx + px * lim - pr, cy + py * lim - pr, cx + px * lim + pr, cy + py * lim + pr], fill=OL)


def draw_mouth(d, cx, cy, bw, bh, shape):
    wf, hf = MOUTH[shape]
    w, h = bw * wf, max(bh * hf, 4)
    box = [cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2]
    if shape in ("X", "A"):
        d.line([cx - w / 2, cy, cx + w / 2, cy], fill=OL, width=9)
        return
    d.ellipse(box, fill=(70, 20, 30), outline=OL, width=7)
    if shape in ("C", "D", "H") and h > 20:
        d.ellipse([cx - w * 0.28, cy + h * 0.05, cx + w * 0.28, cy + h * 0.45], fill=(210, 80, 90))
    if shape in ("B", "C", "D", "E", "F"):
        d.rectangle([cx - w * 0.3, cy - h / 2 + 5, cx + w * 0.3, cy - h / 2 + 5 + min(14, h * 0.25)], fill=(245, 245, 245))


def make_video(obj_path, wav, out, bg=None, use_rembg=True, eyes_y=0.38, eye_size=0.17, mouth_y=0.68):
    cues = mouth_cues(wav)
    dur = max(c["end"] for c in cues) + 0.5
    obj = cutout(obj_path, use_rembg)
    s = min(W * 0.78 / obj.width, H * 0.5 / obj.height)
    obj = obj.resize((int(obj.width * s), int(obj.height * s)), Image.LANCZOS)
    ow, oh = obj.size
    if bg:
        b = Image.open(bg).convert("RGB")
        k = max(W / b.width, H / b.height)
        b = b.resize((int(b.width * k) + 1, int(b.height * k) + 1), Image.LANCZOS)
        b = b.crop(((b.width - W) // 2, (b.height - H) // 2, (b.width - W) // 2 + W, (b.height - H) // 2 + H))
        bg_im = b.filter(ImageFilter.GaussianBlur(4))
    else:
        bg_im = Image.new("RGB", (W, H), (60, 70, 95))
    er = ow * eye_size
    nf = int(dur * FPS)
    proc = subprocess.Popen(
        ["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS),
         "-i", "-", "-i", wav, "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "20", "-c:a", "aac",
         "-af", "apad", "-t", f"{nf / FPS:.3f}", out], stdin=subprocess.PIPE)
    prev = (0.0, 0.0)
    pupil = [0.0, 0.0]
    vel = [0.0, 0.0]
    for i in range(nf):
        t = i / FPS
        shape = cue_at(cues, t)
        talk = MOUTH[shape][1]
        # bounce: object squashes/stretches with mouth opening, and hops slightly on stressed shapes
        sq = 1 + 0.06 * talk
        hop = -18 * talk + 6 * math.sin(t * 3)
        sw, sh = int(ow / (sq ** 0.5)), int(oh * sq ** 0.5)
        o = obj.resize((sw, sh), Image.BILINEAR)
        x0, y0 = (W - sw) // 2, int(H * 0.52 - sh / 2 + hop)
        # googly pupils: spring toward gravity, kicked by the object's motion
        dy = (y0 - prev[1]) if i else 0
        prev = (x0, y0)
        vel[1] += dy * 0.15 + 0.6
        vel[1] *= 0.80
        vel[0] = vel[0] * 0.8 + math.sin(t * 5) * 0.02
        pupil[0] = max(-1.5, min(1.5, pupil[0] + vel[0]))
        pupil[1] = max(-1.5, min(1.5, pupil[1] + vel[1] * 0.2))
        frame = bg_im.copy()
        sh_layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        ImageDraw.Draw(sh_layer).ellipse([x0 + sw * 0.1, y0 + sh - 10, x0 + sw * 0.9, y0 + sh + 40], fill=(0, 0, 0, 90))
        frame.paste(sh_layer, (0, 0), sh_layer)
        frame.paste(o, (x0, y0), o)
        ov = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        d = ImageDraw.Draw(ov)
        cx, ey = x0 + sw / 2, y0 + sh * eyes_y
        blink = (t % 3.2) < 0.12
        for sx in (-1, 1):
            ex = cx + sx * er * 1.15
            if blink:
                d.line([ex - er, ey, ex + er, ey], fill=OL, width=9)
            else:
                draw_eye(d, ex, ey, er, pupil[0], pupil[1])
        draw_mouth(d, cx, y0 + sh * mouth_y, sw * 0.5, sh * 0.3, shape)
        frame.paste(ov, (0, 0), ov)
        proc.stdin.write(np.asarray(frame).tobytes())
    proc.stdin.close()
    proc.wait()
    return dur


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("obj"), ap.add_argument("text"), ap.add_argument("out")
    ap.add_argument("--voice", default="am_puck"), ap.add_argument("--bg"), ap.add_argument("--wav")
    ap.add_argument("--no-rembg", action="store_true")
    ap.add_argument("--eyes-y", type=float, default=0.38), ap.add_argument("--eye-size", type=float, default=0.17)
    a = ap.parse_args()
    wav = a.wav
    if not wav:
        wav = os.path.join(tempfile.mkdtemp(), "voice.wav")
        speak(a.text, a.voice, wav)
    os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)
    print("done, %.1fs" % make_video(a.obj, wav, a.out, a.bg, not a.no_rembg, a.eyes_y, a.eye_size))
