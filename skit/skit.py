"""No-narrator character skit engine.

    python3 skit.py episode.py out.mp4

The episode file defines CHARS, SCENES, BEATS. Every line of dialogue gets its own
voice (Kokoro), a cartoon character whose mouth follows the audio, automatic
shot/reverse-shot cuts on real 360-photo locations, subtitles, cards, stamps,
sound effects and period music.
"""
import math, os, sys, subprocess, runpy, re
import numpy as np
import soundfile as sf
from PIL import Image, ImageDraw, ImageFont, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, os.path.join(ROOT, "common"))
import sfx  # noqa: E402  (synthesised sounds from the FIFA project)

W, H, FPS = 1080, 1920, 30
OS = 1.18
FB = "/usr/share/fonts/opentype/inter/InterDisplay-Black.otf"
FS = "/usr/share/fonts/opentype/inter/Inter-Bold.otf"
SERIF = "/usr/share/fonts/truetype/crosextra/Caladea-Bold.ttf"
OL = (22, 18, 18)
TTS_DIR = os.path.join(ROOT, "assets", "kokoro")


def F(path, size, _c={}):
    if (path, size) not in _c:
        _c[(path, size)] = ImageFont.truetype(path, size)
    return _c[(path, size)]


def ease(p):
    p = min(max(p, 0.0), 1.0)
    return 0.5 - 0.5 * math.cos(math.pi * p)


# ------------------------------------------------------------------ backgrounds
_eq = {}


def view(path, yaw, pitch=0.0, fov=74, grade=None, blur=3.0):
    if path not in _eq:
        _eq[path] = np.asarray(Image.open(os.path.join(ROOT, "assets", path)).convert("RGB"))
    eq = _eq[path]
    eh, ew = eq.shape[:2]
    w, h = int(W * OS), int(H * OS)
    f = (w / 2) / math.tan(math.radians(fov) / 2)
    xs, ys = np.meshgrid(np.arange(w) - w / 2, np.arange(h) - h / 2)
    d = np.stack([xs, -ys, np.full(xs.shape, f)], -1)
    d /= np.linalg.norm(d, axis=-1, keepdims=True)
    p, y = math.radians(pitch), math.radians(yaw)
    Rx = np.array([[1, 0, 0], [0, math.cos(p), -math.sin(p)], [0, math.sin(p), math.cos(p)]])
    Ry = np.array([[math.cos(y), 0, math.sin(y)], [0, 1, 0], [-math.sin(y), 0, math.cos(y)]])
    d = d @ (Ry @ Rx).T
    lon = np.arctan2(d[..., 0], d[..., 2])
    lat = np.arcsin(np.clip(d[..., 1], -1, 1))
    u = ((lon / (2 * math.pi) + 0.5) * ew).astype(int) % ew
    v = ((0.5 - lat / math.pi) * eh).astype(int).clip(0, eh - 1)
    a = eq[v, u].astype(np.float32)
    if grade == "warm":  # candle-lit
        a = a * np.array([1.12, 0.93, 0.72]) * 0.82 + np.array([18, 8, 0])
    elif grade == "cool":
        a = a * np.array([0.97, 1.0, 1.05])
    elif grade == "gold":
        a = a * np.array([1.08, 1.0, 0.85])
    img = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
    return img.filter(ImageFilter.GaussianBlur(blur)) if blur else img


# ------------------------------------------------------------------ characters
class Char:
    def __init__(self, name, voice, kind, skin=(236, 198, 160), speed=1.05, side="right", **style):
        self.name, self.voice, self.kind, self.skin = name, voice, kind, skin
        self.speed, self.side, self.style = speed, side, style
        self.blink_seed = (hash(name) % 97) / 97 * 3

    # --- head layer (drawn upright, then rotated)
    def head(self, s, mood, mouth, look, blink):
        L = Image.new("RGBA", (int(1.6 * s), int(1.5 * s)), (0, 0, 0, 0))
        d = ImageDraw.Draw(L)
        cx, cy = 0.8 * s, 0.78 * s  # head centre
        hw, hh = 0.31 * s, 0.42 * s
        lw = max(3, int(0.022 * s))
        st = self.style
        def E(x0, y0, x1, y1, **k):
            d.ellipse((cx + x0 * s, cy + y0 * s, cx + x1 * s, cy + y1 * s), **k)
        hair = st.get("hair")
        if self.kind in ("wig", "king"):  # big curly wig behind the head
            col = hair or (245, 245, 245)
            n = 14 if self.kind == "king" else 11
            for i in range(n):
                a = math.pi * (0.95 + 1.1 * i / (n - 1))
                rr = 0.17 * s if self.kind == "king" else 0.15 * s
                x = cx + math.cos(a) * 0.36 * s
                y = cy - 0.05 * s + math.sin(a) * 0.4 * s
                d.ellipse((x - rr, y - rr, x + rr, y + rr), fill=col, outline=OL, width=lw)
            for k in range(3 if self.kind == "king" else 2):  # curls hanging past the shoulders
                for sx in (-1, 1):
                    x = cx + sx * 0.36 * s
                    y = cy + (0.25 + 0.2 * k) * s
                    rr = 0.13 * s
                    d.ellipse((x - rr, y - rr, x + rr, y + rr), fill=col, outline=OL, width=lw)
        if self.kind == "bonnet":
            E(-0.42, -0.6, 0.42, 0.05, fill=(250, 250, 245), outline=OL, width=lw)
        # face
        E(-0.31, -0.42, 0.31, 0.42, fill=self.skin, outline=OL, width=lw)
        if self.kind == "hoodie" or self.kind == "cap":  # short hair fringe
            d.chord((cx - 0.31 * s, cy - 0.42 * s, cx + 0.31 * s, cy + 0.1 * s), 180, 360,
                    fill=hair or (60, 40, 30), outline=OL, width=lw)
        # eyes
        shock = mood in ("shock", "angry")
        for sx in (-1, 1):
            ex, ey = cx + sx * 0.12 * s, cy - 0.04 * s
            rw = 0.095 * s
            rh = (0.11 if shock else 0.08) * s
            if blink:
                d.line((ex - rw, ey, ex + rw, ey), fill=OL, width=lw)
                continue
            d.ellipse((ex - rw, ey - rh, ex + rw, ey + rh), fill="white", outline=OL, width=lw)
            pr = (0.014 if shock else 0.022) * s
            px, py = ex + look * 0.045 * s, ey + (0.01 * s if mood != "hopeful" else -0.02 * s)
            d.ellipse((px - pr, py - pr, px + pr, py + pr), fill=OL)
            if mood in ("dead", "bored", "annoyed", "blank", "sheepish"):  # heavy lids
                d.chord((ex - rw, ey - rh, ex + rw, ey + rh), 180, 360, fill=self.skin, outline=OL, width=lw)
            # bags
            d.arc((ex - 0.08 * s, ey + 0.03 * s, ex + 0.08 * s, ey + 0.11 * s), 20, 160, fill=(160, 115, 95),
                  width=max(2, lw // 2))
            # brows
            by = ey - rh - 0.05 * s
            tilt = {"angry": 0.05, "stern": 0.04, "annoyed": 0.015, "shock": -0.03, "hopeful": -0.03,
                    "sheepish": -0.03, "disgust": 0.03}.get(mood, 0.0)
            lift = -0.04 if mood == "shock" else 0.0
            inner = ex - sx * 0.08 * s
            outer = ex + sx * 0.08 * s
            d.line((outer, by + lift * s, inner, by + (lift + tilt) * s), fill=hair or OL, width=int(lw * 1.6))
        # nose
        d.line((cx, cy + 0.02 * s, cx - 0.035 * s, cy + 0.15 * s, cx + 0.02 * s, cy + 0.16 * s), fill=OL, width=lw)
        # mouth
        my = cy + 0.26 * s
        if mouth > 0.08:
            big = mood in ("shock", "angry") or mouth > 0.75
            mw = (0.1 if big else 0.075) * s
            mh = (0.02 + 0.09 * mouth) * s
            d.ellipse((cx - mw, my - mh, cx + mw, my + mh), fill=(95, 22, 28), outline=OL, width=lw)
            if mh > 0.05 * s:
                d.chord((cx - mw * 0.8, my - mh * 0.95, cx + mw * 0.8, my - mh * 0.2), 180, 360, fill="white")
                d.chord((cx - mw * 0.6, my + mh * 0.1, cx + mw * 0.6, my + mh * 0.95), 0, 180, fill=(220, 90, 100))
        else:
            if mood in ("proud", "hopeful"):
                d.arc((cx - 0.09 * s, my - 0.07 * s, cx + 0.09 * s, my + 0.04 * s), 20, 160, fill=OL, width=lw)
            elif mood in ("neutral", "blank", "dead", "bored"):
                d.line((cx - 0.06 * s, my, cx + 0.06 * s, my), fill=OL, width=lw)
            elif mood == "disgust":
                d.line((cx - 0.07 * s, my + 0.01 * s, cx - 0.02 * s, my - 0.015 * s, cx + 0.03 * s, my + 0.01 * s,
                        cx + 0.07 * s, my - 0.01 * s), fill=OL, width=lw)
            else:
                d.arc((cx - 0.08 * s, my - 0.01 * s, cx + 0.08 * s, my + 0.08 * s), 200, 340, fill=OL, width=lw)
        if st.get("stubble"):
            for i in range(26):
                a = math.pi * (0.15 + 0.7 * i / 25)
                rr = (0.27 + 0.03 * (i % 3)) * s
                x, y = cx + math.cos(a) * rr * 0.95, cy + 0.06 * s + math.sin(a) * rr * 1.05
                d.ellipse((x - 2, y - 2, x + 2, y + 2), fill=(90, 70, 60))
        # hats on top
        if self.kind == "hoodie":  # beanie
            col = st.get("beanie", (30, 30, 34))
            d.chord((cx - 0.33 * s, cy - 0.66 * s, cx + 0.33 * s, cy - 0.02 * s), 180, 360, fill=col, outline=OL, width=lw)
            d.rounded_rectangle((cx - 0.34 * s, cy - 0.36 * s, cx + 0.34 * s, cy - 0.24 * s), int(0.04 * s),
                                fill=tuple(min(255, c + 25) for c in col), outline=OL, width=lw)
        if self.kind == "cap":
            col = st.get("capcol", (30, 110, 70))
            d.chord((cx - 0.32 * s, cy - 0.6 * s, cx + 0.32 * s, cy - 0.06 * s), 180, 360, fill=col, outline=OL, width=lw)
            d.rounded_rectangle((cx - 0.05 * s, cy - 0.36 * s, cx + 0.48 * s, cy - 0.29 * s), int(0.03 * s), fill=col,
                                outline=OL, width=lw)
        if self.kind == "king":
            gold, dark = (245, 195, 50), (150, 100, 10)
            pts = [(cx - 0.26 * s, cy - 0.44 * s)]
            for i in range(5):
                x = cx - 0.26 * s + 0.13 * s * i
                pts += [(x + 0.065 * s, cy - 0.66 * s), (x + 0.13 * s, cy - 0.5 * s)]
            pts += [(cx + 0.26 * s, cy - 0.44 * s)]
            d.polygon(pts, fill=gold, outline=dark)
            d.line(pts + [pts[0]], fill=OL, width=lw)
            for i in range(3):
                x = cx - 0.13 * s + 0.13 * s * i
                d.ellipse((x - 0.025 * s, cy - 0.5 * s, x + 0.025 * s, cy - 0.45 * s), fill=(200, 20, 40))
        return L, (cx, cy + hh)  # neck anchor in layer coords

    # --- body drawn straight onto the frame
    def body(self, d, x, neck_y, s):
        st = self.style
        lw = max(3, int(0.022 * s))
        sw = 0.72 * s
        top = neck_y - 0.02 * s
        poly = [(x - sw * 0.55, top + 0.08 * s), (x + sw * 0.55, top + 0.08 * s), (x + sw * 1.05, H + 50),
                (x - sw * 1.05, H + 50)]
        main = st.get("coat", (230, 120, 40))
        d.rounded_rectangle((x - 0.09 * s, top - 0.1 * s, x + 0.09 * s, top + 0.12 * s), 6, fill=self.skin, outline=OL,
                            width=lw)  # neck
        d.polygon(poly, fill=main, outline=OL)
        d.line(poly + [poly[0]], fill=OL, width=lw)
        k = self.kind
        if k == "hoodie":
            d.ellipse((x - 0.36 * s, top - 0.02 * s, x + 0.36 * s, top + 0.26 * s), fill=main, outline=OL, width=lw)
            d.ellipse((x - 0.2 * s, top + 0.02 * s, x + 0.2 * s, top + 0.16 * s), fill=tuple(c - 50 for c in main),
                      outline=OL, width=lw)
            for sx in (-1, 1):
                d.line((x + sx * 0.08 * s, top + 0.2 * s, x + sx * 0.1 * s, top + 0.55 * s), fill=(250, 250, 250),
                       width=lw)
        elif k == "cap":  # barista apron
            d.polygon([(x - 0.3 * s, top + 0.3 * s), (x + 0.3 * s, top + 0.3 * s), (x + 0.4 * s, H + 50),
                       (x - 0.4 * s, H + 50)], fill=st.get("apron", (40, 120, 80)), outline=OL)
            d.line((x - 0.3 * s, top + 0.3 * s, x - 0.18 * s, top + 0.08 * s), fill=OL, width=lw)
            d.line((x + 0.3 * s, top + 0.3 * s, x + 0.18 * s, top + 0.08 * s), fill=OL, width=lw)
        elif k in ("wig", "king"):
            if k == "king":
                d.polygon([(x - sw * 0.75, top + 0.15 * s), (x + sw * 0.75, top + 0.15 * s), (x + sw * 0.8, top + 0.45 * s),
                           (x - sw * 0.8, top + 0.45 * s)], fill=(250, 250, 250), outline=OL)
                for i in range(9):
                    xx = x - sw * 0.65 + i * sw * 0.16
                    d.ellipse((xx - 6, top + 0.28 * s - 9, xx + 6, top + 0.28 * s + 9), fill=OL)
            # cravat
            d.polygon([(x - 0.12 * s, top + 0.08 * s), (x + 0.12 * s, top + 0.08 * s), (x + 0.08 * s, top + 0.42 * s),
                       (x - 0.08 * s, top + 0.42 * s)], fill=(250, 250, 250), outline=OL)
            for i in range(4):
                yy = top + (0.55 + 0.17 * i) * s
                d.ellipse((x - 0.03 * s, yy, x + 0.03 * s, yy + 0.06 * s), fill=(240, 200, 80), outline=OL)
        elif k == "bonnet":
            d.polygon([(x - 0.34 * s, top + 0.06 * s), (x + 0.34 * s, top + 0.06 * s), (x, top + 0.42 * s)],
                      fill=(250, 250, 245), outline=OL)
            d.line((x - 0.34 * s, top + 0.06 * s, x, top + 0.42 * s, x + 0.34 * s, top + 0.06 * s), fill=OL, width=lw)

    def draw(self, frame, x, head_top, s, mood, mouth, look, t, talk_amp=0.0, dy=0.0):
        blink = ((t + self.blink_seed) % 3.4) < 0.11 and mood not in ("shock",)
        L, (ax, ay) = self.head(s, mood, mouth, look, blink)
        breath = math.sin(t * 2.2 + self.blink_seed) * 0.006 * s
        bob = -talk_amp * 0.035 * s
        ang = math.sin(t * 9 + self.blink_seed) * 3.5 * talk_amp + (look * -2)
        cy = head_top + 0.42 * s + dy + breath + bob  # head centre on frame
        neck_y = cy + 0.42 * s - bob * 0.5
        d = ImageDraw.Draw(frame)
        self.body(d, x, neck_y - 0.02 * s, s)
        R = L.rotate(ang, resample=Image.BICUBIC, center=(ax, ay))
        frame.alpha_composite(R, (int(x - 0.8 * s), int(cy - 0.78 * s)))


# ------------------------------------------------------------------ overlays
def text_box_lines(frame, lines, y0=200, size=66):
    d = ImageDraw.Draw(frame)
    f = F(FS, size)
    y = y0
    for ln in lines:
        tw = f.getlength(ln)
        d.rounded_rectangle((W / 2 - tw / 2 - 28, y - 48, W / 2 + tw / 2 + 28, y + 48), 18, fill="white")
        d.text((W / 2, y), ln, font=f, anchor="mm", fill="black")
        y += 94


def subtitle(frame, text, y=0.80):
    f = F(FS, 66)
    words, lines, cur = text.split(), [], ""
    for w in words:
        if f.getlength((cur + " " + w).strip()) > 880:
            lines.append(cur)
            cur = w
        else:
            cur = (cur + " " + w).strip()
    lines.append(cur)
    d = ImageDraw.Draw(frame)
    for i, ln in enumerate(lines):
        d.text((W / 2, H * y + i * 82 - (len(lines) - 1) * 41), ln, font=f, anchor="mm", fill="white",
               stroke_width=8, stroke_fill="black")


def stamp(frame, text, color, local):
    f = F(FB, 170)
    tw = int(f.getlength(text))
    im = Image.new("RGBA", (tw + 110, 260), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle((8, 8, im.width - 8, im.height - 8), 20, outline=color + (255,), width=16, fill=(0, 0, 0, 80))
    d.text((im.width / 2, im.height / 2), text, font=f, anchor="mm", fill=color + (255,))
    im = im.rotate(-8, expand=True, resample=Image.BICUBIC)
    sc = 1 + 1.3 * max(0, 1 - local / 0.15) ** 2
    if im.width * sc > 1:
        im = im.resize((int(im.width * sc), int(im.height * sc)), Image.BILINEAR)
    frame.alpha_composite(im, (int(W / 2 - im.width / 2), int(H * 0.63 - im.height / 2)))


def counter(frame, kind):
    d = ImageDraw.Draw(frame)
    y = int(H * 0.86)
    if kind == "wood":
        d.rectangle((0, y, W, H), fill=(92, 56, 30))
        d.rectangle((0, y, W, y + 26), fill=(130, 82, 45))
        for i in range(9):
            yy = y + 40 + i * 30
            d.line((0, yy, W, yy + (i % 3 - 1) * 6), fill=(75, 44, 22), width=3)
    elif kind == "modern":
        d.rectangle((0, y, W, H), fill=(235, 235, 232))
        d.rectangle((0, y, W, y + 20), fill=(200, 200, 198))
    d.line((0, y, W, y), fill=OL, width=6)


def coffee_insert(frame, t, look):
    """Close-up: a dish of 1670s coffee, with googly eyes."""
    d = ImageDraw.Draw(frame)
    d.rectangle((0, 0, W, H), fill=(70, 42, 22))
    for i in range(40):
        yy = i * 50 + (i * 37 % 17)
        d.line((0, yy, W, yy + 20), fill=(58, 34, 18), width=6)
    cx, cy = W / 2, H * 0.55
    d.ellipse((cx - 420, cy - 150, cx + 420, cy + 210), fill=(0, 0, 0, 90))
    d.ellipse((cx - 400, cy - 200, cx + 400, cy + 160), fill=(245, 245, 250), outline=OL, width=10)
    d.ellipse((cx - 330, cy - 150, cx + 330, cy + 110), fill=(20, 12, 8), outline=(40, 70, 160), width=12)
    for k in range(3):  # steam
        pts = []
        for j in range(30):
            yy = cy - 220 - j * 22
            xx = cx - 180 + k * 180 + math.sin(j * 0.45 + t * 4 + k) * 30
            pts.append((xx, yy))
        d.line(pts, fill=(230, 230, 230), width=12, joint="curve")
    for sx in (-1, 1):  # googly eyes on the coffee
        ex, ey = cx + sx * 110, cy - 30
        d.ellipse((ex - 70, ey - 70, ex + 70, ey + 70), fill="white", outline=OL, width=8)
        jx = math.sin(t * 13) * 10 + look * 25
        d.ellipse((ex + jx - 24, ey - 10 - 24, ex + jx + 24, ey - 10 + 24), fill=OL)
    d.arc((cx - 70, cy + 20, cx + 70, cy + 80), 200, 340, fill=(200, 170, 140), width=8)


def card_era(frame, big, small, bg):
    frame.alpha_composite(bg)
    dark = Image.new("RGBA", (W, H), (0, 0, 0, 90))
    frame.alpha_composite(dark)
    d = ImageDraw.Draw(frame)
    d.text((W / 2, H * 0.42), big, font=F(FB, 230), anchor="mm", fill="white", stroke_width=4, stroke_fill="black")
    d.text((W / 2, H * 0.42 + 160), small, font=F(FS, 60), anchor="mm", fill="white", stroke_width=3,
           stroke_fill="black")


def card_parchment(frame, lines, local):
    d = ImageDraw.Draw(frame)
    d.rectangle((0, 0, W, H), fill=(28, 20, 14))
    sc = min(1, 0.85 + local * 0.6)
    pw, ph = 900 * sc, 1180 * sc
    x0, y0 = W / 2 - pw / 2, H * 0.45 - ph / 2
    rng = np.random.default_rng(3)
    pts = []
    for i in range(40):  # ragged paper edge
        a = 2 * math.pi * i / 40
        rx = pw / 2 * (1 + rng.uniform(-0.015, 0.015))
        ry = ph / 2 * (1 + rng.uniform(-0.015, 0.015))
        c, s_ = math.cos(a), math.sin(a)
        k = 1 / max(abs(c), abs(s_))
        pts.append((W / 2 + rx * c * k * 0.98, H * 0.45 + ry * s_ * k * 0.98))
    d.polygon(pts, fill=(236, 220, 180), outline=(120, 90, 50))
    y = y0 + 150 * sc
    for txt, size in lines:
        f = F(SERIF, int(size * sc))
        for ln in txt.split("\n"):
            d.text((W / 2, y), ln, font=f, anchor="mm", fill=(60, 35, 15))
            y += size * 1.2 * sc
        y += 30 * sc


def card_black(frame, text):
    d = ImageDraw.Draw(frame)
    d.rectangle((0, 0, W, H), fill=(8, 8, 10))
    d.text((W / 2, H / 2), text, font=F(FB, 110), anchor="mm", fill="white")


# ------------------------------------------------------------------ build
def tts_lines(chars, beats):
    from kokoro_onnx import Kokoro
    k = Kokoro(os.path.join(TTS_DIR, "kokoro.onnx"), os.path.join(TTS_DIR, "voices.bin"))
    out = []
    for b in beats:
        if "say" not in b:
            out.append(None)
            continue
        c = chars[b["who"]]
        spoken = re.sub(r"\.\.\.", ", ", b["say"]).lower()
        spd = c.speed * {"shock": 1.12, "angry": 1.1, "dead": 0.9, "blank": 0.85, "sheepish": 0.9}.get(b.get("mood"), 1.0)
        lang = "en-gb" if c.voice.startswith("b") else "en-us"
        a, sr = k.create(spoken, voice=c.voice, speed=spd, lang=lang)
        # trim leading/trailing silence
        nz = np.where(np.abs(a) > 0.01)[0]
        if len(nz):
            a = a[max(0, nz[0] - 600): nz[-1] + 2400]
        if sr != sfx.SR:
            a = np.interp(np.arange(int(len(a) * sfx.SR / sr)) * sr / sfx.SR, np.arange(len(a)), a)
        out.append(a.astype(np.float32))
    return out


def harpsichord(d, bpm=112):
    SR = sfx.SR
    t_total = int(d * SR)
    out = np.zeros(t_total)
    prog = [[146.8, 174.6, 220.0], [130.8, 164.8, 196.0], [116.5, 146.8, 174.6], [110.0, 138.6, 164.8]]  # Dm C Bb A
    step = 60 / bpm / 2
    n = int(d / step)
    tt = np.arange(int(step * 2.5 * SR)) / SR
    for i in range(n):
        ch = prog[(i // 8) % 4]
        f = ch[[0, 1, 2, 1][i % 4]] * (2 if (i // 4) % 2 else 1)
        note = sum(np.sin(2 * np.pi * f * h * tt) / h ** 1.2 for h in range(1, 9)) * np.exp(-tt * 9)
        a = int(i * step * SR)
        b = min(t_total, a + len(note))
        out[a:b] += note[: b - a] * 0.25
        if i % 8 == 0:  # bass
            bn = sum(np.sin(2 * np.pi * ch[0] / 2 * h * tt) / h for h in range(1, 6)) * np.exp(-tt * 4)
            out[a:b] += bn[: b - a] * 0.3
    return out / (np.abs(out).max() + 1e-9) * 0.5


def lofi(d):
    SR = sfx.SR
    t = np.arange(int(d * SR)) / SR
    chords = [[261.6, 329.6, 392.0, 493.9], [220.0, 261.6, 329.6, 392.0], [174.6, 220.0, 261.6, 329.6],
              [196.0, 246.9, 293.7, 349.2]]
    out = np.zeros_like(t)
    bar = 2.4
    for i, c in enumerate(chords * int(d / (bar * 4) + 1)):
        a, b = int(i * bar * SR), int((i + 1) * bar * SR)
        if a >= len(t):
            break
        seg = t[a:b] - t[a]
        env = np.minimum(1, seg / 0.3) * np.exp(-seg * 0.6)
        out[a:b] += sum(np.sin(2 * np.pi * f * seg) for f in c)[: len(out[a:b])] * env[: len(out[a:b])] * 0.1
    return out / (np.abs(out).max() + 1e-9) * 0.35


def main(ep_path, out_path):
    ep = runpy.run_path(ep_path)
    chars, scenes, beats = ep["CHARS"], ep["SCENES"], ep["BEATS"]
    audio = tts_lines(chars, beats)
    SR = sfx.SR
    # timeline
    t = 0.0
    for b, a in zip(beats, audio):
        dur = (len(a) / SR + 0.22) if a is not None else b.get("dur", 1.5)
        dur += b.get("hold", 0.0)
        b["t0"], b["t1"], b["audio"] = t, t + dur, a
        t += dur
    total = t + 0.3
    nf = int(total * FPS)
    print(f"{len(beats)} beats, {total:.1f}s", flush=True)

    # voice track + mouth envelopes
    voice = np.zeros(int(total * SR) + SR)
    for b in beats:
        if b["audio"] is not None:
            a0 = int(b["t0"] * SR)
            voice[a0:a0 + len(b["audio"])] += b["audio"]
            hop = SR // FPS
            env = np.array([np.sqrt(np.mean(b["audio"][i:i + hop] ** 2)) for i in range(0, len(b["audio"]), hop)])
            b["env"] = np.clip(env / (np.percentile(env, 90) + 1e-6), 0, 1.2)

    # backgrounds per (scene, key)
    bgs = {}

    def bg(scene, key):
        sc = scenes[scene]
        yaw = sc["yaws"].get(key, sc["yaws"]["two"])
        k = (scene, yaw)
        if k not in bgs:
            bgs[k] = view(sc["bg"], yaw, sc.get("pitch", 0), sc.get("fov", 74), sc.get("grade"), 2.5)
        return bgs[k]

    # sfx + music
    events = []
    for i, b in enumerate(beats):
        if i > 0 and (b.get("scene") != beats[i - 1].get("scene") or "card" in b or "insert" in b
                      or "card" in beats[i - 1] or "insert" in beats[i - 1]):
            events.append((max(0, b["t0"] - 0.1), sfx.whoosh(), 0.45))
        for s in b.get("sfx", []):
            name, at = (s, 0.0) if isinstance(s, str) else s
            snd = {"whoosh": sfx.whoosh, "impact": sfx.impact, "pop": sfx.pop, "scratch": sfx.scratch,
                   "crowd": lambda: sfx.crowd(2.5), "riser": sfx.riser, "whistle": sfx.whistle}[name]()
            g = {"crowd": 0.55, "impact": 0.8, "scratch": 0.6}.get(name, 0.5)
            events.append((b["t0"] + at, snd, g))
        if b.get("stamp"):
            events.append((b["t0"] + b.get("stamp_at", 0.25), sfx.impact(), 0.8))
    fx = sfx.mix(total, events)[: int(total * sfx.SR)]
    music = np.zeros_like(fx)
    amb = np.zeros_like(fx)
    rng = np.random.default_rng(5)
    for b in beats:
        a0, a1 = int(b["t0"] * SR), int(b["t1"] * SR)
        sc = scenes.get(b.get("scene"), {})
        if sc.get("music") == "harpsichord":
            music[a0:a1] = 1
        elif sc.get("music") == "lofi":
            music[a0:a1] = 2
        if sc.get("ambience"):
            amb[a0:a1] = {"cafe": 0.08, "tavern": 0.16}[sc["ambience"]]
    hp = np.pad(harpsichord(total), (0, len(fx)))[: len(fx)]
    lf = np.pad(lofi(total), (0, len(fx)))[: len(fx)]
    sm = lambda m: np.convolve(m, np.ones(SR // 5) / (SR // 5), mode="same")
    mus = hp * sm((music == 1).astype(float)) + lf * sm((music == 2).astype(float))
    murmur = sfx._bp(rng.standard_normal(len(fx)), 250, 1800)
    murmur = murmur / np.abs(murmur).max() * (0.6 + 0.4 * np.sin(np.arange(len(fx)) / SR * 1.7))
    vt = voice[: len(fx)]
    envv = np.convolve(np.abs(vt), np.ones(4800) / 4800, mode="same")
    duck = 1 - 0.5 * np.clip(envv / (envv.max() * 0.2 + 1e-9), 0, 1)
    mix = vt * 1.0 + fx * 0.6 + mus * 0.3 * duck + murmur * sm(amb)
    mix = mix / np.abs(mix).max() * 0.95
    wav = os.path.splitext(out_path)[0] + "_mix.wav"
    sf.write(wav, mix.astype(np.float32), SR)

    ff = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}",
                           "-r", str(FPS), "-i", "-", "-i", wav, "-c:v", "libx264", "-preset", "medium", "-crf", "19",
                           "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k",
                           "-af", "loudnorm=I=-14:TP=-1.5:LRA=11", "-movflags", "+faststart", "-shortest", out_path],
                          stdin=subprocess.PIPE)
    yy, xx = np.mgrid[0:H, 0:W]
    vign = np.clip(1.05 - 0.35 * (((xx - W / 2) / (W / 2)) ** 2 + ((yy - H / 2) / (H / 2)) ** 2) ** 1.1, 0.5, 1)
    vign = vign[..., None].astype(np.float32)
    title_until = beats[0].get("title_dur", 3.6)

    for n in range(nf):
        tt = n / FPS
        bi = max(i for i, b in enumerate(beats) if b["t0"] <= tt or i == 0)
        b = beats[bi]
        local = tt - b["t0"]
        frame = Image.new("RGBA", (W, H), (0, 0, 0, 255))
        shake = (0, 0)
        if b.get("shake") and local < 0.4:
            k = 22 * (1 - local / 0.4)
            shake = (k * math.sin(local * 80), k * math.cos(local * 65))
        if "card" in b:
            if b["card"] == "era":
                v = bg(b["scene"], "two")
                z = 1.0 + 0.05 * local
                ww, wh = v.width / z, v.height / z
                crop = v.resize((W, H), Image.BILINEAR, box=((v.width - ww) / 2, (v.height - wh) / 2,
                                                             (v.width + ww) / 2, (v.height + wh) / 2)).convert("RGBA")
                card_era(frame, b["big"], b["small"], crop)
            elif b["card"] == "parchment":
                card_parchment(frame, b["lines"], local)
            elif b["card"] == "black":
                card_black(frame, b["text"])
        elif "insert" in b:
            coffee_insert(frame, tt, math.sin(local * 3))
        else:
            sc = scenes[b["scene"]]
            spk = b["who"]
            shot = b.get("shot", "single")
            key = "two" if shot == "two" else spk
            v = bg(b["scene"], key)
            z = 1.0 + 0.04 * ease(local / max(0.5, b["t1"] - b["t0"]))
            if b.get("slowzoom"):
                z = 1.0 + 0.16 * ease(local / (b["t1"] - b["t0"]))
            if b.get("punch") and local < 0.2:
                z *= 1 + 0.12 * (1 - local / 0.2)
            z = max(z, 1.02 if shake != (0, 0) else 1.0)
            ww, wh = v.width / z, v.height / z
            cx, cy = v.width / 2 + shake[0], v.height / 2 + shake[1]
            cx = min(max(cx, ww / 2), v.width - ww / 2)
            cy = min(max(cy, wh / 2), v.height - wh / 2)
            frame.alpha_composite(v.resize((W, H), Image.BILINEAR, box=(cx - ww / 2, cy - wh / 2, cx + ww / 2,
                                                                         cy + wh / 2)).convert("RGBA"))
            env = b.get("env")
            fi = int(local * FPS)
            amp = float(env[fi]) if env is not None and fi < len(env) else 0.0
            mouth = 0.0 if amp < 0.15 else min(1.0, 0.25 + amp * 0.75)
            if shot == "two":
                pair = sc["pair"]
                for j, name in enumerate(pair):
                    c = chars[name]
                    talking = name == spk
                    look = 0.8 if j == 0 else -0.8
                    c.draw(frame, W * (0.28 if j == 0 else 0.73) + shake[0] * 0.3, H * 0.36, 380 * z,
                           b["mood"] if talking else b.get("listener_mood", "neutral"),
                           mouth if talking else 0.0, look, tt, amp if talking else 0.0)
            else:
                c = chars[spk]
                look = 0.7 if c.side == "left" else -0.7
                enter = 0.0
                if b.get("enter"):
                    enter = (1 - ease(local / 0.25)) * W * 0.9
                sz = 560 * (1.18 if b.get("punch") else 1.0) * (z if b.get("slowzoom") else 1)
                c.draw(frame, W / 2 + enter + shake[0], H * 0.27 - (sz - 560) * 0.4, sz, b["mood"], mouth, look, tt, amp)
            if sc.get("counter"):
                counter(frame, sc["counter"])
            if b.get("stamp") and local >= b.get("stamp_at", 0.25):
                stamp(frame, b["stamp"][0], b["stamp"][1], local - b.get("stamp_at", 0.25))
            subtitle(frame, b["say"])
        if tt < title_until and beats[0].get("title"):
            text_box_lines(frame, beats[0]["title"])
        arr = np.asarray(frame.convert("RGB"), dtype=np.float32) * vign
        ff.stdin.write(np.clip(arr, 0, 255).astype(np.uint8).tobytes())
        if n % 150 == 0:
            print(f"frame {n}/{nf}", flush=True)
    ff.stdin.close()
    ff.wait()
    print("done", out_path)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
