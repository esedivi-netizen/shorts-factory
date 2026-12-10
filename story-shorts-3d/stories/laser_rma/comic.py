#!/usr/bin/env python3
"""Arsenal 2-4 Real Madrid laser race: 2D motion-comic compositor. The user's own character sheets (cut out with
rembg into CUTS/<player>_<pose 1..5>.png) are animated over stadium plates rendered by the 3D engine (PLATES/), with
2D FX (laser beams, lightning, golden glow, flashes, rewind), the broadcast score bar, captions, HUD, @footballese.

  python3 comic.py frames <out_dir> [--from a --to b] [--step n] [--procs 4]   -> PNG frames
  python3 comic.py stills <out_dir> f1,f2,...                                    -> chosen frames only
Timing: build/words.json (the tightened voice); frame = round(s * 30) - 2 like the engine."""
import json, math, os, sys, random
from functools import lru_cache
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageChops

HERE = os.path.dirname(os.path.abspath(__file__))
WORK = "/home/user/work/laser"
CUTS, PLATES = os.path.join(WORK, "draw", "cuts"), os.path.join(WORK, "plates_ucl")
FONT = os.path.join(HERE, "../../engine/public/fonts/Montserrat-VF.ttf")
W = json.load(open(os.path.join(HERE, "build/words.json")))
FPS, WD, HT = 30, 1080, 1920
fr = lambda i, o=0: max(0, round(W[i]["s"] * FPS) - 2 + o)
LAST = round((W[-1]["e"] + 0.4) * FPS)
PLATE_NAMES = json.load(open(os.path.join(WORK, "plate_names.json")))
# players without their own sheet yet use a stand-in sheet (replace when the user's new sheets arrive)
STAND_IN = {}

# ------------------------------------------------------------------ fonts / helpers
@lru_cache(64)
def font(size, weight=900):
    f = ImageFont.truetype(FONT, size)
    try: f.set_variation_by_axes([weight])
    except Exception: pass
    return f
ease = lambda u: 1 - (1 - max(0, min(1, u))) ** 3
inout = lambda u: (lambda v: v * v * (3 - 2 * v))(max(0, min(1, u)))
lerp = lambda a, b, u: a + (b - a) * u
def seg(f, a, b): return max(0.0, min(1.0, (f - a) / max(1, b - a)))

@lru_cache(None)
def plate(name):
    return Image.open(os.path.join(PLATES, f"f{PLATE_NAMES.index(name) * 30 + 10:05d}.png")).convert("RGB")
def bg(name, f, a, b, z0=1.0, z1=1.07, fx=0.5, fy=0.5, dx=0.0):
    """Ken-Burns push on a plate: zoom z0 -> z1 over the shot, centred on (fx, fy), optional pan dx (fraction)"""
    p = plate(name); u = inout(seg(f, a, b)); z = lerp(z0, z1, u)
    w, h = WD / z, HT / z; cx = fx * WD + dx * WD * u; cy = fy * HT
    x0 = min(max(0, cx - w / 2), WD - w); y0 = min(max(0, cy - h / 2), HT - h)
    return p.crop((round(x0), round(y0), round(x0 + w), round(y0 + h))).resize((WD, HT), Image.BILINEAR)

@lru_cache(None)
def sprite_raw(key):
    pl, i = key.rsplit("_", 1); pl = STAND_IN.get(pl, pl)
    return Image.open(os.path.join(CUTS, f"{pl}_{i}.png")).convert("RGBA")
@lru_cache(512)
def sprite(key, h, flip=False):
    s = sprite_raw(key); w = max(1, round(s.width * h / s.height))
    s = s.resize((w, h), Image.LANCZOS)
    return s.transpose(Image.FLIP_LEFT_RIGHT) if flip else s
def put(c, key, x, y, h, flip=False, rot=0.0, alpha=1.0, tint=None, anchor="feet"):
    """paste sprite `key` with its feet (or centre) at (x, y), height h px"""
    s = sprite(key, max(8, int(round(h / 4)) * 4), False)  # drawn players carry text: never mirror
    if rot: s = s.rotate(rot, resample=Image.BICUBIC, expand=True)
    if tint: s = Image.composite(Image.new("RGBA", s.size, tint), s, Image.new("L", s.size, 90)).convert("RGBA") if False else ImageChops.multiply(s, Image.new("RGBA", s.size, tint))
    if alpha < 1: s = s.copy(); s.putalpha(s.getchannel("A").point(lambda v: int(v * alpha)))
    px = round(x - s.width / 2); py = round(y - s.height) if anchor == "feet" else round(y - s.height / 2)
    c.alpha_composite(s, (px, py))
    return (px, py, s.width, s.height)

# ------------------------------------------------------------------ FX
def glow_layer(draw_fn, blur=18, strength=2):
    L = Image.new("RGBA", (WD, HT), (0, 0, 0, 0)); draw_fn(ImageDraw.Draw(L))
    G = L.filter(ImageFilter.GaussianBlur(blur))
    for _ in range(strength - 1): G = Image.alpha_composite(G, G)
    return Image.alpha_composite(G, L)
def beam(c, p0, p1, col=(255, 40, 40), w=16, f=0, grow=None):
    if grow is not None: p1 = (lerp(p0[0], p1[0], grow), lerp(p0[1], p1[1], grow))
    def d(g):
        g.line([p0, p1], fill=col + (255,), width=w * 2); g.line([p0, p1], fill=(255, 235, 230, 255), width=max(3, w // 3))
        r = w * 1.6 + 6 * math.sin(f * 1.7); g.ellipse([p1[0] - r, p1[1] - r, p1[0] + r, p1[1] + r], fill=(255, 210, 190, 255))
    c.alpha_composite(glow_layer(d, 22, 2))
def lightning(c, box, f, n=6, col=(140, 210, 255), seed=0):
    x0, y0, x1, y1 = box; r = random.Random(f * 7919 + seed)
    def d(g):
        for k in range(n):
            x = r.uniform(x0, x1); y = r.uniform(y0, y1); pts = [(x, y)]
            for _ in range(5): x += r.uniform(-60, 60); y += r.uniform(-70, 70); pts.append((x, y))
            g.line(pts, fill=col + (255,), width=10); g.line(pts, fill=(245, 252, 255, 255), width=4)
    c.alpha_composite(glow_layer(d, 12, 2))
def aura(c, cx, cy, rx, ry, col=(255, 215, 90), k=1.0):
    L = Image.new("RGBA", (WD, HT), (0, 0, 0, 0)); g = ImageDraw.Draw(L)
    for i in range(10, 0, -1):
        a = int(26 * k * (11 - i) / 10); g.ellipse([cx - rx * i / 10 * 1.4, cy - ry * i / 10 * 1.2, cx + rx * i / 10 * 1.4, cy + ry * i / 10 * 1.2], fill=col + (a,))
    c.alpha_composite(L.filter(ImageFilter.GaussianBlur(30)))
def sparkles(c, box, f, n=8, col=(255, 236, 140), seed=3):
    r = random.Random(seed); g = ImageDraw.Draw(c)
    for k in range(n):
        x = r.uniform(box[0], box[2]); y = r.uniform(box[1], box[3]); s = 14 + 12 * abs(math.sin(f * 0.3 + k))
        g.polygon([(x, y - s), (x + s * 0.25, y - s * 0.25), (x + s, y), (x + s * 0.25, y + s * 0.25), (x, y + s), (x - s * 0.25, y + s * 0.25), (x - s, y), (x - s * 0.25, y - s * 0.25)], fill=col + (255,))
def speedlines(c, f, cx=540, cy=900, n=40, alpha=110, col=(255, 255, 255)):
    r = random.Random(f // 2); L = Image.new("RGBA", (WD, HT), (0, 0, 0, 0)); g = ImageDraw.Draw(L)
    for _ in range(n):
        a = r.uniform(0, 2 * math.pi); r0 = r.uniform(520, 760); r1 = r0 + r.uniform(260, 700)
        g.line([(cx + math.cos(a) * r0, cy + math.sin(a) * r0), (cx + math.cos(a) * r1, cy + math.sin(a) * r1)], fill=col + (alpha,), width=r.randint(3, 8))
    c.alpha_composite(L)
def streak(c, x0, x1, y, h, col=(255, 255, 255), alpha=120):
    L = Image.new("RGBA", (WD, HT), (0, 0, 0, 0)); g = ImageDraw.Draw(L)
    for k in range(7): yy = y - h * (0.15 + 0.1 * k); g.line([(x0, yy), (x1, yy)], fill=col + (int(alpha * (1 - k / 8)),), width=6)
    c.alpha_composite(L.filter(ImageFilter.GaussianBlur(3)))
def dust(c, x, y, f, f0, n=7):
    u = seg(f, f0, f0 + 14)
    if u <= 0 or u >= 1: return
    L = Image.new("RGBA", (WD, HT), (0, 0, 0, 0)); g = ImageDraw.Draw(L); r = random.Random(f0)
    for k in range(n):
        dx = r.uniform(-1, 1) * 160 * u; rr = 30 + 60 * u * r.uniform(0.6, 1.2)
        g.ellipse([x + dx - rr, y - rr * 0.7 - 20 * u, x + dx + rr, y + rr * 0.3], fill=(214, 190, 160, int(170 * (1 - u))))
    c.alpha_composite(L.filter(ImageFilter.GaussianBlur(6)))
def kunai(c, x, y, ang, s=1.0):
    L = Image.new("RGBA", (360, 360), (0, 0, 0, 0)); g = ImageDraw.Draw(L)
    g.polygon([(180, 40), (205, 150), (180, 170), (155, 150)], fill=(200, 208, 220, 255), outline=(30, 30, 40, 255))
    g.line([(180, 60), (180, 150)], fill=(255, 255, 255, 255), width=4)
    g.rectangle([172, 170, 188, 250], fill=(40, 40, 50, 255)); g.ellipse([164, 250, 196, 282], outline=(40, 40, 50, 255), width=7)
    L = L.resize((int(360 * s), int(360 * s)), Image.LANCZOS).rotate(ang, resample=Image.BICUBIC)
    c.alpha_composite(L, (int(x - L.width / 2), int(y - L.height / 2)))
def rings(c, cx, cy, f, col=(255, 230, 150)):
    L = Image.new("RGBA", (WD, HT), (0, 0, 0, 0)); g = ImageDraw.Draw(L)
    for k in range(5):
        r = ((f * 9 + k * 70) % 380) + 30; a = int(220 * (1 - r / 410))
        g.ellipse([cx - r, cy - r, cx + r, cy + r], outline=col + (a,), width=8)
    c.alpha_composite(L.filter(ImageFilter.GaussianBlur(2)))
def steam(c, x, y, f):
    g = ImageDraw.Draw(c)
    for k in range(4):
        u = ((f * 0.04 + k * 0.25) % 1.0); xx = x + (k - 1.5) * 60 + 20 * math.sin(f * 0.2 + k); yy = y - u * 220; r = 26 + 40 * u
        g.ellipse([xx - r, yy - r, xx + r, yy + r], fill=(235, 235, 235, int(200 * (1 - u))))

# ------------------------------------------------------------------ overlays
def text_stroke(g, xy, t, f, fill, stroke=10, sc=(16, 14, 24), anchor="mm"):
    g.text(xy, t, font=f, fill=fill, stroke_width=stroke, stroke_fill=sc, anchor=anchor)
def label(c, f, a, t, y=0.27, col=(255, 210, 58)):
    u = ease((f - a) / 6); g = ImageDraw.Draw(c); fo = font(int(54 * (0.6 + 0.4 * u)))
    tw = g.textlength(t, font=fo); x, yy = WD / 2, y * HT
    g.rounded_rectangle([x - tw / 2 - 30, yy - 46, x + tw / 2 + 30, yy + 46], 18, fill=col + (255,), outline=(22, 19, 31, 255), width=6)
    g.text((x, yy), t, font=fo, fill=(22, 19, 31), anchor="mm")
def stamp(c, f, a, t, y=0.3, col=(255, 42, 42)):
    u = min(1, (f - a) / 5); s = 2.2 - 1.2 * ease(u); fo = font(int(160 * s))
    L = Image.new("RGBA", (WD, 600), (0, 0, 0, 0)); g = ImageDraw.Draw(L)
    g.text((WD / 2, 300), t, font=fo, fill=col + (255,), stroke_width=14, stroke_fill=(255, 255, 255), anchor="mm")
    L = L.rotate(-6 if False else 6, resample=Image.BICUBIC); c.alpha_composite(L, (0, int(y * HT - 300)))
def hud(c, f, lines, head="LX-0 // SENSOR FEED"):
    T = Image.new("RGBA", (WD, HT), (255, 60, 40, 30)); c.alpha_composite(T)
    L = Image.new("RGBA", (WD, HT), (0, 0, 0, 0)); g = ImageDraw.Draw(L)
    for y in range(0, HT, 6): g.line([(0, y), (WD, y)], fill=(0, 0, 0, 34), width=2)
    red = (255, 59, 48, 255); g.text((50, 300), head, font=font(40, 800), fill=red)
    if (f // 8) % 2 == 0: g.ellipse([WD - 96, 306, WD - 70, 332], fill=red)
    for (x, y, sx, sy) in [(50, 380, 1, 1), (WD - 50, 380, -1, 1), (50, 1530, 1, -1), (WD - 50, 1530, -1, -1)]:
        g.line([(x, y), (x + 70 * sx, y)], fill=red, width=6); g.line([(x, y), (x, y + 70 * sy)], fill=red, width=6)
    for i, t in enumerate(lines): g.text((50, 1360 + i * 48), t, font=font(38, 800), fill=red)
    c.alpha_composite(L)
def target(c, box, f):
    g = ImageDraw.Draw(c); x0, y0, x1, y1 = box; red = (255, 59, 48, 255)
    g.rectangle(box, outline=red, width=5); g.text((x0, y0 - 44), "TARGET", font=font(32, 800), fill=red)
def subscribe(c, f, a, b, y=0.25):
    t = f - a; u = ease(t / 7); out = min(1, (b - f) / 6); liked, subbed = t > 21, t > 39
    if u * out <= 0.01: return
    s = 0.5 + 0.5 * u; Wp, Hp = int(640 * s), int(170 * s)
    L = Image.new("RGBA", (640, 170), (0, 0, 0, 0)); g = ImageDraw.Draw(L)
    g.rounded_rectangle([0, 0, 639, 169], 34, fill=(14, 14, 20, 225))
    g.text((320, 38), "LIKE AND SUBSCRIBE FOR MORE", font=font(28), fill=(255, 255, 255), anchor="mm")
    g.rounded_rectangle([40, 74, 250, 146], 36, fill=(255, 255, 255) if liked else (233, 233, 238)); g.text((145, 110), "LIKED" if liked else "LIKE", font=font(30), fill=(17, 17, 17), anchor="mm")
    g.rounded_rectangle([280, 74, 600, 146], 36, fill=(74, 74, 85) if subbed else (229, 32, 42)); g.text((440, 110), "SUBSCRIBED ✓" if subbed else "SUBSCRIBE", font=font(30), fill=(255, 255, 255), anchor="mm")
    if 10 < t < 57: fx = 145 if not liked else 440; g.ellipse([fx - 23, 110 - 23 + 20, fx + 23, 110 + 23 + 20], fill=(255, 255, 255, 140), outline=(255, 255, 255, 255), width=5)
    L = L.resize((Wp, Hp), Image.LANCZOS); L.putalpha(L.getchannel("A").point(lambda v: int(v * out)))
    c.alpha_composite(L, ((WD - Wp) // 2, int(y * HT - Hp / 2)))

# score bar (the user's template style: icon tile, light clock box, navy-blue bar, team caps; original ball icon)
EVENTS = [(fr(36), 0, 1, "02:00", "MBAPPÉ 2'"), (fr(68), 0, 2, "04:00", "DIOMANDE 4'"), (fr(95), 1, 2, "13:00", "ØDEGAARD 13'"),
          (fr(118), 1, 3, "19:00", "MBAPPÉ 19'"), (fr(150), 2, 3, "38:00", "GYÖKERES 38'"), (fr(174), 2, 4, "45+3", "BELLINGHAM 45+3'")]
CLOCKS = [(fr(31), "01:59")] + [(e[0], e[3]) for e in EVENTS] + [(fr(167), "45+2"), (fr(174), "45+3")]
def scorebar(c, f, alpha=1.0, intro=1.0):
    hs = as_ = 0; flip = (None, 99); ev = None
    for (t, h, a, clk, e) in EVENTS:
        if f >= t:
            flip = ("h" if h != hs else "a", f - t); hs, as_ = h, a; ev = (e, f - t)
    clock = "00:00"
    for (t, k) in sorted(CLOCKS):
        if f >= t: clock = k
    s = 1.0; X, Y, Hh = 40, 163, 80
    L = Image.new("RGBA", (WD, 320), (0, 0, 0, 0)); g = ImageDraw.Draw(L); y = 20
    g.rectangle([X, y, X + 80, y + Hh], fill=(38, 74, 255)); cx, cy = X + 40, y + 40
    g.ellipse([cx - 26, cy - 26, cx + 26, cy + 26], fill=(255, 255, 255), outline=(20, 16, 106), width=3)
    pent = [(cx + 9 * math.cos(math.radians(-90 + 72 * i)), cy + 9 * math.sin(math.radians(-90 + 72 * i))) for i in range(5)]; g.polygon(pent, fill=(20, 16, 106))
    for i in range(5): a_ = math.radians(-90 + 72 * i); g.line([(cx + 9 * math.cos(a_), cy + 9 * math.sin(a_)), (cx + 22 * math.cos(a_), cy + 22 * math.sin(a_))], fill=(20, 16, 106), width=3)
    g.rectangle([X + 80, y, X + 300, y + Hh], fill=(237, 240, 247)); g.text((X + 190, y + 40), clock, font=font(52, 600), fill=(27, 31, 94), anchor="mm")
    g.rectangle([X + 312, y, X + 326, y + Hh], fill=(214, 48, 58))
    for i in range(660):  # navy -> blue gradient
        k = i / 660; g.line([(X + 326 + i, y), (X + 326 + i, y + Hh)], fill=(int(18 + 11 * k), int(12 + 8 * k), int(110 + 50 * k)))
    g.rectangle([X + 986, y, X + 1000, y + Hh], fill=(255, 255, 255))
    fo = font(50, 600); g.text((X + 352, y + 40), "ARS", font=fo, fill=(255, 255, 255), anchor="lm"); g.text((X + 960, y + 40), "RMA", font=fo, fill=(255, 255, 255), anchor="rm")
    g.text((X + 544, y + 40), ")", font=font(40, 400), fill=(255, 255, 255, 80), anchor="mm"); g.text((X + 756, y + 40), "(", font=font(40, 400), fill=(255, 255, 255, 80), anchor="mm")
    g.line([(X + 655, y + 18), (X + 655, y + 62)], fill=(255, 255, 255, 90), width=3)
    for side, v, x in [("h", hs, X + 611), ("a", as_, X + 701)]:
        k = flip[1] if flip[0] == side else 99; sc = 1 + 0.45 * math.sin(k / 12 * math.pi) if k < 12 else 1.0
        col = (255, 227, 106) if k < 10 else (255, 255, 255)
        g.text((x, y + 40), str(v), font=font(int(50 * sc), 700), fill=col, anchor="mm")
    if ev and ev[1] < 60:
        u = min(1, ev[1] / 6) * min(1, (60 - ev[1]) / 6)
        g.rectangle([X + 326, y + Hh, X + 986, y + Hh + int(62 * u)], fill=(255, 255, 255))
        if u > 0.6: g.text((X + 656, y + Hh + 31), "GOAL · " + ev[0], font=font(38), fill=(18, 12, 110), anchor="mm")
    if intro < 1: L = L.resize((max(1, int(WD * (0.6 + 0.4 * intro))), 320), Image.BILINEAR)
    if alpha < 1 or intro < 1: L.putalpha(L.getchannel("A").point(lambda v: int(v * alpha * intro)))
    c.alpha_composite(L, ((WD - L.width) // 2, Y - 20))

# captions: 2-word groups, white with a heavy dark stroke, keywords yellow; pop in
HI = {"laser", "light.", "out.", "gone", "wrong", "car", "park.", "machine.", "finished.", "kunai.", "burns", "push.", "teleports", "fast.",
      "done.", "sparks", "old.", "hair.", "hit.", "rewound", "scores.", "zero", "one.", "two.", "three.", "four.", "one", "two", "mbappé?", "rice:"}
GROUPS = []
i = 0
while i < len(W):
    g_ = [i]
    if i + 1 < len(W) and not W[i]["w"][-1] in ".?!:," and W[i + 1]["s"] - W[i]["e"] < 0.25: g_.append(i + 1)
    GROUPS.append(g_); i = g_[-1] + 1
def captions(c, f):
    t = (f + 2) / FPS; cur = None
    for k, g_ in enumerate(GROUPS):
        s = W[g_[0]]["s"]; e = W[GROUPS[k + 1][0]]["s"] if k + 1 < len(GROUPS) else W[-1]["e"] + 0.3
        if s <= t < e: cur = (g_, t - s)
    if not cur: return
    g_, dt = cur; words = [W[j]["w"].upper() for j in g_]; sc = 0.82 + 0.18 * ease(dt * FPS / 4)
    fo = font(int(84 * sc)); d = ImageDraw.Draw(c); sp = 22
    ws = [d.textlength(w, font=fo) for w in words]; x = WD / 2 - (sum(ws) + sp * (len(ws) - 1)) / 2; y = 0.7 * HT
    for w, wl, j in zip(words, ws, g_):
        col = (255, 214, 58) if W[j]["w"].lower() in HI else (255, 255, 255)
        d.text((x, y), w, font=fo, fill=col, stroke_width=12, stroke_fill=(16, 14, 24), anchor="lm"); x += wl + sp
def watermark(c):
    d = ImageDraw.Draw(c); d.text((WD - 40, HT - 250), "@footballese", font=font(40, 800), fill=(255, 255, 255, 235), stroke_width=5, stroke_fill=(0, 0, 0, 160), anchor="rm")

# ------------------------------------------------------------------ the 34 shots. Each: (start word, fn(f, a, b) -> RGBA canvas, fx dict)
SH = []
def shot(start, **k):
    def deco(fn): SH.append((start, fn, k)); return fn
    return deco
C = lambda im: im.convert("RGBA")
GROUND = 1800                      # feet line for MS framing on the start / finish plates
LENS_XY = (380, 690)               # the LX-0 lens on the "machine" plate (screen px)

# 1 "The laser machine is back."
@shot(0, flash_in=0)
def s1(f, a, b):
    c = C(bg("machine", f, a, b, 1.0, 1.12, 0.38, 0.42))
    if (f // 6) % 2 == 0: aura(c, LENS_XY[0], LENS_XY[1], 90, 90, (255, 60, 60), 1.2)
    return c
# 2 "Arsenal versus Real Madrid." - the line-up (back row Arsenal, front row Madrid)
@shot(5, whip=True)
def s2(f, a, b):
    c = C(bg("start_wide", f, a, b, 1.0, 1.06)); u = ease(seg(f, a, a + 10))
    for k, key in enumerate(["gabriel_1", "odegaard_1", "timber_1", "rice_5", "gyokeres_1", "raya_1"]):
        put(c, key, 110 + k * 172, 1400 + 10 * math.sin(f * 0.2 + k), 560, alpha=u)
    for k, key in enumerate(["courtois_5", "camavinga_5", "valverde_1", "bellingham_1", "diomande_1", "mbappe_1"]):
        put(c, key, 95 + k * 178, 1880, 700, alpha=u)
    return c
# 3 "Cross the line, move," - boots on the line
@shot(9)
def s3(f, a, b):
    c = C(bg("start_low", f, a, b, 1.0, 1.1))
    put(c, "rice_1", 330, 1900, 1500); put(c, "mbappe_1", 770, 1900, 1500, flip=True)
    return c
# 4 "and it fires at the speed of light." - side-on, the beam rips across
@shot(13)
def s4(f, a, b):
    c = C(bg("side", f, a, b, 1.0, 1.05))
    if f >= fr(15): beam(c, (-40, 980), (WD + 40, 1000), f=f, w=20, grow=ease(seg(f, fr(15), fr(15) + 4)))
    if fr(15) <= f < fr(15) + 3: c.alpha_composite(Image.new("RGBA", (WD, HT), (255, 255, 255, 150)))
    return c

# ---- R1 Rice vs Mbappe
# 5 "Rice: ten million times slower than light."
@shot(21)
def s5(f, a, b):
    c = C(bg("start_front", f, a, b, 1.0, 1.08)); u = seg(f, fr(23), fr(27))
    if f < fr(22): put(c, "rice_1", 540, GROUND, 1250)
    else:
        put(c, "rice_3", lerp(540, 300, u), GROUND, 1300 - 120 * u); lightning(c, (180, 800, 800, 1700), f, 3)
    if f >= fr(22): label(c, f, fr(22), "10,000,000× SLOWER")
    return c
# 6 "He's out." - the beam hits him
@shot(27, flash_in=3)
def s6(f, a, b):
    c = C(bg("start_front", f, a, b, 1.05, 1.1)); hit = f >= fr(28)
    if not hit: put(c, "rice_4", 540, GROUND, 1300)
    else:
        put(c, "rice_4", 540 + (f % 2) * 10, GROUND, 1300, rot=lerp(0, -14, seg(f, fr(28), fr(28) + 6)), tint=(255, 200, 200, 255))
        if f < fr(29, 4): beam(c, (WD + 60, 820), (560, 1050), f=f, w=18)
    if f >= fr(29): stamp(c, f, fr(29), "OUT")
    return c
# 7 "Mbappé?"
@shot(30)
def s7(f, a, b):
    c = C(bg("start_front", f, a, b, 1.1, 1.18)); put(c, "mbappe_1", 540, 2150, 1750); return c
# 8 "Gone in the second minute." - down the lanes, he is a streak; the beam fires late
@shot(31)
def s8(f, a, b):
    c = C(bg("lanes_back", f, a, b, 1.0, 1.04)); u = ease(seg(f, fr(31), fr(31) + 14))
    if u < 1: put(c, "mbappe_3", lerp(560, 560, u), lerp(1900, 760, u), lerp(1300, 40, u))
    dust(c, 560, 1880, f, fr(31))
    if fr(33) <= f < fr(33, 4): beam(c, (560, 600), (600, 1300), f=f, w=12)
    if fr(34, 1) <= f < fr(34, 4): beam(c, (560, 600), (480, 1600), f=f, w=12)
    return c
# 9 "Zero-one." - knee slide, arms crossed -> happy tears
@shot(36, flash_in=3)
def s9(f, a, b):
    c = C(bg("finish_front", f, a, b, 1.0, 1.06))
    if f < fr(37, 6): put(c, "mbappe_4", lerp(1300, 560, ease(seg(f, a, a + 8))), GROUND, 1150)
    else: put(c, "mbappe_5", 540, 2000, 1500); sparkles(c, (100, 500, 980, 1300), f)
    return c

# ---- R2 the lost swordsmen
# 10 "Gabriel and Diomande both run the wrong way."
@shot(38)
def s10(f, a, b):
    c = C(bg("lanes_back", f, a, b, 1.0, 1.05)); u = seg(f, fr(42), fr(46))
    if f < fr(42): put(c, "gabriel_1", 330, 1500, 700); put(c, "diomande_1", 760, 1500, 700)
    else:
        put(c, "gabriel_2", lerp(330, 220, u), lerp(1500, 2050, u), lerp(720, 1400, u), flip=True)
        put(c, "diomande_2", lerp(760, 880, u), lerp(1500, 2050, u), lerp(720, 1400, u))
    if f >= fr(44): label(c, f, fr(44), "WRONG WAY ↩", col=(255, 74, 74))
    return c
# 11 "Gabriel ends up in the car park."
@shot(46, whip=True)
def s11(f, a, b):
    c = C(bg("carpark", f, a, b, 1.0, 1.07)); put(c, "gabriel_5" if f >= fr(50) else "gabriel_3", 540, 1820, 1150)
    d = ImageDraw.Draw(c); text_stroke(d, (760, 650 + 10 * math.sin(f * 0.3)), "?", font(150), (255, 255, 255)); return c
# 12 "Diomande goes round the whole stadium" - a tiny runner crossing the far side of the bowl
@shot(53, whip=True)
def s12(f, a, b):
    c = C(bg("start_wide", f, a, b, 1.15, 1.0, 0.5, 0.4)); u = seg(f, a, b)
    put(c, "diomande_2", lerp(-60, 1140, u), 900 + 30 * math.sin(u * 6), 260, flip=False)
    streak(c, lerp(-300, 900, u), lerp(-60, 1140, u) - 60, 900, 260, alpha=90); return c
# 13 "and comes out behind the machine."
@shot(59)
def s13(f, a, b):
    c = C(bg("machine", f, a, b, 1.0, 1.04, 0.38, 0.42)); u = ease(seg(f, fr(60), fr(60) + 14))
    put(c, "diomande_3", lerp(650, 830, u), 1900, 1200); return c
# 14 "Technically, he finished. Zero-two." - lost look -> drawing the katana
@shot(65)
def s14(f, a, b):
    c = C(bg("finish_front", f, a, b, 1.04, 1.1))
    if f < fr(68): put(c, "diomande_3", 540, GROUND + 60, 1350)
    else:
        put(c, "diomande_4", 540, GROUND + 60, 1400)
        if f < fr(68, 10): sparkles(c, (600, 300, 950, 700), f, 4, (255, 255, 255))
    return c

# ---- R3 kunai
# 15 "Bellingham and Odegaard throw a kunai."
@shot(70)
def s15(f, a, b):
    c = C(bg("start_front", f, a, b, 1.0, 1.06))
    thr = f >= fr(73)
    put(c, "odegaard_2" if thr else "odegaard_1", 300, GROUND, 1050)
    put(c, "bellingham_2" if thr else "bellingham_1", 790, GROUND, 1100, flip=thr)
    if thr:
        u = seg(f, fr(73), fr(73) + 10); kunai(c, lerp(480, 540, u), lerp(1250, 600, u), 45 + f * 40, lerp(0.9, 0.3, u)); kunai(c, lerp(620, 560, u), lerp(1260, 620, u), -45 - f * 40, lerp(0.9, 0.3, u))
    return c
# 16 "The laser burns Bellingham's," - side-on: the beam meets the kunai mid-air
@shot(76, whip=True)
def s16(f, a, b):
    c = C(bg("side", f, a, b, 1.1, 1.2)); hb = fr(78, 3); u = seg(f, a, hb)
    if f < hb: kunai(c, lerp(-80, 560, u), 980, -90 + f * 50, 1.3)
    if hb - 1 <= f < hb + 4: beam(c, (WD + 40, 760), (560, 980), f=f, w=18)
    if hb <= f < hb + 6:
        r = 60 + 40 * (f - hb); aura(c, 560, 980, r, r, (255, 170, 90), 2.0)
    return c
# 17 "but light doesn't push." - the machine's feed: beam on Odegaard's kunai, it keeps flying
@shot(80)
def s17(f, a, b):
    c = C(bg("hud", f, a, b, 1.0, 1.08)); u = seg(f, a, fr(84))
    x, y = lerp(500, 540, u), lerp(1100, 780, u); kunai(c, x, y, 180 + f * 40, lerp(0.9, 0.45, u))
    if fr(81, 2) <= f < fr(83, 2): beam(c, (540, 330), (x, y), f=f, w=10)
    target(c, (x - 90, y - 90, x + 90, y + 90), f)
    hud(c, f, ["TARGET: KUNAI", "PUSH: ≈ 0 N", "STATUS: STILL FLYING"]); return c
# 18 "Odegaard's lands at the finish line,"
@shot(84)
def s18(f, a, b):
    c = C(bg("finish_front", f, a, b, 1.25, 1.35, 0.35, 0.75)); land = fr(85, 2)
    if f < land: u = seg(f, a, land); kunai(c, lerp(200, 380, u), lerp(400, 1450, u), 150, 1.4)
    else:
        kunai(c, 380 + (3 if f - land < 4 and f % 2 else 0), 1450, 160, 1.4); dust(c, 400, 1540, f, land, 5)
    return c
# 19 "and he teleports to it. One-two."
@shot(90)
def s19(f, a, b):
    c = C(bg("finish_front", f, a, b, 1.0, 1.06)); kunai(c, 330, 1700, 160, 1.0); app = fr(92)
    if app <= f < app + 4: c.alpha_composite(Image.new("RGBA", (WD, HT), (255, 245, 200, 200)))
    if f >= app:
        key = "odegaard_3" if f < fr(95) else "odegaard_5"; aura(c, 560, 1200, 330, 520, (255, 220, 110), 1.0 if f < fr(95) else 0.5)
        put(c, key, 560, GROUND + 40, 1300); sparkles(c, (150, 500, 950, 1500), f, 6)
    return c

# ---- R4 light
# 20 "Timber is fast."
@shot(97, whip=True)
def s20(f, a, b):
    c = C(bg("side", f, a, b, 1.0, 1.0, 0.5, 0.5, dx=0.0)); u = seg(f, a, b)
    x = lerp(-200, 1300, u); streak(c, x - 900, x - 250, 1750, 1000, alpha=90); put(c, "timber_3", x, 1750 + 14 * abs(math.sin(f * 0.6)), 1000)
    return c
# 21 "Valverde is made of light."
@shot(100)
def s21(f, a, b):
    c = C(bg("start_front", f, a, b, 1.05, 1.12)); lit = f >= fr(102)
    if lit: aura(c, 540, 1150, 420, 700, (255, 215, 90), 1.4); sparkles(c, (100, 400, 980, 1600), f, 10)
    put(c, "valverde_2" if lit else "valverde_1", 540, GROUND + 60, 1450); return c
# 22 "Every image of him hits the machine at once," - feed: a corridor of golden copies
@shot(105)
def s22(f, a, b):
    c = C(bg("hud", f, a, b, 1.0, 1.05)); n = min(8, 1 + (f - a) // 3)
    for k in range(n - 1, -1, -1):
        h = 1150 * (0.82 ** k); y = 1750 - 900 * (1 - 0.82 ** k)
        aura(c, 560, y - h / 2, h * 0.35, h * 0.55, (255, 215, 90), 0.6); put(c, "valverde_3", 560, y, int(h), alpha=1.0 if k == 0 else 0.75)
        if k < 4: target(c, (560 - h * 0.3, y - h, 560 + h * 0.3, y), f)
    hud(c, f, ["TARGETS: 41", "IMAGE GAP: 0.000 µs", "LOCK: ALL"]); return c
# 23 "and he's already done. One-three." - smug -> light finger
@shot(114, flash_in=3)
def s23(f, a, b):
    c = C(bg("finish_front", f, a, b, 1.0, 1.06)); aura(c, 540, 1150, 380, 620, (255, 215, 90), 0.9)
    if f < fr(116): put(c, "valverde_5", 540, GROUND + 40, 1400)
    else:
        put(c, "valverde_4", 480, GROUND + 140, 1500)
        beam(c, (760, 1080), (WD + 60, 1040), col=(255, 210, 70), f=f, w=14, grow=ease(seg(f, fr(116), fr(116) + 4)))
    return c

# ---- R5 lightning
# 24 "Camavinga sparks up."
@shot(120, whip=True)
def s24(f, a, b):
    c = C(bg("start_front", f, a, b, 1.05, 1.12)); up = f >= fr(121)
    put(c, "camavinga_2" if up else "camavinga_1", 540, GROUND + (60 if up else 0), 1450 if up else 1000)
    lightning(c, (80, 500, 1000, 1700), f, 7 if up else 3); return c
# 25 "Gyokeres moves at a third of light speed."
@shot(123)
def s25(f, a, b):
    c = C(bg("side", f, a, b, 1.0, 1.0)); u = seg(f, fr(124), b)
    x = lerp(300, 1500, ease(u)) if f >= fr(124) else 300
    put(c, "gyokeres_3" if f >= fr(124) else "gyokeres_1", x, 1760, 1050); lightning(c, (x - 300, 900, x + 200, 1700), f, 5)
    if f >= fr(124): streak(c, x - 1100, x - 250, 1760, 1050, col=(170, 220, 255), alpha=120)
    return c
# 26 "The machine shoots where it sees him," - feed, the beam lands where he WAS
@shot(131)
def s26(f, a, b):
    c = C(bg("hud", f, a, b, 1.0, 1.05)); u = seg(f, a, b); y = lerp(1700, 1250, u); h = lerp(800, 420, u)
    put(c, "gyokeres_3", 540, y, int(h)); lightning(c, (540 - h * 0.4, y - h, 540 + h * 0.4, y), f, 3)
    target(c, (540 - h * 0.35, y - h + 40 * 0, 540 + h * 0.35, y), f)
    if fr(136) <= f < fr(136, 3): beam(c, (540, 330), (560, min(1900, y + 250)), f=f, w=12)
    hud(c, f, ["IMAGE AGE: 0.05 µs", "AIM: LAST SEEN", "RESULT: MISS"]); return c
# 27 "but that image is already old." - side-on run, beams snapping just over his head
@shot(138)
def s27(f, a, b):
    c = C(bg("side", f, a, b, 1.06, 1.06)); x = 560 + 10 * math.sin(f)
    streak(c, -100, x - 250, 1780, 1100, col=(170, 220, 255), alpha=110); put(c, "gyokeres_3", x, 1780 + 14 * abs(math.sin(f * 0.6)), 1100)
    lightning(c, (x - 300, 900, x + 200, 1700), f, 4)
    for g0 in (fr(139), fr(141), fr(143)):
        if g0 <= f < g0 + 3: beam(c, (WD + 60, 560), (x - 120, 690), f=f, w=14)
    return c
# 28 "Every beam just trims his hair. Two-three."
@shot(144)
def s28(f, a, b):
    c = C(bg("finish_front", f, a, b, 1.05, 1.12))
    if f < fr(150): put(c, "gyokeres_2", 540, GROUND + 60, 1450); steam(c, 540, 520, f)
    else: put(c, "gyokeres_5", 540, 2050, 1500); lightning(c, (100, 500, 1000, 1500), f, 4)
    return c

# ---- R6 rewind
# 29 "Raya gets hit."
@shot(152, whip=True)
def s29(f, a, b):
    c = C(bg("start_front", f, a, b, 1.04, 1.1)); hit = f >= fr(154)
    put(c, "raya_3" if hit else "raya_1", 540 + (8 * (f % 2) if hit and f < fr(154, 6) else 0), GROUND + 40, 1400)
    if hit and f < fr(154, 4): beam(c, (WD + 60, 700), (520, 1000), f=f, w=18)
    return c
# 30 "Courtois gets hit too."
@shot(155)
def s30(f, a, b):
    c = C(bg("start_front", f, a, b, 1.04, 1.1)); hit = f >= fr(157)
    put(c, "courtois_3" if hit else "courtois_2", 540 + (8 * (f % 2) if hit and f < fr(157, 6) else 0), GROUND + 40, 1450)
    if hit and f < fr(157, 4): beam(c, (-60, 640), (560, 900), f=f, w=18)
    return c
# 31 "He didn't like that,"
@shot(159)
def s31(f, a, b):
    c = C(bg("start_front", f, a, b, 1.12, 1.2)); put(c, "courtois_3", 540, 2700, 2500, tint=(255, 238, 238, 255))
    d = ImageDraw.Draw(c)
    for k in range(4): ang = k * 1.57 + 0.4; d.line([(850 + 30 * math.cos(ang), 420 + 30 * math.sin(ang)), (850 + 80 * math.cos(ang), 420 + 80 * math.sin(ang))], fill=(226, 56, 77), width=16)
    return c
# 32 "so he rewound time," - staff rings, the world spins back
@shot(163, flash_in=4)
def s32(f, a, b):
    c = C(bg("start_front", f, a, b, 1.2, 1.0)); rings(c, 760, 1200, f); put(c, "courtois_4", 540, GROUND + 40, 1450)
    if f >= fr(165):
        d = ImageDraw.Draw(c); text_stroke(d, (60, 330), "◀◀ REWIND", font(78), (255, 255, 255), anchor="lm")
        for y in range(0, HT, 9): d.line([(0, y), (WD, y)], fill=(255, 255, 255, 18), width=2)
    return c
# 33 "back to stoppage time, where Bellingham scores."
@shot(167, zoom_in=True)
def s33(f, a, b):
    c = C(bg("finish_front", f, a, b, 1.0, 1.08))
    if f < fr(172): put(c, "bellingham_1", 540, GROUND + 40, 1350)
    else: put(c, "bellingham_4", 540, GROUND + 60, 1450); sparkles(c, (80, 400, 1000, 1500), f, 8)
    return c
# 34 "Two-four." - back on LX-0 (the loop: ends on shot 1's opening frame)
@shot(174, flash_in=4)
def s34(f, a, b):
    c = C(bg("machine", f, a, b, 1.12, 1.0, 0.38, 0.42))
    if (f // 6) % 2 == 0: aura(c, LENS_XY[0], LENS_XY[1], 90, 90, (255, 60, 60), 1.2)
    return c

STARTS = [fr(s) for s, _, _ in SH] + [LAST]
def frame(f):
    i = max(k for k in range(len(SH)) if STARTS[k] <= f); a, b = STARTS[i], STARTS[i + 1]; _, fn, k = SH[i]
    c = fn(f, a, b)
    if i >= 1:
        intro = ease(seg(f, STARTS[1], STARTS[1] + 8)) if i == 1 else 1.0
        scorebar(c, f, alpha=min(1, (LAST - 6 - f) / 6) if i == len(SH) - 1 else 1.0, intro=intro)
    if i == 19 or i in (20, 21): subscribe(c, f, fr(100), fr(117))
    captions(c, f); watermark(c)
    rgb = c.convert("RGB")
    # transitions: flash in, whip (horizontal smear) in
    t = f - a
    if k.get("flash_in") and t < k["flash_in"]: rgb = Image.blend(rgb, Image.new("RGB", rgb.size, (255, 255, 255)), 0.8 * (1 - t / k["flash_in"]))
    if k.get("whip") and t < 5:
        sm = rgb.filter(ImageFilter.BoxBlur(0)); sh = int((5 - t) * 60); arr = np.asarray(rgb).astype(np.float32)
        acc = sum(np.roll(arr, d, axis=1) for d in range(0, sh, max(1, sh // 8))) / len(range(0, sh, max(1, sh // 8))); rgb = Image.fromarray(acc.astype(np.uint8))
    if k.get("zoom_in") and t < 6:
        z = 1 + 0.25 * (1 - t / 6); w, h = WD / z, HT / z; rgb = rgb.crop((int((WD - w) / 2), int((HT - h) / 2), int((WD + w) / 2), int((HT + h) / 2))).resize((WD, HT))
    # light grain + vignette
    return rgb

def _render(args):
    f, out = args; frame(f).save(os.path.join(out, f"f{f:05d}.png"), compress_level=1); return f

if __name__ == "__main__":
    mode, out = sys.argv[1], sys.argv[2]; os.makedirs(out, exist_ok=True)
    if mode == "stills": fs = [int(x) for x in sys.argv[3].split(",")]
    else:
        a = int(sys.argv[sys.argv.index("--from") + 1]) if "--from" in sys.argv else 0
        b = int(sys.argv[sys.argv.index("--to") + 1]) if "--to" in sys.argv else LAST
        fs = list(range(a, b))
    procs = int(sys.argv[sys.argv.index("--procs") + 1]) if "--procs" in sys.argv else 4
    from multiprocessing import Pool
    with Pool(procs) as p:
        for i, _ in enumerate(p.imap_unordered(_render, [(f, out) for f in fs], chunksize=4)):
            if i % 100 == 0: print(i, "/", len(fs), flush=True)
    print("done", len(fs))
