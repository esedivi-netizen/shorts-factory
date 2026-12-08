"""10-second "Can they break a DIAMOND WALL?" football test short (1080x1920, 30 fps).

Format borrowed from the "Can X survive Y?" 3D test shorts: flat studio backdrop, pixel label + icon
at the top, one test per player, red X / green tick verdict, physics payoff.

    python test_shorts/diamond_wall.py out/diamond_wall_test.mp4
Players are transparent PNG cutouts in test_shorts/players/ (bottom edge = waist, shown cropped by frame).
"""
import math
import os
import subprocess
import sys

import numpy as np
import soundfile as sf
from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "common"))
import sfx  # noqa: E402

W, H, FPS, DUR = 1080, 1920, 30, 10.0
N = int(FPS * DUR)
BOLD = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
rng = np.random.default_rng(10)

# ---------------------------------------------------------------- timeline (seconds)
T_WALL_LAND = 0.55
T_R1, T_M_KICK, T_M_HIT, T_M_X, T_M_OUT = 1.30, 2.40, 2.70, 3.10, 3.90
T_R2, T_SIU, T_R_KICK, T_R_HIT, T_R_OK = 4.30, 5.00, 5.80, 6.02, 6.50
T_END = 8.30

FLOOR = 1256                     # wall base
WALL_X, WALL_Y, PX = 600, 640, 7  # wall top-left, pixel size
HIT = (768, 930)                 # impact point on wall


def clamp01(x):
    return max(0.0, min(1.0, x))


def seg(t, a, b):
    return clamp01((t - a) / (b - a))


def back_out(u):
    c1 = 1.70158
    return 1 + (c1 + 1) * (u - 1) ** 3 + c1 * (u - 1) ** 2


# ---------------------------------------------------------------- pixel-art helpers
def pix_text(txt, max_w=980, max_scale=8, color=(255, 255, 255)):
    f = ImageFont.truetype(BOLD, 15)
    l, t, r, b = f.getbbox(txt)
    w, h = r - l + 6, b - t + 6
    m = Image.new("L", (w, h), 0)
    d = ImageDraw.Draw(m)
    d.fontmode = "1"
    d.text((3 - l, 3 - t), txt, font=f, fill=255)
    m = m.point(lambda v: 255 if v > 127 else 0)
    ol = m.filter(ImageFilter.MaxFilter(3))
    sc = max(2, min(max_scale, max_w // w))
    img = Image.new("RGBA", (w, h + 1), (0, 0, 0, 0))
    shadow = Image.new("RGBA", (w, h), (0, 0, 0, 120))
    img.paste(shadow, (0, 1), ol)
    img.paste(Image.new("RGBA", (w, h), (20, 20, 20, 255)), (0, 0), ol)
    img.paste(Image.new("RGBA", (w, h), color + (255,)), (0, 0), m)
    return img.resize((w * sc, (h + 1) * sc), Image.NEAREST)


def pix_icon(kind, sc=10):
    s = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
    d = ImageDraw.Draw(s)
    if kind == "gem":
        d.polygon([(4, 2), (11, 2), (14, 6), (7, 14), (1, 6)], fill=(20, 20, 20, 255))
        d.polygon([(5, 3), (10, 3), (12, 6), (7, 12), (3, 6)], fill=(80, 220, 235, 255))
        d.polygon([(5, 3), (7, 3), (5, 6), (3, 6)], fill=(200, 250, 255, 255))
        d.line([(3, 6), (12, 6)], fill=(40, 170, 190, 255))
        d.polygon([(8, 7), (11, 7), (7, 12)], fill=(40, 170, 190, 255))
    elif kind == "x":
        for o in (-1, 0, 1):
            d.line([(3 + o, 3), (12 + o, 12)], fill=(20, 20, 20, 255), width=1)
            d.line([(12 + o, 3), (3 + o, 12)], fill=(20, 20, 20, 255), width=1)
        d.line([(3, 3), (12, 12)], fill=(230, 40, 40, 255), width=2)
        d.line([(12, 3), (3, 12)], fill=(230, 40, 40, 255), width=2)
    elif kind == "ok":
        d.line([(2, 8), (6, 12), (14, 3)], fill=(20, 20, 20, 255), width=4)
        d.line([(2, 8), (6, 12), (14, 3)], fill=(60, 220, 70, 255), width=2)
    return s.resize((16 * sc, 16 * sc), Image.NEAREST)


def make_wall():
    """Diamond block wall: 6x11 tiles of 8x8 pixels, upscaled to chunky pixel art."""
    cols, rows = 6, 11
    a = np.zeros((rows * 8, cols * 8, 3), np.uint8)
    base = np.array([95, 222, 232])
    for r in range(rows):
        for c in range(cols):
            tile = np.tile(base, (8, 8, 1)).astype(int)
            noise = rng.integers(-18, 18, (8, 8, 1))
            tile += noise
            for _ in range(5):  # sparkle pixels
                y, x = rng.integers(1, 7, 2)
                tile[y, x] = [215, 255, 255]
            for _ in range(4):
                y, x = rng.integers(1, 7, 2)
                tile[y, x] = [45, 160, 180]
            tile[0, :] = tile[:, 0] = [170, 245, 250]
            tile[7, :] = tile[:, 7] = [35, 130, 150]
            a[r * 8:(r + 1) * 8, c * 8:(c + 1) * 8] = np.clip(tile, 0, 255)
    img = Image.fromarray(a).resize((cols * 8 * PX, rows * 8 * PX), Image.NEAREST).convert("RGBA")
    d = ImageDraw.Draw(img)
    d.rectangle([0, 0, img.width - 1, img.height - 1], outline=(20, 20, 20, 255), width=6)
    return img, cols, rows


def make_ball(size=440):
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    c, r = size / 2, size / 2 - 10
    d.ellipse([c - r, c - r, c + r, c + r], fill=(250, 250, 250, 255), outline=(20, 20, 20, 255), width=16)

    def pent(cx, cy, rr, rot):
        return [(cx + rr * math.cos(rot + k * 2 * math.pi / 5), cy + rr * math.sin(rot + k * 2 * math.pi / 5))
                for k in range(5)]
    d.polygon(pent(c, c, r * 0.3, -math.pi / 2), fill=(25, 25, 25, 255))
    for k in range(5):
        ang = -math.pi / 2 + k * 2 * math.pi / 5 + math.pi / 5
        px, py = c + r * 0.82 * math.cos(ang), c + r * 0.82 * math.sin(ang)
        d.polygon(pent(px, py, r * 0.24, ang), fill=(25, 25, 25, 255))
        d.line([(c + r * 0.3 * math.cos(ang), c + r * 0.3 * math.sin(ang)), (px, py)], fill=(25, 25, 25, 255), width=8)
    mask = Image.new("L", (size, size), 0)
    ImageDraw.Draw(mask).ellipse([c - r, c - r, c + r, c + r], fill=255)
    img.putalpha(Image.fromarray(np.minimum(np.asarray(img.getchannel("A")), np.asarray(mask))))
    ImageDraw.Draw(img).ellipse([c - r, c - r, c + r, c + r], outline=(20, 20, 20, 255), width=16)
    return img.resize((size // 2, size // 2), Image.LANCZOS)


def make_backdrop():
    y = np.linspace(0, 1, H)[:, None]
    top, mid, bot = np.array([150, 205, 178]), np.array([205, 238, 214]), np.array([170, 216, 186])
    hz = FLOOR / H
    col = np.where(y < hz, top + (mid - top) * (y / hz) ** 1.6, mid + (bot - mid) * ((y - hz) / (1 - hz)) ** 0.8)
    a = np.repeat(col[:, None, :], W, axis=1).reshape(H, W, 3)
    xx = np.linspace(-1, 1, W)[None, :]
    yy = np.linspace(-1, 1, H)[:, None]
    a *= (1 - 0.18 * (xx ** 2 + yy ** 2) / 2)[..., None]
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).convert("RGBA")


def crack_lines():
    lines = []
    for i in range(8):
        ang = i * 2 * math.pi / 8 + rng.uniform(-0.3, 0.3)
        x, y = HIT[0] - WALL_X, HIT[1] - WALL_Y
        pts = [(x, y)]
        for _ in range(rng.integers(5, 9)):
            ang += rng.uniform(-0.5, 0.5)
            L = rng.uniform(18, 38)
            x, y = x + L * math.cos(ang), y + L * math.sin(ang)
            pts.append((x, y))
        lines.append(pts)
    return lines


# ---------------------------------------------------------------- shards physics (precomputed)
def simulate_shards(wall, cols, rows):
    tile = 8 * PX
    shards = []
    for r in range(rows):
        for c in range(cols):
            piece = wall.crop((c * tile, r * tile, (c + 1) * tile, (r + 1) * tile))
            cx, cy = WALL_X + c * tile + tile / 2, WALL_Y + r * tile + tile / 2
            dx, dy = cx - HIT[0], cy - HIT[1]
            dist = math.hypot(dx, dy) + 1
            spd = rng.uniform(700, 1500) * (1.2 - min(dist, 400) / 500)
            depth = rng.uniform(0, 1)
            shards.append(dict(img=piece, x=cx, y=cy, vx=dx / dist * spd + rng.uniform(-200, 200),
                               vy=dy / dist * spd - rng.uniform(300, 900), a=0.0, va=rng.uniform(-720, 720),
                               depth=depth, floor=FLOOR + depth * 420, bounces=0, s=1.0))
    frames = []
    dt = 1 / FPS
    n_steps = int((DUR - T_R_HIT) * FPS) + 2
    for _ in range(n_steps):
        frames.append([(sh["x"], sh["y"], sh["a"], sh["s"]) for sh in shards])
        for sh in shards:
            if sh["bounces"] >= 3:
                continue
            sh["vy"] += 2600 * dt
            sh["x"] += sh["vx"] * dt
            sh["y"] += sh["vy"] * dt
            sh["a"] += sh["va"] * dt
            sh["s"] = min(1 + sh["depth"] * 0.7, sh["s"] + sh["depth"] * 1.6 * dt)
            if sh["y"] + tile * sh["s"] / 2 > sh["floor"] and sh["vy"] > 0:
                sh["y"] = sh["floor"] - tile * sh["s"] / 2
                sh["vy"] *= -0.32
                sh["vx"] *= 0.55
                sh["va"] *= 0.5
                sh["bounces"] += 1
    return shards, frames


# ---------------------------------------------------------------- audio
def build_audio(path):
    SR = sfx.SR
    t = lambda d: np.arange(int(d * SR)) / SR  # noqa: E731

    def tinks(d=0.9, n=45):
        out = np.zeros(int(d * SR))
        for _ in range(n):
            f = rng.uniform(2200, 7500)
            L = int(rng.uniform(0.05, 0.25) * SR)
            a = int(rng.uniform(0, d * 0.7) ** 1.5 * SR / (d * 0.7) ** 0.5)
            tt = np.arange(L) / SR
            s = np.sin(2 * np.pi * f * tt) * np.exp(-tt * rng.uniform(25, 60))
            b = min(len(out), a + L)
            out[a:b] += s[: b - a] * rng.uniform(0.3, 1)
        return out / (np.abs(out).max() + 1e-9)

    def crack():
        n = rng.standard_normal(int(0.25 * SR)) * np.exp(-t(0.25) * 30)
        return sfx._norm(sfx._bp(n, 1500, 9000) + 0.6 * tinks(0.25, 10), 0.8)

    def shatter():
        n = rng.standard_normal(int(1.0 * SR)) * np.exp(-t(1.0) * 5)
        return sfx._norm(0.7 * sfx._bp(n, 800, 12000) + tinks(1.0, 70) + 0.8 * sfx.impact(1.0), 0.95)

    def buzzer():
        tt = t(0.5)
        x = np.sign(np.sin(2 * np.pi * 140 * tt)) + 0.5 * np.sign(np.sin(2 * np.pi * 147 * tt))
        return sfx._norm(sfx._lp(x, 2500) * np.minimum(1, (0.5 - tt) * 20), 0.45)

    def ding():
        tt = t(0.9)
        x = sum(np.sin(2 * np.pi * f * tt) * np.exp(-tt * k) for f, k in [(1318, 4), (1976, 6), (2637, 9)])
        return sfx._norm(x, 0.5)

    def kick():
        k = sfx.impact(0.35)
        p = sfx.pop(0.12)
        k[: len(p)] += p
        return sfx._norm(k, 0.9)

    ev = [
        (0.0, sfx.whistle(0.5), 0.8),
        (0.15, sfx.whoosh(0.4), 0.6),
        (T_WALL_LAND, sfx.impact(0.9), 0.9),
        (T_R1, sfx.whoosh(0.35), 0.7),
        (T_M_KICK, kick(), 0.8),
        (T_M_KICK, sfx.whoosh(0.3), 0.5),
        (T_M_HIT, sfx.impact(0.6), 0.8),
        (T_M_HIT, crack(), 0.8),
        (T_M_X, buzzer(), 0.7),
        (T_M_OUT, sfx.whoosh(0.3), 0.5),
        (T_R2, sfx.whoosh(0.35), 0.7),
        (T_SIU, sfx.riser(0.85), 0.6),
        (T_R_KICK, kick(), 0.9),
        (T_R_KICK, sfx.whoosh(0.25), 0.6),
        (T_R_HIT, shatter(), 1.0),
        (T_R_OK, ding(), 0.8),
        (T_END - 0.6, sfx.crowd(2.3), 0.55),
        (T_END, sfx.whoosh(0.35), 0.5),
    ]
    bed = sfx.music_bed(DUR, bpm=124)
    out = sfx.mix(DUR, ev)
    out[: len(bed)] += bed * 0.35
    out = out[: int(DUR * SR)]
    out = out / (np.abs(out).max() + 1e-9) * 0.95
    sf.write(path, out.astype(np.float32), SR)


# ---------------------------------------------------------------- render
def comp(dst, im, x, y):
    """Alpha-composite im onto dst at (x, y), allowing negative / off-frame positions."""
    x, y = int(x), int(y)
    if x >= W or y >= H or x + im.width <= 0 or y + im.height <= 0:
        return
    cx0, cy0 = max(0, -x), max(0, -y)
    cx1, cy1 = min(im.width, W - x), min(im.height, H - y)
    dst.alpha_composite(im.crop((cx0, cy0, cx1, cy1)), (x + cx0, y + cy0))


def main(out_path):
    os.makedirs(os.path.dirname(os.path.abspath(out_path)), exist_ok=True)
    players = {}
    for name in ("messi", "ronaldo"):
        im = Image.open(os.path.join(HERE, "players", f"{name}.png")).convert("RGBA")
        h = 900
        players[name] = im.resize((int(im.width * h / im.height), h), Image.LANCZOS)
    aura = {k: Image.merge("RGBA", (Image.new("L", v.size, 255), Image.new("L", v.size, 170),
                                     Image.new("L", v.size, 40), v.getchannel("A").filter(ImageFilter.MaxFilter(15))
                                     .filter(ImageFilter.GaussianBlur(18)))) for k, v in players.items()}
    for k in aura:  # pad so the glow is not clipped
        pad = Image.new("RGBA", (aura[k].width + 80, aura[k].height + 80), (0, 0, 0, 0))
        pad.paste(aura[k], (40, 40))
        aura[k] = pad

    bg = make_backdrop()
    wall, cols, rows = make_wall()
    cracks = crack_lines()
    ball0 = make_ball()
    shards, shard_frames = simulate_shards(wall, cols, rows)
    shadow = Image.new("RGBA", (wall.width + 160, 90), (0, 0, 0, 0))
    ImageDraw.Draw(shadow).ellipse([0, 0, shadow.width, shadow.height], fill=(0, 40, 20, 110))
    shadow = shadow.filter(ImageFilter.GaussianBlur(14))
    dust = [dict(vx=rng.uniform(-900, 900), vy=rng.uniform(-1100, 300), s=int(rng.integers(8, 22)),
                 c=tuple(int(v) for v in rng.choice([[255, 255, 255], [150, 240, 250], [80, 210, 225]])))
            for _ in range(70)]

    txt = {
        "t1": pix_text("CAN THEY BREAK"), "t2": pix_text("A DIAMOND WALL?", color=(130, 240, 250)),
        "messi": pix_text("MESSI"), "ronaldo": pix_text("RONALDO"),
        "siu": pix_text("SIUUU!", max_w=420, color=(255, 220, 40)),
        "next": pix_text("WHO'S NEXT?"), "cm": pix_text("COMMENT A PLAYER", max_w=900, color=(255, 230, 90)),
    }
    gem, xi, oki = pix_icon("gem", 9), pix_icon("x", 9), pix_icon("ok", 9)

    wav = os.path.splitext(out_path)[0] + "_mix.wav"
    build_audio(wav)
    ff = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}",
                           "-r", str(FPS), "-i", "-", "-i", wav, "-c:v", "libx264", "-preset", "medium", "-crf", "18",
                           "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-shortest",
                           "-movflags", "+faststart", out_path], stdin=subprocess.PIPE)

    def paste_c(dst, im, cx, cy, scale=1.0):
        if scale <= 0.01:
            return
        if scale != 1.0:
            im = im.resize((max(1, int(im.width * scale)), max(1, int(im.height * scale))), Image.NEAREST)
        comp(dst, im, cx - im.width / 2, cy - im.height / 2)

    def pop_scale(t, t0, d=0.25):
        u = seg(t, t0, t0 + d)
        return back_out(u) if u > 0 else 0

    def ball_pos(u, start=(470, 1660), ctrl=(540, 980), end=HIT):
        x = (1 - u) ** 2 * start[0] + 2 * (1 - u) * u * ctrl[0] + u ** 2 * end[0]
        y = (1 - u) ** 2 * start[1] + 2 * (1 - u) * u * ctrl[1] + u ** 2 * end[1]
        return x, y, 190 + (80 - 190) * u

    for f in range(N):
        t = f / FPS
        scene = bg.copy()

        # ---- wall (falls in, cracks in round 1, shatters in round 2)
        if t < T_R_HIT:
            u = seg(t, 0.15, T_WALL_LAND)
            wy = WALL_Y - (1 - u ** 2) * 1500
            shadow_a = u
            if shadow_a > 0:
                sh = shadow.copy()
                sh.putalpha(sh.getchannel("A").point(lambda v: int(v * shadow_a)))
                scene.alpha_composite(sh, (WALL_X - 80, FLOOR - 45))
            w = wall
            if t >= T_M_HIT:
                w = wall.copy()
                d = ImageDraw.Draw(w)
                grow = seg(t, T_M_HIT, T_M_HIT + 0.15)
                # more cracks while Ronaldo charges up
                extra = 1 + 0.6 * seg(t, T_R_KICK, T_R_HIT)
                for pts in cracks:
                    k = max(2, int(len(pts) * min(1, grow * extra)))
                    d.line(pts[:k], fill=(20, 20, 20, 255), width=7)
                    d.line(pts[:k], fill=(235, 255, 255, 255), width=2)
            scene.alpha_composite(w, (WALL_X, int(wy)))
        else:
            fi = min(len(shard_frames) - 1, int((t - T_R_HIT) * FPS))
            for sh, (x, y, a, s) in zip(shards, shard_frames[fi]):
                im = sh["img"]
                if s != 1:
                    im = im.resize((int(im.width * s), int(im.height * s)), Image.NEAREST)
                im = im.rotate(a, expand=True, resample=Image.NEAREST)
                comp(scene, im, x - im.width / 2, y - im.height / 2)
            dt = t - T_R_HIT
            if dt < 0.7:
                d = ImageDraw.Draw(scene)
                for p in dust:
                    x = HIT[0] + p["vx"] * dt
                    y = HIT[1] + p["vy"] * dt + 1300 * dt * dt
                    s = p["s"] * (1 - dt / 0.7)
                    d.rectangle([x - s / 2, y - s / 2, x + s / 2, y + s / 2], fill=p["c"] + (255,))

        # ---- ball
        def draw_ball(x, y, size, spin, trail_col=None, trail=()):
            for i, (tx, ty, ts) in enumerate(trail):
                a = int(150 * (i + 1) / (len(trail) + 1))
                r = ts / 2 * (0.6 + 0.4 * (i + 1) / len(trail))
                ov = Image.new("RGBA", scene.size, (0, 0, 0, 0))
                ImageDraw.Draw(ov).ellipse([tx - r, ty - r, tx + r, ty + r], fill=trail_col + (a,))
                scene.alpha_composite(ov)
            b = ball0.rotate(spin, resample=Image.BICUBIC).resize((int(size), int(size)), Image.LANCZOS)
            comp(scene, b, x - size / 2, y - size / 2)

        ball_draw = None
        if T_M_KICK <= t < T_M_HIT:
            u = seg(t, T_M_KICK, T_M_HIT)
            tr = [ball_pos(max(0, u - k * 0.07)) for k in (4, 3, 2, 1)]
            ball_draw = (*ball_pos(u), -t * 1400, (255, 255, 255), tr)
        elif T_M_HIT <= t < T_M_HIT + 0.55:
            u = seg(t, T_M_HIT, T_M_HIT + 0.55)
            x = HIT[0] - 420 * u
            y = HIT[1] - 260 * math.sin(math.pi * u * 0.8) + 1300 * u * u
            ball_draw = (x, y, 80 + 150 * u, t * 900, None, ())
        elif T_R_KICK <= t < T_R_HIT:
            u = seg(t, T_R_KICK, T_R_HIT)
            tr = [ball_pos(max(0, u - k * 0.08)) for k in (5, 4, 3, 2, 1)]
            ball_draw = (*ball_pos(u), -t * 2200, (255, 140, 20), tr)
        elif T_R_HIT <= t < T_R_HIT + 0.3:
            u = seg(t, T_R_HIT, T_R_HIT + 0.3)
            ball_draw = (HIT[0] + 160 * u, HIT[1] - 330 * u, 80 * (1 - u), -t * 2200, (255, 140, 20), ())

        # ---- players
        def draw_player(name, x0, sx=1.0, sy=1.0, dy=0, glow=0.0):
            im = players[name]
            if sx != 1 or sy != 1:
                im = im.resize((int(im.width * sx), int(im.height * sy)), Image.LANCZOS)
            x = int(x0 + (players[name].width - im.width) / 2)
            y = int(H - im.height + 40 + dy)
            if glow > 0:
                g = aura[name].copy()
                g.putalpha(g.getchannel("A").point(lambda v: int(v * glow)))
                comp(scene, g, x - 40, y - 40)
            comp(scene, im, x, y)

        PXL = 40
        if T_R1 <= t < T_M_OUT + 0.4:
            xin = -520 + (PXL + 520) * back_out(seg(t, T_R1, T_R1 + 0.35)) if t < T_M_OUT else \
                PXL - 700 * seg(t, T_M_OUT, T_M_OUT + 0.3) ** 2
            wind = seg(t, T_M_KICK - 0.3, T_M_KICK) * (1 - seg(t, T_M_KICK, T_M_KICK + 0.08))
            kickp = seg(t, T_M_KICK, T_M_KICK + 0.06) * (1 - seg(t, T_M_KICK + 0.1, T_M_KICK + 0.3))
            sx, sy = 1 + 0.06 * wind - 0.03 * kickp, 1 - 0.05 * wind + 0.05 * kickp
            jit = 10 * math.sin(t * 70) * (1 - seg(t, T_M_X, T_M_X + 0.4)) if t >= T_M_X else 0
            draw_player("messi", xin + jit, sx, sy)
        if T_R2 <= t:
            if t < T_END:
                xin = -520 + (PXL + 520) * back_out(seg(t, T_R2, T_R2 + 0.35))
            else:
                xin = PXL - 40 * seg(t, T_END, T_END + 0.3)
            wind = seg(t, T_R_KICK - 0.25, T_R_KICK) * (1 - seg(t, T_R_KICK, T_R_KICK + 0.07))
            kickp = seg(t, T_R_KICK, T_R_KICK + 0.06) * (1 - seg(t, T_R_KICK + 0.1, T_R_KICK + 0.3))
            sx, sy = 1 + 0.07 * wind - 0.03 * kickp, 1 - 0.06 * wind + 0.06 * kickp
            jump = -abs(math.sin((t - 6.8) * math.pi / 0.7)) * 110 if 6.8 <= t < 8.2 else 0
            glow = 0.0
            if T_SIU <= t < T_R_HIT + 0.3:
                glow = (0.65 + 0.35 * math.sin(t * 30)) * seg(t, T_SIU, T_SIU + 0.2) * (1 - seg(t, T_R_HIT, T_R_HIT + 0.3))
            draw_player("ronaldo", xin, sx, sy, jump, glow)
        if t >= T_END:
            xin = W + 20 - (W + 20 - (W - players["messi"].width - 10)) * back_out(seg(t, T_END, T_END + 0.35))
            draw_player("messi", xin)

        if ball_draw:
            draw_ball(*ball_draw)

        # ---- camera shake + flash
        shake = 0
        for t0, amp, d in ((T_WALL_LAND, 16, 0.25), (T_M_HIT, 18, 0.25), (T_R_HIT, 34, 0.45)):
            if t0 <= t < t0 + d:
                shake = max(shake, amp * (1 - (t - t0) / d))
        if shake:
            ox, oy = int(rng.uniform(-shake, shake)), int(rng.uniform(-shake, shake))
            shifted = Image.new("RGBA", scene.size, (0, 0, 0, 255))
            shifted.paste(scene, (ox, oy))
            scene.paste(bg, (0, 0))
            scene.alpha_composite(shifted.crop((max(0, ox), max(0, oy), W + min(0, ox), H + min(0, oy))),
                                  (max(0, ox), max(0, oy)))
        for t0, peak, d in ((T_M_HIT, 0.55, 0.12), (T_R_HIT, 0.85, 0.18)):
            if t0 <= t < t0 + d:
                a = int(255 * peak * (1 - (t - t0) / d))
                scene.alpha_composite(Image.new("RGBA", scene.size, (255, 255, 255, a)))

        # ---- UI (top label, icons, verdicts)
        if t < T_R1:
            paste_c(scene, txt["t1"], W / 2, 190, pop_scale(t, 0.05))
            paste_c(scene, txt["t2"], W / 2, 330, pop_scale(t, 0.25))
            paste_c(scene, gem, W / 2, 480, pop_scale(t, 0.45))
        elif t < T_END:
            key = "messi" if t < T_R2 else "ronaldo"
            t0 = T_R1 if t < T_R2 else T_R2
            paste_c(scene, txt[key], W / 2, 200, pop_scale(t, t0))
            paste_c(scene, gem, W / 2, 360, pop_scale(t, t0 + 0.1))
            if key == "messi" and t >= T_M_X:
                paste_c(scene, xi, W / 2 - 170, 360, pop_scale(t, T_M_X))
            if key == "ronaldo" and t >= T_R_OK:
                paste_c(scene, oki, W / 2 + 170, 360, pop_scale(t, T_R_OK))
            if key == "ronaldo" and T_SIU <= t < T_R_HIT + 0.4:
                wob = 1 + 0.06 * math.sin(t * 40)
                paste_c(scene, txt["siu"], 300, 960, pop_scale(t, T_SIU) * wob)
        else:
            paste_c(scene, txt["next"], W / 2, 200, pop_scale(t, T_END))
            paste_c(scene, txt["cm"], W / 2, 640, pop_scale(t, T_END + 0.25))
            # small results row
            paste_c(scene, txt["messi"], W / 2 - 230, 400, 0.5 * pop_scale(t, T_END + 0.4))
            paste_c(scene, xi, W / 2 - 230, 480, 0.6 * pop_scale(t, T_END + 0.5))
            paste_c(scene, txt["ronaldo"], W / 2 + 200, 400, 0.5 * pop_scale(t, T_END + 0.4))
            paste_c(scene, oki, W / 2 + 200, 480, 0.6 * pop_scale(t, T_END + 0.5))

        ff.stdin.write(scene.convert("RGB").tobytes())
        if f % 30 == 0:
            print(f"frame {f}/{N}", flush=True)
    ff.stdin.close()
    ff.wait()
    print("wrote", out_path)


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "out/diamond_wall_test.mp4")
