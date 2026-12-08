"""Code-only Shorts renderer: images + voiceover -> 1080x1920 MP4 with motion,
word-by-word captions, animated overlays, synthesised SFX and music.

usage: python3 render.py episode.py out.mp4
The episode file defines SCENES, OVERLAYS, KEYWORDS, SFX_EVENTS, WATERMARK.
"""
import sys, json, math, subprocess, re, runpy, os
import numpy as np
import soundfile as sf
from PIL import Image, ImageDraw, ImageFont, ImageEnhance, ImageFilter

W, H, FPS = 1080, 1920, 30
S = 1.25  # oversampling of the cover-fit image so zooms stay sharp
FONT_BLACK = "/usr/share/fonts/opentype/inter/InterDisplay-Black.otf"
FONT_BOLD = "/usr/share/fonts/opentype/inter/Inter-Bold.otf"
GOLD = (255, 205, 40)

ep = runpy.run_path(sys.argv[1])
OUT = sys.argv[2]
HERE = os.path.dirname(os.path.abspath(sys.argv[1]))
timings = json.load(open(os.path.join(HERE, "timings.json")))
voice, vsr = sf.read(os.path.join(HERE, "voiceover.wav"))
DUR = len(voice) / vsr + 0.6
NF = int(min(DUR, float(os.environ.get("LIMIT_S", 1e9))) * FPS)
rng = np.random.default_rng(1)


def ease(p):
    return 0.5 - 0.5 * math.cos(math.pi * min(max(p, 0), 1))


def font(path, size, cache={}):
    k = (path, size)
    if k not in cache:
        cache[k] = ImageFont.truetype(path, size)
    return cache[k]


# ---------------------------------------------------------------- images
def load_scene_image(path):
    im = Image.open(path).convert("RGB")
    im = ImageEnhance.Contrast(im).enhance(1.08)
    im = ImageEnhance.Color(im).enhance(1.12)
    tw, th = int(W * S), int(H * S)
    sc = max(tw / im.width, th / im.height)
    if sc <= 2.0:  # enough pixels: full-bleed cover crop
        return im.resize((math.ceil(im.width * sc), math.ceil(im.height * sc)), Image.LANCZOS)
    # too small to fill 9:16 sharply: blurred fill + sharp framed band
    bg = im.resize((math.ceil(im.width * sc), math.ceil(im.height * sc)), Image.BILINEAR)
    bg = bg.crop(((bg.width - tw) // 2, (bg.height - th) // 2, (bg.width - tw) // 2 + tw, (bg.height - th) // 2 + th))
    bg = ImageEnhance.Brightness(bg.filter(ImageFilter.GaussianBlur(40))).enhance(0.55)
    fw = int(tw * 0.96)
    fh = int(im.height * fw / im.width)
    fg = im.resize((fw, fh), Image.LANCZOS)
    mask = Image.new("L", (fw, fh), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, fw - 1, fh - 1), 36, fill=255)
    shadow = Image.new("L", (tw, th), 0)
    x, y = (tw - fw) // 2, int(th * 0.40 - fh / 2)
    ImageDraw.Draw(shadow).rounded_rectangle((x, y + 20, x + fw, y + fh + 20), 36, fill=170)
    bg.paste((0, 0, 0), (0, 0), shadow.filter(ImageFilter.GaussianBlur(30)))
    bg.paste(fg, (x, y), mask)
    return bg


img_cache = {}
for sc in ep["SCENES"]:
    if sc["img"] not in img_cache:
        img_cache[sc["img"]] = load_scene_image(os.path.join(HERE, sc["img"]))

yy, xx = np.mgrid[0:H, 0:W]
r = np.sqrt(((xx - W / 2) / (W / 2)) ** 2 + ((yy - H / 2) / (H / 2)) ** 2)
VIGNETTE = np.clip(1.05 - 0.38 * r ** 2.2, 0.45, 1.0)[..., None].astype(np.float32)
GRAIN = [rng.normal(0, 7, (H // 2, W // 2, 1)).astype(np.float32) for _ in range(6)]


def scene_at(t):
    for i, sc in enumerate(ep["SCENES"]):
        if sc["t0"] <= t < sc["t1"]:
            return i, sc
    return len(ep["SCENES"]) - 1, ep["SCENES"][-1]


def render_bg(t):
    i, sc = scene_at(t)
    base = img_cache[sc["img"]]
    p = (t - sc["t0"]) / max(0.01, sc["t1"] - sc["t0"])
    z0, z1 = sc.get("zoom", (1.0, 1.12))
    z = z0 + (z1 - z0) * ease(p)
    since = t - sc["t0"]
    if since < 0.18 and i > 0:  # punch-in on every cut
        z *= 1 + 0.07 * (1 - since / 0.18) ** 2
    ww, wh = W * S / z, H * S / z
    fx, fy = sc.get("focus", (0.5, 0.5))
    dx, dy = sc.get("pan", (0, 0))
    cx = fx * base.width + dx * base.width * (ease(p) - 0.5)
    cy = fy * base.height + dy * base.height * (ease(p) - 0.5)
    sh = shake_at(t)
    cx += sh[0] * S
    cy += sh[1] * S
    cx = min(max(cx, ww / 2), base.width - ww / 2)
    cy = min(max(cy, wh / 2), base.height - wh / 2)
    frame = base.resize((W, H), Image.BILINEAR, box=(cx - ww / 2, cy - wh / 2, cx + ww / 2, cy + wh / 2))
    return frame, i, sc


SHAKES = []  # (time, strength)


def shake_at(t):
    x = y = 0.0
    for t0, s in SHAKES:
        d = t - t0
        if 0 <= d < 0.35:
            k = s * (1 - d / 0.35)
            x += k * math.sin(d * 90)
            y += k * math.cos(d * 70)
    return x, y


# ---------------------------------------------------------------- captions
def build_chunks():
    chunks = []
    for seg in timings:
        words = seg["text"].split()
        groups, cur = [], []
        for w in words:
            cur.append(w)
            if len(cur) == 3 or re.search(r"[.,!?]$", w) or (len(cur) == 2 and len(" ".join(cur)) > 14):
                groups.append(cur)
                cur = []
        if cur:
            groups.append(cur)
        weights = [sum(len(w) + 2 for w in g) for g in groups]
        tot = sum(weights)
        t = seg["start"]
        span = seg["end"] - seg["start"]
        for g, wt in zip(groups, weights):
            d = span * wt / tot
            chunks.append({"words": g, "t0": t, "t1": t + d})
            t += d
    for a, b in zip(chunks, chunks[1:]):  # hold through short gaps
        if b["t0"] - a["t1"] < 0.25:
            a["t1"] = b["t0"]
    return chunks


CHUNKS = build_chunks()
KEY = [k.lower() for k in ep.get("KEYWORDS", [])]
cap_cache = {}


def caption_image(words, scale):
    k = (" ".join(words), round(scale, 2))
    if k in cap_cache:
        return cap_cache[k]
    f = font(FONT_BLACK, int(104 * scale))
    toks = [w.upper() for w in words]
    space = f.getlength(" ")
    widths = [f.getlength(t) for t in toks]
    total = sum(widths) + space * (len(toks) - 1)
    lines = [list(range(len(toks)))]
    if total > W * 0.86:  # wrap into two lines
        half = total / 2
        acc, cut = 0, 1
        for i, wd in enumerate(widths):
            acc += wd + space
            if acc >= half:
                cut = max(1, i)
                break
        lines = [list(range(cut)), list(range(cut, len(toks)))]
    lh = int(118 * scale)
    img = Image.new("RGBA", (W, lh * len(lines) + 40), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    for li, idx in enumerate(lines):
        lw = sum(widths[i] for i in idx) + space * (len(idx) - 1)
        x = (W - lw) / 2
        for i in idx:
            clean = re.sub(r"[^\w']", "", words[i].lower())
            col = GOLD if any(clean.startswith(kk) for kk in KEY) else (255, 255, 255)
            d.text((x + 4, li * lh + 26), toks[i], font=f, fill=(0, 0, 0, 160))  # drop shadow
            d.text((x, li * lh + 20), toks[i], font=f, fill=col, stroke_width=int(9 * scale), stroke_fill=(0, 0, 0))
            x += widths[i] + space
    cap_cache[k] = img
    return img


WM = None


def draw_captions(frame, t):
    global WM
    for c in CHUNKS:
        if c["t0"] <= t < c["t1"]:
            since = t - c["t0"]
            sc = 1.0 + 0.18 * max(0, 1 - since / 0.12)
            im = caption_image(c["words"], sc)
            y = int(H * 0.60) - im.height // 2
            frame.alpha_composite(im, (0, y))
            if WM is None:
                f = font(FONT_BOLD, 30)
                WM = Image.new("RGBA", (W, 50), (0, 0, 0, 0))
                ImageDraw.Draw(WM).text((W / 2, 25), ep.get("WATERMARK", ""), font=f, anchor="mm",
                                        fill=(255, 255, 255, 150), stroke_width=2, stroke_fill=(0, 0, 0, 120))
            frame.alpha_composite(WM, (0, y + im.height - 6))
            break


# ---------------------------------------------------------------- overlays
def rounded_card(w, h, fill, radius=28, outline=None, ow=0):
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    ImageDraw.Draw(im).rounded_rectangle((0, 0, w - 1, h - 1), radius, fill=fill, outline=outline, width=ow)
    return im


def gradient_text_badge(text, top, bottom, size=120, sub=None):
    f = font(FONT_BLACK, size)
    tw = int(f.getlength(text))
    w, h = tw + 120, size + 90 + (60 if sub else 0)
    card = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    glow = rounded_card(w, h, top + (110,), 40).filter(ImageFilter.GaussianBlur(18))
    card.alpha_composite(glow)
    body = rounded_card(w - 30, h - 30, (20, 16, 10, 235), 34, outline=top + (255,), ow=6)
    card.alpha_composite(body, (15, 15))
    mask = Image.new("L", (w, h), 0)
    ImageDraw.Draw(mask).text((w / 2, 15 + (size + 60) / 2), text, font=f, anchor="mm", fill=255)
    grad = Image.new("RGBA", (w, h))
    gd = ImageDraw.Draw(grad)
    for yy_ in range(h):
        a = yy_ / h
        gd.line([(0, yy_), (w, yy_)], fill=tuple(int(top[i] * (1 - a) + bottom[i] * a) for i in range(3)) + (255,))
    card.paste(grad, (0, 0), mask)
    if sub:
        ImageDraw.Draw(card).text((w / 2, h - 62), sub, font=font(FONT_BOLD, 38), anchor="mm", fill=(255, 255, 255, 230))
    return card


def era_stamp(text, sub=None):
    f = font(FONT_BLACK, 92)
    tw = int(f.getlength(text))
    sw = int(font(FONT_BOLD, 40).getlength(sub)) if sub else 0
    w = max(tw, sw) + 90
    h = 130 + (56 if sub else 0)
    card = rounded_card(w, h, (255, 255, 255, 245), 22)
    d = ImageDraw.Draw(card)
    d.text((w / 2, 68), text, font=f, anchor="mm", fill=(10, 10, 10))
    if sub:
        d.text((w / 2, 150), sub, font=font(FONT_BOLD, 40), anchor="mm", fill=(90, 90, 90))
    return card


def red_stamp(text, color=(225, 30, 40), angle=-8, size=150):
    f = font(FONT_BLACK, size)
    tw = int(f.getlength(text))
    w, h = tw + 100, size + 80
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle((8, 8, w - 8, h - 8), 18, outline=color + (255,), width=14, fill=(0, 0, 0, 90))
    d.text((w / 2, h / 2), text, font=f, anchor="mm", fill=color + (255,))
    return im.rotate(angle, expand=True, resample=Image.BICUBIC)


def scoreboard(title, rows, highlight=None):
    ft, fr, fs = font(FONT_BOLD, 38), font(FONT_BLACK, 78), font(FONT_BLACK, 50)
    w = 900
    h = 90 + 120 * len(rows) + 20
    card = rounded_card(w, h, (12, 18, 40, 238), 30, outline=(255, 255, 255, 60), ow=3)
    d = ImageDraw.Draw(card)
    d.rounded_rectangle((0, 0, w, 78), 30, fill=(200, 20, 40, 255))
    d.rectangle((0, 40, w, 78), fill=(200, 20, 40, 255))
    d.text((w / 2, 40), title, font=ft, anchor="mm", fill=(255, 255, 255))
    for i, (a, score, b, note) in enumerate(rows):
        y = 90 + 120 * i + 55
        d.text((70, y), a, font=fr, anchor="lm", fill=(255, 255, 255))
        d.text((w / 2 - 40, y), score, font=fr, anchor="mm", fill=(255, 255, 255))
        d.text((w / 2 + 110, y), b, font=fr, anchor="lm", fill=(255, 255, 255))
        if note:
            d.text((w - 40, y), note, font=fs, anchor="rm", fill=GOLD)
    return card


def make_overlay(o, local):
    k = o["kind"]
    if k == "badge":
        return gradient_text_badge(o["text"], o.get("top", (255, 225, 90)), o.get("bottom", (215, 140, 10)),
                                   o.get("size", 120), o.get("sub"))
    if k == "era":
        return era_stamp(o["text"], o.get("sub"))
    if k == "stamp":
        return red_stamp(o["text"], o.get("color", (225, 30, 40)), o.get("angle", -8), o.get("size", 150))
    if k == "score":
        return scoreboard(o["title"], o["rows"])
    if k == "clock":  # extra-time clock that runs, then a goal
        m0, m1 = o["from"], o["to"]
        p = min(1, local / o["run"])
        mins = m0 + (m1 - m0) * p
        goal = local >= o["goal_at"]
        clock = f"{int(mins):02d}:{int((mins % 1) * 60):02d}"
        rows = [(o["a"], "1 – 0" if goal else "0 – 0", o["b"], "")]
        card = scoreboard(f"EXTRA TIME   {clock}", rows)
        return card
    raise ValueError(k)


ov_cache = {}


def draw_overlays(frame, t):
    for idx, o in enumerate(ep["OVERLAYS"]):
        if not (o["t0"] <= t < o["t1"]):
            continue
        local = t - o["t0"]
        dynamic = o["kind"] == "clock"
        key = (idx, round(local * 4) if dynamic else 0)
        if key not in ov_cache:
            ov_cache[key] = make_overlay(o, local)
        im = ov_cache[key]
        # entrance: slam for stamps, elastic pop for others; quick fade out
        if o["kind"] == "stamp":
            sc = 1 + 1.2 * max(0, 1 - local / 0.16) ** 2
        else:
            p = min(1, local / 0.28)
            sc = 0.55 + 0.45 * (1 - math.cos(p * math.pi * 1.5) * math.exp(-p * 4)) if p < 1 else 1
            sc = min(sc, 1.08)
        out_p = (o["t1"] - t) / 0.15
        alpha = min(1, max(0, out_p))
        sc *= o.get("scale", 1)
        if abs(sc - 1) > 0.01:
            im2 = im.resize((max(1, int(im.width * sc)), max(1, int(im.height * sc))), Image.BILINEAR)
        else:
            im2 = im
        if alpha < 1:
            im2 = im2.copy()
            im2.putalpha(im2.getchannel("A").point(lambda v: int(v * alpha)))
        x = int(W * o.get("x", 0.5) - im2.width / 2)
        y = int(H * o.get("y", 0.2) - im2.height / 2)
        frame.alpha_composite(im2, (x, y))


# ---------------------------------------------------------------- audio
def build_audio():
    import sfx
    SR = sfx.SR
    ev = []
    for i, sc in enumerate(ep["SCENES"][1:], 1):
        ev.append((max(0, sc["t0"] - 0.12), sfx.whoosh(), 0.35))
    for o in ep["OVERLAYS"]:
        if o["kind"] == "stamp":
            ev.append((o["t0"], sfx.impact(), 0.9))
            SHAKES.append((o["t0"], 26))
        else:
            ev.append((o["t0"], sfx.pop(), 0.6))
    names = {"whistle": sfx.whistle, "impact": sfx.impact, "scratch": sfx.scratch, "crowd": sfx.crowd, "riser": sfx.riser}
    for e in ep.get("SFX_EVENTS", []):
        snd = names[e["sfx"]](**e.get("args", {}))
        ev.append((e["t"], snd, e.get("gain", 0.7)))
        if e["sfx"] == "impact":
            SHAKES.append((e["t"], 22))
    fx = sfx.mix(DUR, ev)[: int(DUR * SR)]
    bed = sfx.music_bed(DUR)[: len(fx)]
    v = voice if voice.ndim == 1 else voice.mean(1)
    v = np.interp(np.arange(int(len(v) * SR / vsr)) * vsr / SR, np.arange(len(v)), v)
    vt = np.zeros(len(fx))
    vt[: min(len(v), len(vt))] = v[: len(vt)]
    # duck the music under the voice
    envv = np.convolve(np.abs(vt), np.ones(4800) / 4800, mode="same")
    duck = 1 - 0.55 * np.clip(envv / (envv.max() * 0.25), 0, 1)
    fade = np.minimum(1, np.minimum(np.arange(len(fx)) / SR / 0.5, (len(fx) - np.arange(len(fx))) / SR / 1.0))
    out = vt * 1.0 + fx * 0.55 + bed * 0.22 * duck * fade
    out = out / max(1e-6, np.abs(out).max()) * 0.95
    sf.write(os.path.join(HERE, "_mix.wav"), out.astype(np.float32), SR)


# ---------------------------------------------------------------- main
def main():
    sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "common"))
    build_audio()
    ff = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}",
                           "-r", str(FPS), "-i", "-", "-i", os.path.join(HERE, "_mix.wav"),
                           "-c:v", "libx264", "-preset", "medium", "-crf", "19", "-pix_fmt", "yuv420p",
                           "-c:a", "aac", "-b:a", "192k", "-af", "loudnorm=I=-14:TP=-1.5:LRA=11",
                           "-movflags", "+faststart", "-shortest", OUT], stdin=subprocess.PIPE)
    flashes = [sc["t0"] for sc in ep["SCENES"] if sc.get("flash")]
    for n in range(NF):
        t = n / FPS
        bg, i, sc = render_bg(t)
        arr = np.asarray(bg, dtype=np.float32)
        arr = arr * VIGNETTE
        g = GRAIN[n % len(GRAIN)]
        arr += np.repeat(np.repeat(g, 2, 0), 2, 1)
        for ft in flashes:
            d = t - ft
            if 0 <= d < 0.2:
                arr = arr + (255 - arr) * (0.7 * (1 - d / 0.2))
        frame = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8)).convert("RGBA")
        draw_overlays(frame, t)
        draw_captions(frame, t)
        ff.stdin.write(frame.convert("RGB").tobytes())
        if n % 150 == 0:
            print(f"frame {n}/{NF}", flush=True)
    ff.stdin.close()
    ff.wait()
    print("done", OUT)


if __name__ == "__main__":
    main()
