"""All 12 players x 5 sheet poses, drawn as vector chibis (extends chibi.py), exported as transparent PNG sprites."""
import json, math, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from chibi import INK, shade, crest, hair_path

def crest_rma(x, y, s=1.0):
    return (f'<g transform="translate({x},{y}) scale({s})"><circle r="15" cy="4" fill="#fff" stroke="#c9a54a" stroke-width="3"/>'
            '<path d="M-12,10 L12,-4" stroke="#3a4fb0" stroke-width="6"/><text y="9" font-size="10" font-weight="900" fill="#c9a54a" text-anchor="middle">MCF</text>'
            '<path d="M-13,-10 L-10,-22 L-5,-14 L0,-26 L5,-14 L10,-22 L13,-10Z" fill="#e2b13c" stroke="#8a6a1a" stroke-width="2"/></g>')

def limb(pts, col, w=22):
    d = "M" + " L".join(f"{x},{y}" for x, y in pts)
    return (f'<path d="{d}" stroke="{INK}" stroke-width="{w + 8}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'
            f'<path d="{d}" stroke="{col}" stroke-width="{w}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>')

def boot(x, y, dirx, col):
    return f'<path d="M{x - 18 * dirx},{y - 10} h{40 * dirx} q{18 * dirx},2 {18 * dirx},18 h{-58 * dirx}Z" fill="{col}" stroke="{INK}" stroke-width="4" stroke-linejoin="round"/>'

LEGS = {  # (hip, knee, ankle) for the left (screen) leg and the right leg
    "stand": [[(164, 600), (164, 664), (164, 740)], [(236, 600), (236, 664), (236, 740)]],
    "run":   [[(170, 596), (120, 650), (70, 690)], [(230, 600), (262, 668), (240, 744)]],
    "crouch":[[(164, 600), (124, 650), (150, 740)], [(236, 600), (300, 620), (300, 720)]],
    "sit":   [[(170, 600), (250, 620), (330, 640)], [(230, 600), (300, 640), (380, 660)]],
    "wide":  [[(164, 600), (140, 664), (128, 740)], [(236, 600), (260, 664), (272, 740)]],
}
ARMS = {  # (shoulder, elbow, hand) left then right; "front" arms are drawn over the shirt
    "stand": [[(118, 392), (100, 462), (106, 528)], [(282, 392), (300, 462), (294, 528)]],
    "hips":  [[(118, 392), (78, 460), (122, 526)], [(282, 392), (322, 460), (278, 526)]],
    "head":  [[(118, 392), (100, 462), (106, 528)], [(282, 392), (350, 330), (296, 168)]],
    "run":   [[(118, 392), (76, 440), (52, 392)], [(282, 392), (330, 452), (370, 410)]],
    "point": [[(118, 392), (100, 462), (106, 528)], [(282, 392), (360, 400), (440, 404)]],
    "cross": [[(118, 392), (104, 470), (262, 468)], [(282, 392), (296, 452), (140, 452)]],
    "up":    [[(118, 392), (70, 300), (70, 210)], [(282, 392), (330, 300), (330, 210)]],
    "power": [[(118, 392), (60, 430), (80, 360)], [(282, 392), (340, 430), (320, 360)]],
    "throw": [[(118, 392), (90, 460), (100, 520)], [(282, 392), (350, 330), (430, 290)]],
    "staff": [[(118, 392), (90, 450), (86, 500)], [(282, 392), (300, 462), (294, 528)]],
    "staffdown": [[(118, 392), (120, 470), (200, 560)], [(282, 392), (300, 462), (294, 528)]],
}
FRONT_ARMS = {"head", "cross", "point", "throw", "power"}

def eyes(m, e):
    o = []
    for x in (158, 242):
        if m in ("happy", "relaxed"):
            o.append(f'<path d="M{x - 20},218 Q{x},198 {x + 20},218" stroke="{INK}" stroke-width="7" fill="none" stroke-linecap="round"/>')
        elif m == "dead":
            o.append(f'<path d="M{x - 14},202 l28,28 M{x + 14},202 l-28,28" stroke="{INK}" stroke-width="7" stroke-linecap="round"/>')
        else:
            r = 23 if m in ("shock",) else 20
            o.append(f'<ellipse cx="{x}" cy="214" rx="{r + 2}" ry="{r}" fill="#fff" stroke="{INK}" stroke-width="4"/>')
            ir = 8 if m == "shock" else 12
            o.append(f'<circle cx="{x + 2}" cy="216" r="{ir}" fill="{e}"/><circle cx="{x + 2}" cy="216" r="{ir // 2}" fill="#120c0a"/><circle cx="{x + 6}" cy="211" r="4" fill="#fff"/>')
            if m in ("smug", "determined", "angry"): o.append(f'<path d="M{x - 24},200 Q{x},196 {x + 24},204 L{x + 24},198 L{x - 24},196Z" fill="{INK}"/>')
            else: o.append(f'<path d="M{x - 24},204 Q{x},190 {x + 24},204" stroke="{INK}" stroke-width="5" fill="none"/>')
    return "".join(o)

MOUTH = {"worried": ('M176,300 Q186,290 196,298 Q206,290 216,298 Q224,292 228,300', "none"),
         "angry": ('M172,296 Q200,282 228,296 L222,306 Q200,300 178,306Z', "#fff"),
         "determined": ('M178,298 L222,298', "none"),
         "smug": ('M178,296 Q206,306 228,288', "none"),
         "happy": ('M168,286 Q200,330 232,286 Q200,298 168,286Z', "#7a1f2a"),
         "grin": ('M168,288 Q200,322 232,288 Q200,300 168,288Z', "#fff"),
         "shock": ('M188,300 Q200,272 212,300 Q200,322 188,300Z', "#7a1f2a"),
         "dead": ('M182,300 Q200,292 218,300', "none"),
         "relaxed": ('M180,294 Q200,306 220,294', "none"),
         "neutral": ('M180,296 Q200,304 220,296', "none")}

def face(c, m):
    sk = c["skin"]; o = []
    for x in (84, 316): o.append(f'<ellipse cx="{x}" cy="232" rx="16" ry="24" fill="{sk}" stroke="{INK}" stroke-width="4"/>')
    o.append(f'<ellipse cx="200" cy="225" rx="118" ry="128" fill="{sk}" stroke="{INK}" stroke-width="4.5"/>')
    o.append(f'<path d="M260,120 Q330,220 250,345 Q300,240 260,120Z" fill="{shade(sk, 0.82)}" opacity="0.55"/>')
    if c.get("beard"):
        b = c["beard"]
        o.append(f'<path d="M98,240 Q104,330 200,352 Q296,330 302,240 Q290,300 250,300 Q200,284 150,300 Q110,300 98,240Z" fill="{b}" opacity="0.9"/><path d="M168,290 Q200,278 232,290 Q200,298 168,290Z" fill="{b}"/>')
    bw = 14 if c.get("thickbrows") else 9
    tilt = {"worried": (-8, 8), "angry": (12, -12), "determined": (8, -6), "smug": (0, -4), "shock": (-12, -12)}.get(m, (0, 0))
    bc = c.get("brow", "#1f1612")
    o.append(f'<path d="M136,{176 + tilt[0]} Q158,166 180,{176 + tilt[1]}" stroke="{bc}" stroke-width="{bw}" stroke-linecap="round" fill="none"/>')
    o.append(f'<path d="M220,{176 + tilt[1]} Q242,166 264,{176 + tilt[0]}" stroke="{bc}" stroke-width="{bw}" stroke-linecap="round" fill="none"/>')
    if c.get("shades"):
        o.append('<g stroke="#8a6a1a" stroke-width="5"><ellipse cx="158" cy="214" rx="36" ry="28" fill="#d9a520"/><ellipse cx="242" cy="214" rx="36" ry="28" fill="#d9a520"/><path d="M194,210 H206"/></g><path d="M140,204 Q150,196 162,200 M224,204 Q234,196 246,200" stroke="#fff6c0" stroke-width="5" fill="none"/>')
    else: o.append(eyes(m, c.get("eyes", "#3a2a22")))
    o.append(f'<path d="M196,236 Q190,258 202,262 Q210,262 212,256" stroke="{shade(sk, 0.6)}" stroke-width="4" fill="none" stroke-linecap="round"/>')
    d, f = MOUTH.get(m, MOUTH["neutral"])
    o.append(f'<path d="{d}" stroke="{INK}" stroke-width="5" fill="{f}" stroke-linecap="round" stroke-linejoin="round"/>')
    if c.get("scar"): o.append('<path d="M140,150 L170,262" stroke="#5a1d1a" stroke-width="5"/><path d="M146,180 l18,-6 M152,206 l18,-6 M158,232 l18,-6" stroke="#5a1d1a" stroke-width="4"/>')
    if m == "happy" and c.get("tears"): o.append('<path d="M130,226 q-10,40 0,60 M270,226 q10,40 0,60" stroke="#7ec8f2" stroke-width="10" fill="none" stroke-linecap="round"/>')
    return "".join(o)

def hair(c):
    k, col = c["hair"], c["hair_col"]
    if k == "lee":
        return (f'<path d="M80,240 Q70,90 200,90 Q330,90 320,240 L300,240 L296,170 L104,170 L100,240Z" fill="{col}" stroke="{INK}" stroke-width="4"/>'
                '<path d="M140,120 Q180,104 220,110" stroke="#fff" stroke-width="8" opacity="0.5" fill="none" stroke-linecap="round"/>')
    if k == "minato":
        sp = [(76, 250), (64, 170), (40, 120), (100, 140), (92, 70), (146, 112), (160, 40), (200, 96), (240, 36), (256, 110), (312, 68), (300, 140), (360, 118), (336, 172), (324, 250), (290, 200), (110, 200)]
        return (f'<polygon points="{" ".join(f"{x},{y}" for x, y in sp)}" fill="{col}" stroke="{INK}" stroke-width="4" stroke-linejoin="round"/>'
                f'<path d="M120,150 L150,120 M200,140 L200,104 M262,150 L250,118" stroke="{shade(col, 0.75)}" stroke-width="4"/>')
    return hair_path(k, col)

def headband(c):
    if c.get("hair") == "minato":
        return ('<path d="M86,176 Q200,140 314,176 L312,204 Q200,170 88,204Z" fill="#26306b" stroke="#2b1f1c" stroke-width="4"/>'
                '<rect x="164" y="156" width="72" height="34" rx="6" fill="#c9ced8" stroke="#2b1f1c" stroke-width="4"/><path d="M180,174 q20,-14 40,0" stroke="#2b1f1c" stroke-width="4" fill="none"/>')
    if "headband" in c.get("gear", []):
        return '<path d="M86,178 Q200,140 314,178 L312,200 Q200,164 88,200Z" fill="#f4f4f6" stroke="#2b1f1c" stroke-width="4"/>'
    return ""

def kit(c):
    club = c["club"]; tc = c.get("text_col", "#ffffff" if club == "ars" else "#1d2a6e")
    o = [f'<path d="M120,372 Q200,350 280,372 L286,550 H114Z" fill="{c["kit"]}" stroke="{INK}" stroke-width="4.5" stroke-linejoin="round"/>',
         f'<path d="M250,372 Q290,380 286,550 H262Q268,450 250,372Z" fill="{shade(c["kit"], 0.82)}" opacity="0.6"/>']
    for s in (-1, 1):
        x0 = 200 + s * 80
        o.append(f'<path d="M{x0},370 Q{x0 + s * 30},372 {x0 + s * 36},404 L{x0 + s * 30},432 Q{x0 + s * 12},428 {x0 - s * 2},424Z" fill="{c["sleeve"]}" stroke="{INK}" stroke-width="4" stroke-linejoin="round"/>')
    if c.get("trim"): o += [f'<path d="M{200 + s * 74},380 L{200 + s * 80},548" stroke="{c["trim"]}" stroke-width="6"/>' for s in (-1, 1)]
    o.append(f'<path d="M176,362 L200,392 L224,362" fill="none" stroke="{c.get("collar", "#ffffff" if club == "ars" else "#1d2a6e")}" stroke-width="9" stroke-linejoin="round"/>')
    o.append(crest(242, 412, 0.85) if club == "ars" else crest_rma(242, 414, 0.9))
    o.append(f'<text x="200" y="460" font-family="Georgia, serif" font-style="italic" font-weight="700" font-size="34" fill="{tc}" text-anchor="middle">Emirates</text>')
    o.append(f'<text x="200" y="480" font-style="italic" font-weight="800" font-size="13" fill="{tc}" text-anchor="middle">FLY BETTER</text>')
    o.append(f'<text x="200" y="530" font-weight="900" font-size="40" fill="{c.get("num_col", tc)}" text-anchor="middle">{c["num"]}</text>')
    return "".join(o)

def shorts(c):
    tc = c.get("num_col", "#db0007" if c["club"] == "ars" else "#1d2a6e")
    return (f'<path d="M126,540 H274 L286,620 H208 L200,596 L192,620 H114Z" fill="{c["shorts"]}" stroke="{INK}" stroke-width="4" stroke-linejoin="round"/>'
            + (crest(140, 598, 0.55) if c["club"] == "ars" else crest_rma(140, 600, 0.55))
            + f'<text x="262" y="610" font-weight="900" font-size="20" fill="{tc}" text-anchor="middle">{c["num"]}</text>')

def legs(c, lp):
    o = []
    for i, (h, k, a) in enumerate(LEGS[lp]):
        o.append(limb([h, k], c["skin"], 26))
        o.append(limb([((h[0] + k[0]) / 2 * 0 + k[0], k[1]), a], c["socks"], 28))
        if c.get("weights"):
            mx, my = k[0] + (a[0] - k[0]) * 0.7, k[1] + (a[1] - k[1]) * 0.7
            o.append(f'<rect x="{mx - 30}" y="{my - 22}" width="60" height="44" rx="8" fill="#7a5232" stroke="{INK}" stroke-width="4"/><path d="M{mx - 30},{my} h60" stroke="#4a3220" stroke-width="4"/>')
        dirx = -1 if (lp == "run" and i == 0) else 1
        o.append(boot(a[0], a[1] + 8, dirx if lp != "sit" else 1, c.get("boots", "#f4f4f4")))
    return "".join(o)

def arms(c, ap, front):
    if (ap in FRONT_ARMS) != front and ap not in ("head",): return ""
    o = []
    for i, pts in enumerate(ARMS[ap]):
        if ap == "head" and (i == 1) != front: continue
        o.append(limb(pts, c["skin"], 22))
        hx, hy = pts[-1]
        o.append(f'<circle cx="{hx}" cy="{hy}" r="18" fill="{c.get("glove", c["skin"])}" stroke="{INK}" stroke-width="4"/>')
        if ap == "point" and i == 1: o.append(f'<path d="M{hx + 14},{hy - 4} h26" stroke="{INK}" stroke-width="14" stroke-linecap="round"/><path d="M{hx + 14},{hy - 4} h26" stroke="{c["skin"]}" stroke-width="8" stroke-linecap="round"/>')
    return "".join(o)

def back_gear(c, p):
    g = c.get("gear", []); o = []
    if "cape" in g:
        fl = 60 if p.get("legs") == "run" else 0
        o.append(f'<path d="M112,370 L{60 - fl},700 Q200,760 {340 + fl},700 L288,370Z" fill="#f7f6f1" stroke="{INK}" stroke-width="4" stroke-linejoin="round"/>')
        o.append(f'<path d="M{64 - fl},690 L{90 - fl},640 L{120 - fl * 0.6},700 L150,650 L180,712 L210,654 L240,712 L270,650 L{300 + fl * 0.6},700 L{318 + fl},644 L{338 + fl},694 Q200,760 {64 - fl},690Z" fill="#e23b2a"/>')
    if "coat" in g:
        fl = 70 if p.get("legs") == "run" else 0
        o.append(f'<path d="M110,366 L{70 - fl},720 Q140,740 160,600 L150,380Z M290,366 L{330 - fl * 0.2},720 Q260,740 240,600 L250,380Z" fill="#f7f6f1" stroke="{INK}" stroke-width="4" stroke-linejoin="round"/>')
    return "".join(o)

def front_gear(c, p):
    g = c.get("gear", []); o = []
    if "coat" in g:
        o.append(f'<path d="M114,360 L134,378 L128,560 L110,560Z M286,360 L266,378 L272,560 L290,560Z" fill="#f7f6f1" stroke="{INK}" stroke-width="4" stroke-linejoin="round"/>')
        o.append(f'<rect x="98" y="352" width="46" height="18" rx="6" fill="#e2b13c" stroke="{INK}" stroke-width="3"/><rect x="256" y="352" width="46" height="18" rx="6" fill="#e2b13c" stroke="{INK}" stroke-width="3"/>')
    if "swords" in g and p.get("item") != "katana":
        for i, col in enumerate(["#1d1d24", "#f1efe8", "#7a1f2a"]):
            y = 548 + i * 12
            o.append(f'<path d="M60,{y + 60} L330,{y - 40}" stroke="{INK}" stroke-width="16" stroke-linecap="round"/><path d="M60,{y + 60} L330,{y - 40}" stroke="{col}" stroke-width="9" stroke-linecap="round"/>')
    if "ring" in g: o.append(f'<ellipse cx="200" cy="360" rx="122" ry="30" fill="none" stroke="{INK}" stroke-width="16"/><ellipse cx="200" cy="360" rx="122" ry="30" fill="none" stroke="#7ec8f2" stroke-width="9"/>')
    return "".join(o)

def items(c, p):
    it = p.get("item"); o = []
    if it == "staff" or it == "staffdown":
        hx, hy = ARMS[p["arms"]][0][-1]
        if it == "staff": a, b = (hx - 14, 760), (hx + 4, 220)
        else: a, b = (hx + 90, 690), (hx - 70, 340)
        o.append(f'<path d="M{a[0]},{a[1]} L{b[0]},{b[1]}" stroke="{INK}" stroke-width="18" stroke-linecap="round"/><path d="M{a[0]},{a[1]} L{b[0]},{b[1]}" stroke="#3a62c9" stroke-width="10" stroke-linecap="round"/>')
        o.append(f'<circle cx="{a[0] if it == "staffdown" else b[0]}" cy="{a[1] + 16 if it == "staffdown" else b[1] - 26}" r="24" fill="#2d4fd0" stroke="{INK}" stroke-width="4"/>')
        if it == "staffdown":
            for r in (50, 90, 130): o.append(f'<ellipse cx="{a[0]}" cy="{a[1] + 30}" rx="{r}" ry="{r * 0.28}" fill="none" stroke="#ffe9a0" stroke-width="6" opacity="0.85"/>')
    if it == "katana":
        hx, hy = ARMS[p["arms"]][1][-1]
        o.append(f'<path d="M{hx - 40},{hy + 30} L{hx + 120},{hy - 180}" stroke="{INK}" stroke-width="16" stroke-linecap="round"/><path d="M{hx - 40},{hy + 30} L{hx + 120},{hy - 180}" stroke="#eef1f6" stroke-width="9" stroke-linecap="round"/><path d="M{hx - 40},{hy + 30} L{hx - 6},{hy - 14}" stroke="#2b2b33" stroke-width="14" stroke-linecap="round"/>')
    if it == "kunai":
        hx, hy = ARMS[p["arms"]][1][-1]
        o.append(f'<path d="M{hx + 6},{hy - 10} l40,-34 l-14,30 Z" fill="#c9ced8" stroke="{INK}" stroke-width="3"/><circle cx="{hx - 6}" cy="{hy + 8}" r="9" fill="none" stroke="{INK}" stroke-width="4"/>')
    if it == "beam":
        hx, hy = ARMS[p["arms"]][1][-1]
        o.append(f'<circle cx="{hx + 44}" cy="{hy - 4}" r="20" fill="#fff6c0" opacity="0.95"/><path d="M{hx + 44},{hy - 4} h400" stroke="#ffd24a" stroke-width="16" opacity="0.85"/>')
    return "".join(o)

def fx(c, p):
    f = p.get("fx"); o = []
    if f == "aura":
        o.append('<defs><radialGradient id="au"><stop offset="0" stop-color="#ffe27a" stop-opacity="0.9"/><stop offset="1" stop-color="#ffe27a" stop-opacity="0"/></radialGradient></defs><ellipse cx="200" cy="430" rx="270" ry="420" fill="url(#au)"/>')
    if f == "sparks":
        for x, y in [(30, 300), (360, 260), (20, 520), (370, 480), (60, 120), (330, 110)]:
            o.append(f'<path d="M{x},{y} l14,-22 l-6,20 l18,-14 l-12,30" stroke="#9fdcff" stroke-width="6" fill="none" stroke-linejoin="round"/>')
    if f == "lightning":
        for x, y in [(-20, 200), (380, 160), (-40, 460), (400, 420), (40, 40), (340, 30), (0, 640), (380, 640)]:
            o.append(f'<path d="M{x},{y} l30,-40 l-10,34 l34,-22 l-22,52" stroke="#bfe8ff" stroke-width="9" fill="none" stroke-linejoin="round"/><path d="M{x},{y} l30,-40 l-10,34 l34,-22 l-22,52" stroke="#ffffff" stroke-width="3" fill="none"/>')
    if f == "question": o.append(f'<text x="330" y="90" font-size="90" font-weight="900" fill="#fff" stroke="{INK}" stroke-width="5" paint-order="stroke">?</text>')
    if f == "sweat": o.append(f'<path d="M330,150 q16,26 0,36 q-16,-10 0,-36Z" fill="#9fdcff" stroke="{INK}" stroke-width="3"/>')
    return "".join(o)

def sprite(c, p):
    lp = p.get("legs", "stand"); ap = p.get("arms", "stand"); m = p.get("mood", "neutral")
    dy = {"sit": 130, "crouch": 40}.get(lp, 0); lean = p.get("lean", 8 if lp == "run" else 0)
    body = (back_gear(c, p) + arms(c, ap, False) + legs(c, lp) + shorts(c) + kit(c) + front_gear(c, p) + arms(c, ap, True)
            + face(c, m) + hair(c) + headband(c) + items(c, p))
    if ap == "head": body += arms(c, "head", True)
    inner = f'<g transform="translate(0,{dy}) rotate({lean},200,700)">{body}</g>'
    return fx(c, p) + inner

RED, WHITE = "#db0007", "#ffffff"
A = dict(club="ars", kit=RED, sleeve=WHITE, shorts=WHITE, socks=RED, boots="#f4f4f4")
R = dict(club="rma", kit="#f6f4ee", sleeve="#f6f4ee", shorts="#f6f4ee", socks="#f6f4ee", boots="#1d1d24", trim="#d9b24a")
CAST = {
 "rice": dict(A, num="41", skin="#f2d0b0", hair="lee", hair_col="#17171c", thickbrows=True),
 "mbappe": dict(R, num="10", skin="#6a4230", hair="lee", hair_col="#17171c", thickbrows=True),
 "gabriel": dict(A, num="6", skin="#8d5b3f", hair="zoro", hair_col="#3f9a3c", beard="#2a1a12", scar=True, gear=["swords"]),
 "diomande": dict(R, num="25", skin="#4a2e20", hair="zoro", hair_col="#3f9a3c", scar=True, gear=["swords"]),
 "odegaard": dict(A, num="8", skin="#f4d7bd", hair="minato", hair_col="#f2c94c", eyes="#3f8fd8", gear=["cape"]),
 "bellingham": dict(R, num="5", skin="#8d5b3f", hair="minato", hair_col="#f2c94c", gear=["cape"]),
 "timber": dict(A, num="12", skin="#6a4230", hair="curly", hair_col="#1c1412", shades=True, gear=["coat"]),
 "valverde": dict(R, num="8", skin="#e8bd98", hair="curly", hair_col="#3a2a1a", beard="#3a2a1a", shades=True, gear=["coat"]),
 "camavinga": dict(R, num="6", skin="#5c3a28", hair="killua", hair_col="#f0f2f6", brow="#d9d9d9", eyes="#3f8fd8", gear=["headband"]),
 "gyokeres": dict(A, num="14", skin="#f2d0b0", hair="killua", hair_col="#f0f2f6", beard="#c9a27e", brow="#c9c9c9", eyes="#3f8fd8", gear=["headband"]),
 "raya": dict(club="ars", kit="#1c1c22", sleeve="#1c1c22", shorts="#1c1c22", socks="#1c1c22", boots="#d9c39a", num="1", skin="#e0b08c", hair="whis", hair_col="#f2f2f6",
              beard="#3a2a1e", glove="#f0f0e6", collar="#2a2a30", gear=["ring"], text_col="#ffffff", num_col="#ffffff"),
 "courtois": dict(club="rma", kit="#e3dd3a", sleeve="#e3dd3a", shorts="#1d2a6e", socks="#e3dd3a", boots="#1d1d24", num="1", skin="#f4d7bd", hair="whis", hair_col="#f2f2f6",
              beard="#9a8a72", glove="#f0f0e6", collar="#1d2a6e", gear=["ring"], text_col="#1d2a6e", num_col="#1d2a6e"),
}
POSES = {  # picture 1..5 for each archetype, following the user's sheets
 "lee":    [dict(arms="hips", mood="determined"), dict(arms="stand", mood="determined", weights=True), dict(arms="up", mood="shock", legs="wide"),
            dict(arms="run", legs="run", mood="determined"), dict(arms="cross", mood="happy", tears=True)],
 "zoro":   [dict(arms="head", mood="worried", fx="question"), dict(arms="run", legs="run", mood="angry"), dict(arms="stand", mood="worried", fx="sweat"),
            dict(arms="stand", mood="angry", item="katana", legs="wide"), dict(arms="head", legs="sit", mood="worried", fx="question")],
 "minato": [dict(arms="cross", mood="smug"), dict(arms="throw", mood="determined", item="kunai", legs="wide"), dict(arms="point", mood="smug"),
            dict(arms="up", mood="happy"), dict(arms="hips", mood="smug")],
 "kizaru": [dict(arms="hips", mood="smug"), dict(arms="hips", mood="smug", fx="aura"), dict(arms="run", legs="run", mood="smug", fx="aura"),
            dict(arms="point", mood="smug", item="beam"), dict(arms="hips", mood="relaxed")],
 "killua": [dict(arms="stand", legs="crouch", mood="determined", fx="sparks"), dict(arms="power", mood="angry", fx="lightning"), dict(arms="run", legs="run", mood="angry", fx="sparks"),
            dict(arms="run", legs="run", mood="grin", fx="sparks"), dict(arms="hips", mood="happy", fx="sparks")],
 "whis":   [dict(arms="staff", mood="neutral", item="staff"), dict(arms="staff", mood="relaxed", item="staff"), dict(arms="staff", mood="shock", item="staff"),
            dict(arms="staffdown", mood="neutral", item="staffdown"), dict(arms="staff", mood="relaxed", item="staff")],
}
ARCH = {"rice": "lee", "mbappe": "lee", "gabriel": "zoro", "diomande": "zoro", "odegaard": "minato", "bellingham": "minato",
        "timber": "kizaru", "valverde": "kizaru", "camavinga": "killua", "gyokeres": "killua", "raya": "whis", "courtois": "whis"}
FONT = "/home/user/work/story-shorts-3d/engine/public/fonts/Montserrat-VF.ttf"

def svg_for(name, i):
    c = dict(CAST[name]); p = POSES[ARCH[name]][i]
    if p.get("weights"): c["weights"] = True
    if p.get("tears"): c["tears"] = True
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="1200" viewBox="-300 -200 1000 1200"><style>@font-face{{font-family:Montserrat;src:url(file://{FONT})}} text{{font-family:Montserrat}}</style>'
            + sprite(c, p) + "</svg>")

if __name__ == "__main__":
    out = sys.argv[1]; os.makedirs(out, exist_ok=True)
    jobs = [(n, i) for n in CAST for i in range(5)]
    json.dump([[f"{n}_{i + 1}", svg_for(n, i)] for n, i in jobs], open(os.path.join(out, "jobs.json"), "w"))
