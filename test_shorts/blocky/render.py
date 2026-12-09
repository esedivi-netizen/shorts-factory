"""15-second blocky football test short: "Messi vs Diamond Wall" then "Ronaldo vs Diamond Wall".

Format follows the "Can X survive Y?" 3D test shorts: static camera, glossy studio floor, two contenders
side by side, "icon VS icon" header that turns into a green tick / red cross, one physics payoff per round.

Players are jointed block figures (head, torso, 2 arms, 2 legs) skinned from the reference images
(see prep_textures.py), with swappable faces: neutral / shock / happy.

    python test_shorts/blocky/render.py out/blocky_wall.mp4 --fail messi --win ronaldo
    PREVIEW=1.7,2.5,7.8 python test_shorts/blocky/render.py out/check.mp4   # stills only, ~1 s each
"""
import json
import math
import os
import subprocess
import sys

import numpy as np
import soundfile as sf
from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "..", "common"))
sys.path.insert(0, os.path.join(HERE, ".."))
import sfx  # noqa: E402
from diamond_wall import back_out, make_ball, pix_icon, pix_text, seg  # noqa: E402

W, H, FPS, DUR = 1080, 1920, 30, 15.0
N = int(FPS * DUR)
rng = np.random.default_rng(3)

# ------------------------------------------------------------------ timeline (absolute seconds)
R1, R2, END = 0.0, 5.0, 11.0
M_KICK, M_HIT, M_BONK, M_LAND, M_VERD = 1.74, 2.04, 2.42, 2.75, 2.90
R_KICK, R_HIT, R_VERD, R_JUMP, R_LAND = R2 + 2.50, R2 + 2.72, R2 + 3.10, R2 + 3.60, R2 + 4.20

# ------------------------------------------------------------------ camera
CAM = np.array([0.0, 16.0, 80.0])
TGT = np.array([1.0, 13.5, 0.0])
FOC = 2000.0
_f = TGT - CAM
FWD = _f / np.linalg.norm(_f)
RIGHT = np.cross(FWD, [0, 1, 0])
RIGHT /= np.linalg.norm(RIGHT)
UP = np.cross(RIGHT, FWD)
LIGHT = np.array([0.45, 0.8, 0.55])
LIGHT /= np.linalg.norm(LIGHT)


def proj(p):
    d = np.asarray(p, float) - CAM
    zc = d @ FWD
    return np.stack([W / 2 + FOC * (d @ RIGHT) / zc, H / 2 - FOC * (d @ UP) / zc], -1), zc


def rotX(a):
    c, s = math.cos(a), math.sin(a)
    return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])


def rotY(a):
    c, s = math.cos(a), math.sin(a)
    return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])


def rotZ(a):
    c, s = math.cos(a), math.sin(a)
    return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])


R_ = math.radians

# ------------------------------------------------------------------ box rendering
FACES = {
    "front": (((0, 1, 1), (1, 1, 1), (1, 0, 1), (0, 0, 1)), (0, 0, 1)),
    "back": (((1, 1, 0), (0, 1, 0), (0, 0, 0), (1, 0, 0)), (0, 0, -1)),
    "right": (((1, 1, 1), (1, 1, 0), (1, 0, 0), (1, 0, 1)), (1, 0, 0)),
    "left": (((0, 1, 0), (0, 1, 1), (0, 0, 1), (0, 0, 0)), (-1, 0, 0)),
    "top": (((0, 1, 0), (1, 1, 0), (1, 1, 1), (0, 1, 1)), (0, 1, 0)),
    "bottom": (((0, 0, 1), (1, 0, 1), (1, 0, 0), (0, 0, 0)), (0, -1, 0)),
}


def box_items(b, tex, R, t, mirror=False, out=None):
    """b = (x0,x1,y0,y1,z0,z1) in local frame; tex = {face: np.uint8 array}."""
    out = [] if out is None else out
    lo, hi = (b[0], b[2], b[4]), (b[1], b[3], b[5])
    for name, (corners, n) in FACES.items():
        c = np.array([[hi[i] if k[i] else lo[i] for i in range(3)] for k in corners])
        wp = c @ R.T + t
        nw = R @ np.array(n, float)
        if mirror:
            wp = wp * [1, -1, 1]
            nw = nw * [1, -1, 1]
        ctr = wp.mean(0)
        if nw @ (CAM - ctr) <= 0:
            continue
        pts, zc = proj(wp)
        if (zc <= 1).any():
            continue
        light = 0.58 + 0.42 * max(0.0, float(nw @ LIGHT))
        out.append((float(np.linalg.norm(ctr - CAM)), "quad", pts, tex[name], light))
    return out


_shade_cache = {}


def shaded(arr, light):
    key = (id(arr), int(light * 24))
    im = _shade_cache.get(key)
    if im is None:
        im = Image.fromarray(np.clip(arr.astype(float) * (int(light * 24) / 24), 0, 255).astype(np.uint8))
        _shade_cache[key] = im
    return im


def homography(src, dst):
    A, bb = [], []
    for (x, y), (u, v) in zip(src, dst):
        A += [[x, y, 1, 0, 0, 0, -u * x, -u * y], [0, 0, 0, x, y, 1, -v * x, -v * y]]
        bb += [u, v]
    return np.linalg.solve(np.array(A, float), np.array(bb, float))


def draw_quad(canvas, pts, arr, light, outline=(28, 22, 34)):
    x0, y0 = np.floor(pts.min(0)).astype(int)
    x1, y1 = np.ceil(pts.max(0)).astype(int)
    if x1 < 0 or y1 < 0 or x0 >= W or y0 >= H or x1 - x0 < 2 or y1 - y0 < 2 or x1 - x0 > 3 * W:
        return
    x, y = pts[:, 0], pts[:, 1]
    area = 0.5 * abs(np.dot(x, np.roll(y, -1)) - np.dot(y, np.roll(x, -1)))
    if area < 6:
        return
    img = shaded(arr, light)
    tw, th = img.size
    local = pts - [x0, y0]
    try:
        co = homography(local, [(0, 0), (tw, 0), (tw, th), (0, th)])
    except np.linalg.LinAlgError:
        return
    patch = img.transform((x1 - x0, y1 - y0), Image.PERSPECTIVE, tuple(co), Image.NEAREST).convert("RGBA")
    mask = Image.new("L", patch.size, 0)
    ImageDraw.Draw(mask).polygon([tuple(p) for p in local], fill=255)
    canvas.paste(patch, (int(x0), int(y0)), mask)
    if outline:
        ImageDraw.Draw(canvas).line([tuple(p) for p in pts] + [tuple(pts[0])], fill=outline, width=3)


# ------------------------------------------------------------------ textures
def solid(w, h, col, noise=6):
    a = np.tile(np.array(col, int), (h, w, 1)) + rng.integers(-noise, noise + 1, (h, w, 1))
    return np.clip(a, 0, 255).astype(np.uint8)


def load_player(name):
    d = os.path.join(HERE, "players", name)
    c = json.load(open(os.path.join(d, "colors.json")))
    hair, skin, beard = c["hair"], c["skin"], c["beard"]
    fade = c.get("fade", hair)
    style = c.get("style", {})
    long_hair = style.get("hair") == "long"     # "long" (covers back of head) or "fade" (short sides)
    has_beard = bool(style.get("beard"))

    def head_side(front_left):
        a = solid(16, 18, skin, 4)
        if long_hair:
            a[:6] = solid(16, 6, hair)
            back = slice(9, 16) if front_left else slice(0, 7)
            a[6:12, back] = solid(7, 6, hair)
        else:
            a[:3] = solid(16, 3, hair)
            a[3:8] = solid(16, 5, fade)
        if has_beard:
            front = slice(0, 9) if front_left else slice(7, 16)
            a[11:, front] = solid(9, 7, beard)
        ec = slice(7, 10) if front_left else slice(6, 9)
        a[7:12, ec] = np.clip(np.array(skin) * 0.86, 0, 255).astype(np.uint8)
        return a

    head_back = solid(16, 18, skin, 4)
    if long_hair:
        head_back[:14] = solid(16, 14, hair)
    else:
        head_back[:6] = solid(16, 6, hair)
        head_back[6:12] = solid(16, 6, fade)
    heads = {}
    for expr in ("neutral", "shock", "happy"):
        heads[expr] = dict(front=np.asarray(Image.open(os.path.join(d, f"face_{expr}.png")).convert("RGB")),
                           back=head_back, right=head_side(True), left=head_side(False),
                           top=solid(16, 16, hair), bottom=solid(16, 16, beard if has_beard else skin, 4))
    torso_front = np.asarray(Image.open(os.path.join(d, "torso.png")).convert("RGB"))
    shirt = c["shirt"]
    torso = dict(front=torso_front, back=torso_front, left=solid(8, 20, shirt), right=solid(8, 20, shirt),
                 top=solid(16, 8, shirt), bottom=solid(16, 8, c["shorts"]))

    def limb(w, h, layout, sleeve):
        a = solid(w, h, c["arm"], 4)
        if sleeve:
            s = int(h * layout["sleeve"])
            a[:s] = solid(w, s, c["sleeve"])
            bnd = max(1, int(h * layout["band"]))
            a[s - bnd:s] = solid(w, bnd, c["band"], 3)
            a[-2:] = np.clip(np.array(c["arm"]) * 0.9, 0, 255).astype(np.uint8)
        else:
            s0, s1, s2 = (int(h * layout[k]) for k in ("shorts", "skin", "boot"))
            a[:s0] = solid(w, s0, c["shorts"])
            a[s1:s2] = solid(w, s2 - s1, c["sock"])
            a[s1 + 2:s1 + 4] = solid(w, 2, c["sockband"], 3)
            a[s2:] = solid(w, h - s2, c["boot"], 4)
        return a

    arm = limb(6, 21, c["armlayout"], True)
    arm_d = dict(front=arm, back=arm, left=arm, right=arm, top=solid(6, 6, c["sleeve"]),
                 bottom=solid(6, 6, c["arm"]))
    leg = limb(8, 22, c["leg"], False)
    leg_side = leg.copy()
    if style.get("shorts_stripe"):
        s0 = int(22 * c["leg"]["shorts"])
        leg_side[:s0, 3:5] = c["stripe"]
    leg_d = dict(front=leg, back=leg, left=leg_side, right=leg_side, top=solid(8, 8, c["shorts"]),
                 bottom=solid(8, 8, c["boot"], 3))
    icon = Image.open(os.path.join(d, "icon.png")).convert("RGBA")
    return dict(heads=heads, torso=torso, arm=arm_d, leg=leg_d, icon=icon,
                celebration=c.get("celebration", "GOAL!"))


def diamond_tile():
    t = np.tile(np.array([95, 222, 232]), (8, 8, 1)).astype(int) + rng.integers(-16, 16, (8, 8, 1))
    for _ in range(5):
        y, x = rng.integers(1, 7, 2)
        t[y, x] = [215, 255, 255]
    for _ in range(4):
        y, x = rng.integers(1, 7, 2)
        t[y, x] = [45, 160, 180]
    t[0, :] = t[:, 0] = [170, 245, 250]
    t[7, :] = t[:, 7] = [35, 130, 150]
    return np.clip(t, 0, 255).astype(np.uint8)


# wall: x 4..20 (4 tiles), y 0..28 (7 tiles), z -10..-2 (2 tiles); 4 units per tile
WX0, WX1, WY1, WZ0, WZ1, TU = 4.0, 20.0, 28.0, -10.0, -2.0, 4.0
IMPACT = np.array([9.0, 14.0, WZ1])


def wall_textures():
    tiles = [[diamond_tile() for _ in range(4)] for _ in range(7)]
    front = np.vstack([np.hstack(r) for r in tiles])                     # 56x32
    side = np.vstack([np.hstack([tiles[r][0], tiles[r][1]]) for r in range(7)])
    top = np.vstack([np.hstack(tiles[0]), np.hstack(tiles[1])])
    big = np.asarray(Image.fromarray(front).resize((128, 224), Image.NEAREST))
    return dict(front=big, back=front, left=side, right=side, top=top, bottom=top)


def crack_front(base, amount):
    im = Image.fromarray(base.copy())
    d = ImageDraw.Draw(im)
    u0 = (IMPACT[0] - WX0) / (WX1 - WX0) * 128
    v0 = (WY1 - IMPACT[1]) / WY1 * 224
    r2 = np.random.default_rng(5)
    for i in range(9):
        ang = i * 2 * math.pi / 9 + r2.uniform(-0.3, 0.3)
        pts = [(u0, v0)]
        x, y = u0, v0
        for _ in range(int(2 + 6 * amount)):
            ang += r2.uniform(-0.5, 0.5)
            L = r2.uniform(6, 14)
            x, y = x + L * math.cos(ang), y + L * math.sin(ang)
            pts.append((x, y))
        d.line(pts, fill=(20, 30, 40), width=3)
        d.line(pts, fill=(235, 255, 255), width=1)
    return np.asarray(im)


# ------------------------------------------------------------------ characters
DIMS = dict(head=(-4, 4, 0, 9, -4, 4), torso=(-4, 4, 0, 10, -2, 2), arm=(-1.5, 1.5, -9, 1.5, -1.5, 1.5),
            leg=(-1.9, 1.9, -11, 0, -1.9, 1.9))
HIP = 11.0


def pose_default(**kw):
    p = dict(pos=np.zeros(3), yaw=0.0, pitch=0.0, lean=0.0, legL=0.0, legR=0.0, armL=0.0, armR=0.0,
             sarmL=R_(6), sarmR=R_(6), slegL=0.0, slegR=0.0, face="neutral", head=0.0)
    p.update(kw)
    return p


def character_items(P, pose, mirror, out):
    Rr = rotY(pose["yaw"]) @ rotX(pose["pitch"])
    lift = 2.0 * abs(math.sin(pose["pitch"]))
    tr = np.asarray(pose["pos"], float) + [0, lift, 0]
    for side, sx in (("L", -1), ("R", 1)):
        Rl = Rr @ rotZ(sx * pose["sleg" + side]) @ rotX(-pose["leg" + side])
        box_items(DIMS["leg"], P["leg"], Rl, Rr @ [sx * 1.95, HIP, 0] + tr, mirror, out)
    Rt = Rr @ rotX(pose["lean"])
    tt = Rr @ [0, HIP, 0] + tr
    box_items(DIMS["torso"], P["torso"], Rt, tt, mirror, out)
    box_items(DIMS["head"], P["heads"][pose["face"]], Rt @ rotY(pose["head"]), Rt @ [0, 10, 0] + tt, mirror, out)
    for side, sx in (("L", -1), ("R", 1)):
        Ra = Rt @ rotZ(sx * pose["sarm" + side]) @ rotX(-pose["arm" + side])
        box_items(DIMS["arm"], P["arm"], Ra, Rt @ [sx * 5.5, 8.5, 0] + tt, mirror, out)


def head_center(pose):
    Rr = rotY(pose["yaw"]) @ rotX(pose["pitch"])
    Rt = Rr @ rotX(pose["lean"])
    return np.asarray(pose["pos"], float) + Rr @ [0, HIP, 0] + Rt @ [0, 14.5, 0]


def walk(p, phase, amp=1.0):
    s = math.sin(phase)
    p["legL"], p["legR"] = R_(38) * s * amp, -R_(38) * s * amp
    p["armL"], p["armR"] = -R_(32) * s * amp, R_(32) * s * amp
    p["pos"] = p["pos"] + [0, 0.5 * abs(s) * amp, 0]


def fdir(yaw):
    return np.array([math.sin(yaw), 0, math.cos(yaw)])


def lvec(yaw):
    return np.array([-math.cos(yaw), 0, math.sin(yaw)])


YAW_K = R_(60)
K = np.array([-8.5, 0, 1.0])
BALL_R = 1.6
BALL0 = K + fdir(YAW_K) * 4.5 + lvec(YAW_K) * 2.0 + [0, BALL_R, 0]


def kick_pose(p, tk, t):
    """Wind-up 0.25 s before tk, strike at tk, follow-through after."""
    w = seg(t, tk - 0.28, tk - 0.03)
    s = seg(t, tk - 0.03, tk + 0.05)
    f = seg(t, tk + 0.1, tk + 0.45)
    leg = -R_(75) * w + (R_(165)) * s
    leg = leg * (1 - f)
    p["legL"] = leg
    p["armR"] = R_(55) * w * (1 - s) - R_(30) * s * (1 - f)
    p["armL"] = -R_(40) * w * (1 - s) + R_(45) * s * (1 - f)
    p["sarmL"] = p["sarmR"] = R_(6) + R_(22) * max(w, s * (1 - f))
    p["lean"] = -R_(12) * w * (1 - s) + R_(14) * s * (1 - f)
    p["pos"] = p["pos"] + fdir(p["yaw"]) * 1.5 * s + [0, 0.8 * math.sin(math.pi * f), 0]


def fail_pose(t):
    S = K - fdir(YAW_K) * 5
    p = pose_default(pos=S.copy(), yaw=R_(25))
    if t < 0.6:
        p["armL"] = p["armR"] = R_(3) * math.sin(t * 6)
        return p
    p["yaw"] = R_(25) + (YAW_K - R_(25)) * seg(t, 0.6, 0.8)
    if t < M_KICK - 0.28:
        u = seg(t, 0.8, M_KICK - 0.3)
        p["pos"] = S + (K - S) * u
        if 0.8 <= t:
            walk(p, (t - 0.8) * 2 * math.pi * 2.6, 1 - seg(t, M_KICK - 0.38, M_KICK - 0.28))
        return p
    p["pos"] = K.copy()
    kick_pose(p, M_KICK, t)
    if t >= M_BONK:
        p["face"] = "shock"
        u = seg(t, M_BONK, M_LAND)
        fall = -R_(90) * u ** 2
        if t > M_LAND:
            fall = -R_(90) + R_(6) * math.sin(seg(t, M_LAND, M_LAND + 0.2) * math.pi)
        sit = seg(t, 3.7, 4.1)
        p["pitch"] = fall * (1 - sit) + (-R_(18)) * sit
        p["yaw"] = YAW_K + (R_(20) - YAW_K) * seg(t, M_BONK, M_LAND)
        flail = seg(t, M_BONK, M_LAND) * (1 - seg(t, M_LAND + 0.2, M_LAND + 0.6))
        p["legL"] = R_(55) * flail
        p["legR"] = R_(35) * flail
        p["armL"] = p["armR"] = R_(150) * flail + R_(165) * sit
        p["sarmL"] = p["sarmR"] = R_(25)
        p["lean"] = R_(10) * sit
        if sit > 0:  # sit up on the floor, legs out in front
            p["legL"] = p["legR"] = R_(85) * sit
            p["pos"] = p["pos"] - [0, (HIP - 2.2) * sit, 0]
    return p


def win_pose(t):
    tt = t - R2
    S = K - fdir(YAW_K) * 6
    p = pose_default(pos=K.copy(), yaw=R_(20))
    if tt < 0.4:
        p["armL"] = p["armR"] = R_(3) * math.sin(tt * 6)
        return p
    if tt < 1.1:  # big steps backwards (free-kick routine)
        p["yaw"] = R_(20) + (YAW_K - R_(20)) * seg(tt, 0.4, 0.55)
        p["pos"] = K + (S - K) * seg(tt, 0.45, 1.1)
        walk(p, (tt - 0.45) * 2 * math.pi * 1.7, 0.8 * (1 - seg(tt, 1.0, 1.1)))
        return p
    if tt < 1.75:  # power stance
        u = seg(tt, 1.1, 1.3) * (1 - seg(tt, 1.6, 1.75))
        p.update(pos=S.copy(), yaw=YAW_K, slegL=R_(14) * u, slegR=R_(14) * u, lean=-R_(8) * u,
                 sarmL=R_(6) + R_(16) * u, sarmR=R_(6) + R_(16) * u)
        return p
    p["yaw"] = YAW_K
    if t < R_KICK - 0.28:
        p["pos"] = S + (K - S) * seg(tt, 1.75, R_KICK - R2 - 0.3)
        walk(p, (tt - 1.75) * 2 * math.pi * 2.8, 1 - seg(t, R_KICK - 0.38, R_KICK - 0.28))
        return p
    p["pos"] = K.copy()
    if t < R_VERD + 0.1:
        kick_pose(p, R_KICK, t)
        return p
    # celebration: turn, run at camera, jump-spin, land arms out ("SIUUU")
    p["face"] = "happy"
    run_to = K + [3, 0, 6]
    if t < R_JUMP:
        u = seg(t, R_VERD + 0.1, R_JUMP)
        p["yaw"] = YAW_K * (1 - seg(t, R_VERD + 0.1, R_VERD + 0.3))
        p["pos"] = K + (run_to - K) * u
        walk(p, (t - R_VERD) * 2 * math.pi * 2.8, 1 - seg(t, R_JUMP - 0.08, R_JUMP))
        return p
    u = seg(t, R_JUMP, R_LAND)
    p["pos"] = run_to + [0, 9 * math.sin(math.pi * u), 0]
    p["yaw"] = R_(360) * (1 - (1 - u) ** 2)
    land = seg(t, R_LAND - 0.25, R_LAND)
    p["sarmL"] = p["sarmR"] = R_(6) + R_(60) * land
    p["armL"] = p["armR"] = R_(15) * land
    p["slegL"] = p["slegR"] = R_(16) * seg(t, R_LAND - 0.1, R_LAND)
    p["legL"], p["legR"] = R_(25) * math.sin(math.pi * u), -R_(15) * math.sin(math.pi * u)
    if t >= R_LAND:
        squash = math.sin(seg(t, R_LAND, R_LAND + 0.25) * math.pi)
        p["pos"] = run_to + [0, -0.8 * squash, 0]
        p["lean"] = -R_(6) * seg(t, R_LAND, R_LAND + 0.3)
    return p


def end_pose(role, t):
    tt = t - END
    if role == "fail":
        p = pose_default(pos=np.array([-8.0, 0, 3]), yaw=R_(12), face="shock" if tt < 2.2 else "neutral")
        if 1.0 < tt < 2.2:  # arms up: "rematch!"
            u = seg(tt, 1.0, 1.2) * (1 - seg(tt, 2.0, 2.2))
            p["armL"] = p["armR"] = R_(160) * u
            p["sarmL"] = p["sarmR"] = R_(6) + R_(20) * u
            p["pos"] = p["pos"] + [0, 2.5 * abs(math.sin((tt - 1.0) * 7)) * u, 0]
    else:
        p = pose_default(pos=np.array([8.0, 0, 3]), yaw=-R_(12), face="happy",
                         sarmL=R_(66), sarmR=R_(66), armL=R_(15), armR=R_(15), slegL=R_(16), slegR=R_(16))
    p["pos"] = p["pos"] + [0, 0.25 * math.sin(t * 5 + (0 if role == "fail" else 1.5)), 0]
    return p


# ------------------------------------------------------------------ ball path
def bezier(a, c, b, u):
    return (1 - u) ** 2 * a + 2 * (1 - u) * u * c + u ** 2 * b


def ball_state(t, pm):
    """Returns (pos, spin_deg, trail_kind) or None."""
    if R1 <= t < M_KICK:
        return BALL0, 0, None
    if M_KICK <= t < M_HIT:
        u = seg(t, M_KICK, M_HIT)
        return bezier(BALL0, (BALL0 + IMPACT) / 2 + [0, 6, 0], IMPACT + [0, 0, BALL_R], u), -t * 1500, "white"
    if M_HIT <= t < M_BONK:
        u = seg(t, M_HIT, M_BONK)
        hc = head_center(fail_pose(M_BONK)) + [1.5, 0, 2]
        a = IMPACT + [0, 0, BALL_R]
        return bezier(a, (a + hc) / 2 + [0, 5, 4], hc, u), t * 1100, "white"
    if M_BONK <= t < 3.6:
        hc = head_center(fail_pose(M_BONK)) + [1.5, 0, 2]
        dt = t - M_BONK
        x = hc[0] + 9 * dt
        z = hc[2] + 5 * dt
        y = hc[1] + 22 * dt - 30 * dt * dt
        if y < BALL_R:  # bounce
            t1 = (22 + math.sqrt(22 ** 2 + 4 * 30 * (hc[1] - BALL_R))) / 60
            d2 = dt - t1
            y = BALL_R + max(0, 9 * d2 - 30 * d2 * d2)
        return np.array([x, y, z]), t * 700, None
    if 3.6 <= t < R2:
        return None
    if R2 <= t < R_KICK:
        return BALL0, 0, None
    if R_KICK <= t < R_HIT:
        u = seg(t, R_KICK, R_HIT)
        return bezier(BALL0, (BALL0 + IMPACT) / 2 + [0, 4, 0], IMPACT, u), -t * 2400, "fire"
    if R_HIT <= t < R_HIT + 0.35:
        u = seg(t, R_HIT, R_HIT + 0.35)
        return IMPACT + np.array([14, 4, -40]) * u, -t * 2400, "fire"
    return None


# ------------------------------------------------------------------ shards (precomputed physics)
def simulate_shards():
    cubes = []
    for r in range(7):
        for cc in range(4):
            for dz in range(2):
                ctr = np.array([WX0 + TU * (cc + 0.5), WY1 - TU * (r + 0.5), WZ1 - TU * (dz + 0.5)])
                d = ctr - IMPACT
                dist = np.linalg.norm(d) + 1
                spd = rng.uniform(25, 55) * (1.3 - min(dist, 20) / 25)
                v = d / dist * spd + [rng.uniform(-6, 6), rng.uniform(8, 22), rng.uniform(6, 26)]
                t = diamond_tile()
                cubes.append(dict(p=ctr, v=v, a=np.zeros(3), w=rng.uniform(-9, 9, 3),
                                  tex={k: t for k in FACES}, rest=False, n=0))
    frames = []
    dt = 1 / FPS
    for _ in range(int((END - R_HIT) * FPS) + 2):
        frames.append([(c["p"].copy(), c["a"].copy()) for c in cubes])
        for c in cubes:
            if c["rest"]:
                continue
            c["v"][1] -= 90 * dt
            c["p"] = c["p"] + c["v"] * dt
            c["a"] = c["a"] + c["w"] * dt
            if c["p"][1] < TU / 2 and c["v"][1] < 0:
                c["p"][1] = TU / 2
                c["v"] *= [0.55, -0.3, 0.55]
                c["w"] *= 0.5
                c["n"] += 1
                if c["n"] >= 3:
                    c["rest"] = True
                    c["a"][0] = round(c["a"][0] / (math.pi / 2)) * math.pi / 2
                    c["a"][2] = round(c["a"][2] / (math.pi / 2)) * math.pi / 2
    return cubes, frames


# ------------------------------------------------------------------ backdrop / UI
THEMES = {"pink": ((236, 140, 162), (252, 196, 206)), "purple": ((88, 64, 150), (178, 146, 226)),
          "mint": ((136, 198, 168), (206, 238, 214))}


def make_backdrop(theme):
    top, floor = (np.array(c, float) for c in THEMES[theme])
    hy = proj([0, 0, -3000])[0][1]
    y = np.arange(H)[:, None].astype(float)
    u = np.clip((y - (hy - 500)) / 900, 0, 1)
    col = top + (floor - top) * (u ** 1.3)[..., None]
    col = col * (1 - 0.1 * np.clip((y - hy) / (H - hy), 0, 1))[..., None]
    a = np.repeat(col[:, None, :], W, axis=1).reshape(H, W, 3)
    xx = np.linspace(-1, 1, W)[None, :]
    a *= (1 - 0.12 * xx ** 2)[..., None]
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).convert("RGBA")


def comp(dst, im, x, y):
    x, y = int(x), int(y)
    if x >= W or y >= H or x + im.width <= 0 or y + im.height <= 0:
        return
    cx0, cy0 = max(0, -x), max(0, -y)
    cx1, cy1 = min(im.width, W - x), min(im.height, H - y)
    dst.alpha_composite(im.crop((cx0, cy0, cx1, cy1)), (x + cx0, y + cy0))


def comp_c(dst, im, cx, cy, s=1.0):
    if s <= 0.02:
        return
    if s != 1:
        im = im.resize((max(1, int(im.width * s)), max(1, int(im.height * s))), Image.LANCZOS)
    comp(dst, im, cx - im.width / 2, cy - im.height / 2)


def pop(t, t0, d=0.25):
    u = seg(t, t0, t0 + d)
    return back_out(u) if u > 0 else 0.0


def make_bar():
    bar = Image.new("RGBA", (820, 120), (0, 0, 0, 0))
    d = ImageDraw.Draw(bar)
    d.rounded_rectangle([6, 22, 814, 98], 18, fill=(255, 206, 30, 255), outline=(30, 20, 10, 255), width=6)
    d.rectangle([20, 32, 800, 48], fill=(255, 236, 120, 255))
    bolt = [(395, 0), (450, 0), (425, 52), (462, 52), (380, 120), (405, 66), (370, 66)]
    d.polygon(bolt, fill=(255, 250, 200, 255), outline=(30, 20, 10, 255))
    glow = bar.filter(ImageFilter.GaussianBlur(10))
    out = Image.new("RGBA", bar.size, (0, 0, 0, 0))
    out.alpha_composite(Image.merge("RGBA", (*Image.new("RGB", bar.size, (255, 240, 120)).split(),
                                             glow.getchannel("A").point(lambda v: v // 2))))
    out.alpha_composite(bar)
    return out


def framed_icon(img, h=150):
    im = img.resize((int(img.width * h / img.height), h), Image.LANCZOS)
    box = Image.new("RGBA", (im.width + 12, im.height + 12), (30, 20, 10, 255))
    box.paste(im, (6, 6))
    return box


# ------------------------------------------------------------------ audio
def build_audio(path):
    SR = sfx.SR

    def tt(d):
        return np.arange(int(d * SR)) / SR

    def tinks(d, n):
        out = np.zeros(int(d * SR))
        for _ in range(n):
            f = rng.uniform(2200, 7500)
            L = int(rng.uniform(0.05, 0.25) * SR)
            a = int(rng.uniform(0, d * 0.7) * SR)
            x = np.arange(L) / SR
            s = np.sin(2 * np.pi * f * x) * np.exp(-x * rng.uniform(25, 60))
            b = min(len(out), a + L)
            out[a:b] += s[: b - a] * rng.uniform(0.3, 1)
        return out / (np.abs(out).max() + 1e-9)

    def crack():
        n = rng.standard_normal(int(0.3 * SR)) * np.exp(-tt(0.3) * 25)
        return sfx._norm(sfx._bp(n, 1500, 9000) + 0.6 * tinks(0.3, 12), 0.8)

    def shatter():
        n = rng.standard_normal(int(1.2 * SR)) * np.exp(-tt(1.2) * 4)
        return sfx._norm(0.7 * sfx._bp(n, 700, 12000) + tinks(1.2, 90) + 0.9 * sfx.impact(1.2), 0.95)

    def buzzer():
        x = tt(0.5)
        s = np.sign(np.sin(2 * np.pi * 140 * x)) + 0.5 * np.sign(np.sin(2 * np.pi * 147 * x))
        return sfx._norm(sfx._lp(s, 2500) * np.minimum(1, (0.5 - x) * 20), 0.45)

    def ding():
        x = tt(0.9)
        return sfx._norm(sum(np.sin(2 * np.pi * f * x) * np.exp(-x * k) for f, k in [(1318, 4), (1976, 6), (2637, 9)]), 0.5)

    def kick():
        k = sfx.impact(0.35)
        p = sfx.pop(0.12)
        k[: len(p)] += p
        return sfx._norm(k, 0.9)

    def bonk():
        x = tt(0.6)
        f = 260 + 700 * x / 0.6 + 40 * np.sin(2 * np.pi * 18 * x)
        s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-x * 4)
        p = sfx.pop(0.12)
        s[: len(p)] += 1.5 * p
        return sfx._norm(s, 0.7)

    def step():
        return sfx._norm(sfx._lp(rng.standard_normal(int(0.07 * SR)), 900) * np.exp(-tt(0.07) * 60), 0.5)

    ev = [(0.02, sfx.whoosh(0.3), 0.5), (0.12, sfx.whoosh(0.4), 0.5), (0.5, sfx.impact(0.9), 0.9)]
    ev += [(0.84 + i * 0.17, step(), 0.6) for i in range(4)]
    ev += [(M_KICK, kick(), 0.9), (M_KICK, sfx.whoosh(0.3), 0.5), (M_HIT, sfx.impact(0.5), 0.7),
           (M_HIT, crack(), 0.8), (M_BONK, bonk(), 0.9), (M_LAND, sfx.impact(0.6), 0.7),
           (M_VERD, buzzer(), 0.6), (3.7, sfx.whoosh(0.3), 0.3)]
    ev += [(R2, sfx.whoosh(0.3), 0.6), (R2 + 0.03, sfx.pop(0.12), 0.6)]
    ev += [(R2 + 0.5 + i * 0.3, step(), 0.6) for i in range(3)]
    ev += [(R2 + 1.1, sfx.riser(1.3), 0.5)]
    ev += [(R2 + 1.8 + i * 0.16, step(), 0.6) for i in range(4)]
    ev += [(R_KICK, kick(), 1.0), (R_KICK, sfx.whoosh(0.25), 0.7), (R_HIT, shatter(), 1.0), (R_VERD, ding(), 0.8),
           (R_JUMP, sfx.whoosh(0.5), 0.6), (R_LAND, sfx.impact(0.5), 0.6), (R_LAND - 0.1, sfx.crowd(2.6), 0.55)]
    ev += [(END, sfx.whoosh(0.35), 0.5), (END + 1.0, sfx.pop(0.12), 0.5), (END + 0.4, sfx.crowd(3.4), 0.25)]
    out = sfx.mix(DUR, ev)
    bed = sfx.music_bed(DUR, bpm=128)
    out[: len(bed)] += bed * 0.3
    out = out[: int(DUR * SR)]
    sf.write(path, (out / (np.abs(out).max() + 1e-9) * 0.95).astype(np.float32), SR)


# ------------------------------------------------------------------ main render
def main(out_path, fail="messi", win="ronaldo"):
    os.makedirs(os.path.dirname(os.path.abspath(out_path)) or ".", exist_ok=True)
    M, Rn = load_player(fail), load_player(win)
    wall_tex = wall_textures()
    cracked = {k: crack_front(wall_tex["front"], k / 10) for k in range(0, 11)}
    cubes, shard_frames = simulate_shards()
    ball0 = make_ball()
    bgs = {k: make_backdrop(k) for k in THEMES}
    bar = make_bar()
    vs = pix_text("VS", max_w=140, color=(255, 120, 20))
    gem = pix_icon("gem", 10)
    xi, oki = pix_icon("x", 11), pix_icon("ok", 11)
    icons = {"fail": framed_icon(M["icon"]), "win": framed_icon(Rn["icon"])}
    small = {"fail": framed_icon(M["icon"], 110), "win": framed_icon(Rn["icon"], 110)}
    txt = dict(siu=pix_text(Rn["celebration"], max_w=560, color=(255, 225, 40)), nxt=pix_text("WHO'S NEXT?"),
               cm=pix_text("COMMENT A PLAYER", max_w=900, color=(255, 236, 90)),
               rm=pix_text("REMATCH!", max_w=420, color=(255, 255, 255)))
    shadow = Image.new("RGBA", (200, 60), (0, 0, 0, 0))
    ImageDraw.Draw(shadow).ellipse([0, 0, 200, 60], fill=(40, 10, 40, 120))
    shadow = shadow.filter(ImageFilter.GaussianBlur(8))
    dust = [dict(v=np.array([rng.uniform(-900, 900), rng.uniform(-1200, 200)]), s=int(rng.integers(8, 22)),
                 c=tuple(int(v) for v in rng.choice([[255, 255, 255], [150, 240, 250], [80, 210, 225]])))
            for _ in range(80)]

    preview = os.environ.get("PREVIEW")
    frames = [int(float(x) * FPS) for x in preview.split(",")] if preview else range(N)
    wav = os.path.splitext(out_path)[0] + "_mix.wav"
    if not preview:
        build_audio(wav)
    ff = None if preview else subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}",
                           "-r", str(FPS), "-i", "-", "-i", wav, "-c:v", "libx264", "-preset", "medium", "-crf", "18",
                           "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-shortest",
                           "-movflags", "+faststart", out_path], stdin=subprocess.PIPE)

    def ground_shadow(scene, pos, size=6.0):
        c, zc = proj([pos[0], 0.02, pos[2]])
        w = 2 * FOC * size / zc
        comp_c(scene, shadow.resize((max(2, int(w)), max(2, int(w * 0.28)))), c[0], c[1])

    for f in frames:
        t = f / FPS
        theme = "pink" if t < R2 else "purple" if t < END else "mint"
        bg = bgs[theme]

        # ---- collect 3D items: (depth, kind, ...)
        def collect(mirror):
            items = []
            if t < END:
                if t < R_HIT:
                    drop = 0.0
                    if t < 0.5:
                        drop = 70 * (1 - seg(t, 0.1, 0.5) ** 2)
                    if R2 <= t < R2 + 0.35:
                        drop = 70 * (1 - seg(t, R2, R2 + 0.35) ** 2)
                    tex = wall_tex
                    if M_HIT <= t < R2:
                        tex = dict(wall_tex, front=cracked[int(10 * seg(t, M_HIT, M_HIT + 0.15))])
                    box_items((WX0, WX1, 0, WY1, WZ0, WZ1), tex, np.eye(3), np.array([0, drop, 0]), mirror, items)
                else:
                    fi = min(len(shard_frames) - 1, int((t - R_HIT) * FPS))
                    for cube, (p, a) in zip(cubes, shard_frames[fi]):
                        Rc = rotY(a[1]) @ rotX(a[0]) @ rotZ(a[2])
                        h = TU / 2
                        box_items((-h, h, -h, h, -h, h), cube["tex"], Rc, p, mirror, items)
                if t < R2:
                    character_items(M, fail_pose(t), mirror, items)
                else:
                    character_items(Rn, win_pose(t), mirror, items)
                bs = ball_state(t, None)
                if bs is not None:
                    p, spin, trail = bs
                    pm = p * [1, -1, 1] if mirror else p
                    c, zc = proj(pm)
                    items.append((float(np.linalg.norm(pm - CAM)), "ball", c, 2 * FOC * BALL_R / zc, spin, trail, p))
            else:
                character_items(M, end_pose("fail", t), mirror, items)
                character_items(Rn, end_pose("win", t), mirror, items)
            items.sort(key=lambda it: -it[0])
            return items

        def render(canvas, items, with_trails):
            for it in items:
                if it[1] == "quad":
                    draw_quad(canvas, it[2], it[3], it[4])
                else:
                    _, _, c, size, spin, trail, p = it
                    if with_trails and trail:
                        col = (255, 255, 255) if trail == "white" else (255, 140, 20)
                        for k in range(1, 6):
                            tp = ball_state(t - k * 0.018, None)
                            if tp is None:
                                continue
                            tc, tz = proj(tp[0])
                            r = FOC * BALL_R / tz * (1 - k * 0.12)
                            dot = Image.new("RGBA", (int(2 * r) + 2, int(2 * r) + 2), (0, 0, 0, 0))
                            ImageDraw.Draw(dot).ellipse([0, 0, 2 * r, 2 * r], fill=col + (int(170 - 28 * k),))
                            comp(canvas, dot, tc[0] - r, tc[1] - r)
                    b = ball0.rotate(spin, resample=Image.BICUBIC).resize((max(2, int(size)), max(2, int(size))),
                                                                        Image.LANCZOS)
                    comp(canvas, b, c[0] - size / 2, c[1] - size / 2)

        # reflection pass (glossy floor)
        refl = bg.copy()
        render(refl, collect(True), False)
        scene = Image.blend(bg, refl.filter(ImageFilter.GaussianBlur(2)), 0.3)

        # contact shadows
        if t < END:
            if t < R_HIT:
                ground_shadow(scene, [(WX0 + WX1) / 2, 0, (WZ0 + WZ1) / 2], 12)
            ground_shadow(scene, (fail_pose(t) if t < R2 else win_pose(t))["pos"], 6)
        else:
            ground_shadow(scene, [-8, 0, 3], 6)
            ground_shadow(scene, [8, 0, 3], 6)
        render(scene, collect(False), True)

        # dust bursts
        for t0, n_, sc in ((0.5, 30, 0.6), (R_HIT, 80, 1.0)):
            dt = t - t0
            if 0 <= dt < 0.7:
                c0 = proj(IMPACT if t0 == R_HIT else [12, 0.5, -2])[0]
                d = ImageDraw.Draw(scene)
                for p in dust[:n_]:
                    x, y = c0 + p["v"] * sc * dt + [0, 1300 * dt * dt * sc]
                    s = p["s"] * (1 - dt / 0.7)
                    d.rectangle([x - s / 2, y - s / 2, x + s / 2, y + s / 2], fill=p["c"] + (255,))

        # camera shake + flash
        shake = 0
        for t0, amp, d in ((0.5, 14, 0.25), (M_HIT, 10, 0.2), (M_LAND, 12, 0.2), (R2 + 0.35, 10, 0.2),
                           (R_HIT, 34, 0.45), (R_LAND, 12, 0.2)):
            if t0 <= t < t0 + d:
                shake = max(shake, amp * (1 - (t - t0) / d))
        if shake:
            ox, oy = int(rng.uniform(-shake, shake)), int(rng.uniform(-shake, shake))
            moved = bg.copy()
            moved.paste(scene, (ox, oy))
            scene = moved
        for t0, peak, d in ((M_HIT, 0.4, 0.1), (R_HIT, 0.85, 0.2)):
            if t0 <= t < t0 + d:
                scene.alpha_composite(Image.new("RGBA", scene.size, (255, 255, 255, int(255 * peak * (1 - (t - t0) / d)))))

        # ---- UI header
        if t < END:
            who = "fail" if t < R2 else "win"
            t0 = R1 if t < R2 else R2
            verd = M_VERD if t < R2 else R_VERD
            won = who == "win"
            comp_c(scene, bar, W / 2, 190, pop(t, t0, 0.3))
            if t < verd:
                comp_c(scene, icons[who], 250, 190, pop(t, t0 + 0.08))
                comp_c(scene, gem, 830, 190, pop(t, t0 + 0.14))
            else:
                comp_c(scene, oki if won else xi, 250, 190, pop(t, verd))
                comp_c(scene, xi if won else oki, 830, 190, pop(t, verd + 0.06))
            comp_c(scene, vs, W / 2, 190, pop(t, t0 + 0.2))
            if who == "win" and (R2 + 1.1 <= t < R2 + 1.8 or t >= R_LAND - 0.1):
                t1 = R2 + 1.1 if t < R2 + 2 else R_LAND - 0.1
                comp_c(scene, txt["siu"], W / 2, 430, pop(t, t1) * (1 + 0.05 * math.sin(t * 35)))
        else:
            comp_c(scene, txt["nxt"], W / 2, 180, pop(t, END))
            comp_c(scene, small["fail"], 230, 340, pop(t, END + 0.2))
            comp_c(scene, xi, 370, 340, 0.6 * pop(t, END + 0.35))
            comp_c(scene, small["win"], 710, 340, pop(t, END + 0.2))
            comp_c(scene, oki, 850, 340, 0.6 * pop(t, END + 0.35))
            if END + 1.0 <= t < END + 2.2:
                comp_c(scene, txt["rm"], 300, 1460, pop(t, END + 1.0))
            comp_c(scene, txt["cm"], W / 2, 1650, pop(t, END + 0.6))
            arr = Image.new("RGBA", (12, 10), (0, 0, 0, 0))
            ImageDraw.Draw(arr).polygon([(0, 0), (11, 0), (5, 7)], fill=(255, 236, 90, 255), outline=(20, 20, 20, 255))
            arr = arr.resize((96, 80), Image.NEAREST)
            comp_c(scene, arr, W / 2, 1770 + 14 * math.sin(t * 8), pop(t, END + 0.8))

        if preview:
            scene.convert("RGB").save(f"{os.path.splitext(out_path)[0]}_{t:05.2f}.png")
            continue
        ff.stdin.write(scene.convert("RGB").tobytes())
        if f % 45 == 0:
            print(f"frame {f}/{N}", flush=True)
    if preview:
        return
    ff.stdin.close()
    ff.wait()
    print("wrote", out_path)


if __name__ == "__main__":
    import argparse
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("out", nargs="?", default="out/blocky_wall.mp4")
    ap.add_argument("--fail", default="messi", help="player in round 1 (the shot fails)")
    ap.add_argument("--win", default="ronaldo", help="player in round 2 (the shot breaks the wall)")
    a = ap.parse_args()
    main(a.out, a.fail, a.win)
