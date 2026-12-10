"""Hand-built vector chibi footballers in the style of the user's sheets (no cut-outs): SVG -> PNG via Chromium."""
import sys
INK = "#2b1f1c"
def shade(c, k):
    c = c.lstrip("#"); r, g, b = (int(c[i:i+2], 16) for i in (0, 2, 4)); return "#%02x%02x%02x" % tuple(max(0, min(255, int(v * k))) for v in (r, g, b))

def crest(x, y, s=1.0):
    return f'''<g transform="translate({x},{y}) scale({s})"><path d="M-13,-15 H13 V3 Q13,12 0,18 Q-13,12 -13,3Z" fill="#db0007" stroke="#c9a54a" stroke-width="2.4"/>
<rect x="-10" y="-12" width="20" height="5" fill="#c9a54a"/><path d="M-8,4 L6,-2 L7,1 L-7,7Z" fill="#fff"/><circle cx="-6" cy="8" r="2.6" fill="#fff"/><circle cx="0" cy="8" r="2.6" fill="#fff"/></g>'''

def hair_path(kind, col):
    d = shade(col, 0.72)
    if kind == "zoro":   # short textured moss hair
        tufts = "".join(f'<path d="M{x},{y} q8,-26 18,-4" fill="{col}" stroke="{INK}" stroke-width="3"/>' for x, y in [(98,150),(118,128),(142,112),(168,104),(194,102),(220,106),(246,114),(268,128),(286,148)])
        return f'<path d="M86,200 Q80,110 200,98 Q320,110 314,200 Q300,160 270,150 Q200,140 130,150 Q100,160 86,200Z" fill="{col}" stroke="{INK}" stroke-width="4"/>{tufts}<path d="M120,140 Q200,126 280,140" stroke="{d}" stroke-width="5" fill="none"/>'
    if kind == "curly":  # tight dark curls
        curls = "".join(f'<circle cx="{x}" cy="{y}" r="17" fill="{col}" stroke="{INK}" stroke-width="3"/>' for x, y in [(96,180),(104,148),(124,122),(150,106),(178,98),(206,96),(234,100),(260,110),(282,128),(298,154),(304,184)])
        return f'{curls}<path d="M92,196 Q86,120 200,104 Q314,120 308,196 Q290,160 200,150 Q110,160 92,196Z" fill="{col}"/>'
    if kind == "killua":
        sp = [(84,210),(60,150),(102,150),(84,92),(132,118),(140,58),(176,100),(200,40),(224,100),(262,58),(268,118),(316,92),(298,150),(340,150),(316,210)]
        pts = " ".join(f"{x},{y}" for x, y in sp)
        return f'<polygon points="{pts} 290,170 110,170" fill="{col}" stroke="{INK}" stroke-width="4" stroke-linejoin="round"/><path d="M120,140 L150,108 M200,130 L200,80 M260,140 L250,104" stroke="#aab4c4" stroke-width="4"/>'
    if kind == "whis":
        return (f'<path d="M88,200 Q84,120 200,108 Q316,120 312,200 Q296,160 200,152 Q104,160 88,200Z" fill="#2a1d16" stroke="{INK}" stroke-width="4"/>'
                f'<path d="M150,128 Q120,60 170,10 Q200,-30 240,-60 Q220,-10 250,30 Q280,80 250,128Z" fill="{col}" stroke="{INK}" stroke-width="4"/>'
                f'<path d="M160,100 Q200,80 240,100 M168,60 Q205,44 240,62 M182,22 Q210,8 232,20" stroke="#b9c3d2" stroke-width="4" fill="none"/>')
    return ""

def face(spec):
    sk = spec["skin"]; sd = shade(sk, 0.82); e = spec.get("eyes", "#3a2a22"); m = spec.get("mood", "neutral")
    o = []
    # ears + head with cel shade
    for x in (84, 316): o.append(f'<ellipse cx="{x}" cy="232" rx="16" ry="24" fill="{sk}" stroke="{INK}" stroke-width="4"/>')
    o.append(f'<ellipse cx="200" cy="225" rx="118" ry="128" fill="{sk}" stroke="{INK}" stroke-width="4.5"/>')
    o.append(f'<path d="M260,120 Q330,220 250,345 Q300,240 260,120Z" fill="{sd}" opacity="0.55"/>')
    if spec.get("beard"):
        b = spec["beard"]
        o.append(f'<path d="M98,240 Q104,330 200,352 Q296,330 302,240 Q290,300 250,300 Q200,284 150,300 Q110,300 98,240Z" fill="{b}" opacity="0.92"/>')
        o.append(f'<path d="M168,292 Q200,280 232,292 Q200,300 168,292Z" fill="{b}"/>')
    # brows
    tilt = {"worried": (-8, 8), "angry": (10, -10), "smug": (0, -4)}.get(m, (0, 0))
    o.append(f'<path d="M136,{176+tilt[0]} Q158,{166} 180,{176+tilt[1]}" stroke="{spec.get("brow", "#1f1612")}" stroke-width="9" stroke-linecap="round" fill="none"/>')
    o.append(f'<path d="M220,{176+tilt[1]} Q242,{166} 264,{176+tilt[0]}" stroke="{spec.get("brow", "#1f1612")}" stroke-width="9" stroke-linecap="round" fill="none"/>')
    if spec.get("shades"):
        o.append(f'<g stroke="#8a6a1a" stroke-width="5"><ellipse cx="158" cy="214" rx="36" ry="28" fill="#d9a520"/><ellipse cx="242" cy="214" rx="36" ry="28" fill="#d9a520"/><path d="M194,210 H206" /></g>')
        o.append('<path d="M140,204 Q150,196 162,200 M224,204 Q234,196 246,200" stroke="#fff6c0" stroke-width="5" fill="none"/>')
    else:
        for x in (158, 242):
            o.append(f'<ellipse cx="{x}" cy="214" rx="22" ry="19" fill="#fff" stroke="{INK}" stroke-width="4"/>')
            o.append(f'<circle cx="{x + 2}" cy="216" r="12" fill="{e}"/><circle cx="{x + 2}" cy="216" r="6" fill="#120c0a"/><circle cx="{x + 6}" cy="211" r="4" fill="#fff"/>')
            o.append(f'<path d="M{x - 24},204 Q{x},190 {x + 24},204" stroke="{INK}" stroke-width="5" fill="none"/>')
    o.append(f'<path d="M196,236 Q190,258 202,262 Q210,262 212,256" stroke="{shade(sk, 0.6)}" stroke-width="4" fill="none" stroke-linecap="round"/>')
    mouth = {"worried": 'M176,300 Q186,290 196,298 Q206,290 216,298 Q224,292 228,300',
             "angry": 'M172,296 Q200,282 228,296 L222,306 Q200,300 178,306Z',
             "smug": 'M178,296 Q206,306 228,288',
             "grin": 'M168,288 Q200,322 232,288 Q200,300 168,288Z'}.get(m, 'M180,296 Q200,304 220,296')
    fill = "#fff" if m in ("angry", "grin") else "none"
    o.append(f'<path d="{mouth}" stroke="{INK}" stroke-width="5" fill="{fill}" stroke-linecap="round" stroke-linejoin="round"/>')
    if spec.get("scar"): o.append('<path d="M140,150 L170,262" stroke="#5a1d1a" stroke-width="5"/><path d="M146,180 l18,-6 M152,206 l18,-6 M158,232 l18,-6" stroke="#5a1d1a" stroke-width="4"/>')
    return "".join(o)

def body(spec):
    sk = spec["skin"]; kit = spec["kit"]; sl = spec.get("sleeve", "#ffffff"); sh = spec.get("shorts", "#ffffff"); so = spec.get("socks", "#db0007")
    o = []
    # legs, socks, boots
    for x in (164, 236):
        o.append(f'<rect x="{x - 15}" y="600" width="30" height="60" fill="{sk}" stroke="{INK}" stroke-width="4"/>')
        o.append(f'<path d="M{x - 17},650 h34 v84 h-34Z" fill="{so}" stroke="{INK}" stroke-width="4"/><rect x="{x - 17}" y="652" width="34" height="9" fill="#fff"/>')
        o.append(f'<path d="M{x - 26},732 h48 q18,0 18,18 v8 h-66Z" fill="{spec.get("boots", "#f4f4f4")}" stroke="{INK}" stroke-width="4"/>')
    # shorts
    o.append(f'<path d="M126,540 H274 L286,620 H208 L200,596 L192,620 H114Z" fill="{sh}" stroke="{INK}" stroke-width="4" stroke-linejoin="round"/>')
    o.append(crest(140, 598, 0.55) if spec.get("crest_shorts", True) else "")
    o.append(f'<text x="262" y="610" font-weight="900" font-size="20" fill="{kit}" text-anchor="middle">{spec["num"]}</text>')
    # arms (skin) behind the sleeves
    pose = spec.get("pose", "stand")
    if pose == "head":   # hand scratching the head (the raised arm is drawn over the head in front())
        o.append(f'<path d="M118,390 Q96,460 112,524" stroke="{INK}" stroke-width="30" fill="none" stroke-linecap="round"/><path d="M118,390 Q96,460 112,524" stroke="{sk}" stroke-width="22" fill="none" stroke-linecap="round"/><circle cx="112" cy="530" r="17" fill="{sk}" stroke="{INK}" stroke-width="4"/>')
    elif pose == "hips":
        for s in (-1, 1):
            x0 = 200 + s * 82
            o.append(f'<path d="M{x0},390 L{x0 + s * 40},460 L{x0 - s * 4},530" stroke="{INK}" stroke-width="30" fill="none" stroke-linejoin="round" stroke-linecap="round"/><path d="M{x0},390 L{x0 + s * 40},460 L{x0 - s * 4},530" stroke="{sk}" stroke-width="22" fill="none" stroke-linejoin="round" stroke-linecap="round"/><circle cx="{x0 - s * 4}" cy="530" r="17" fill="{spec.get("glove", sk)}" stroke="{INK}" stroke-width="4"/>')
    else:
        for s in (-1, 1):
            x0 = 200 + s * 84
            o.append(f'<path d="M{x0},390 Q{x0 + s * 22},460 {x0 + s * 10},528" stroke="{INK}" stroke-width="30" fill="none" stroke-linecap="round"/><path d="M{x0},390 Q{x0 + s * 22},460 {x0 + s * 10},528" stroke="{sk}" stroke-width="22" fill="none" stroke-linecap="round"/><circle cx="{x0 + s * 10}" cy="534" r="18" fill="{spec.get("glove", sk)}" stroke="{INK}" stroke-width="4"/>')
    # shirt
    o.append(f'<path d="M120,372 Q200,350 280,372 L286,550 H114Z" fill="{kit}" stroke="{INK}" stroke-width="4.5" stroke-linejoin="round"/>')
    o.append(f'<path d="M250,372 Q290,380 286,550 H262Q268,450 250,372Z" fill="{shade(kit, 0.8)}" opacity="0.6"/>')
    for s in (-1, 1):
        x0 = 200 + s * 80
        o.append(f'<path d="M{x0},370 Q{x0 + s * 30},372 {x0 + s * 36},404 L{x0 + s * 30},432 Q{x0 + s * 12},428 {x0 - s * 2},424Z" fill="{sl}" stroke="{INK}" stroke-width="4" stroke-linejoin="round"/>')
    o.append(f'<path d="M176,362 L200,392 L224,362" fill="none" stroke="{spec.get("collar", "#ffffff")}" stroke-width="9" stroke-linejoin="round"/>')
    o.append(crest(242, 412, 0.85))
    if spec.get("sponsor", True):
        tc = spec.get("sponsor_col", "#ffffff")
        o.append(f'<text x="200" y="460" font-family="Georgia, serif" font-style="italic" font-weight="700" font-size="34" fill="{tc}" text-anchor="middle">Emirates</text>')
        o.append(f'<text x="200" y="480" font-style="italic" font-weight="800" font-size="13" fill="{tc}" text-anchor="middle">FLY BETTER</text>')
    o.append(f'<text x="200" y="530" font-weight="900" font-size="40" fill="{spec.get("num_col", "#ffffff")}" text-anchor="middle">{spec["num"]}</text>')
    return "".join(o)

def gear(spec, front):
    o = []
    g = spec.get("gear", [])
    if "coat" in g and not front:
        o.append('<path d="M110,366 L70,720 Q140,740 160,600 L150,380Z M290,366 L330,720 Q260,740 240,600 L250,380Z" fill="#f7f6f1" stroke="#2b1f1c" stroke-width="4" stroke-linejoin="round"/>')
        o.append('<path d="M118,380 L86,700 M282,380 L314,700" stroke="#d9d6cc" stroke-width="6"/>')
    if "coat" in g and front:
        o.append('<path d="M114,360 L134,378 L128,560 L110,560Z M286,360 L266,378 L272,560 L290,560Z" fill="#f7f6f1" stroke="#2b1f1c" stroke-width="4" stroke-linejoin="round"/>')
        o.append('<rect x="98" y="352" width="46" height="18" rx="6" fill="#e2b13c" stroke="#2b1f1c" stroke-width="3"/><rect x="256" y="352" width="46" height="18" rx="6" fill="#e2b13c" stroke="#2b1f1c" stroke-width="3"/>')
    if "swords" in g and front:
        for i, c in enumerate(["#1d1d24", "#f1efe8", "#7a1f2a"]):
            y = 548 + i * 12
            o.append(f'<path d="M60,{y + 60} L330,{y - 40}" stroke="#2b1f1c" stroke-width="16" stroke-linecap="round"/><path d="M60,{y + 60} L330,{y - 40}" stroke="{c}" stroke-width="9" stroke-linecap="round"/><ellipse cx="{260 - i * 4}" cy="{y - 14}" rx="9" ry="6" fill="#e2b13c" stroke="#2b1f1c" stroke-width="2"/>')
    if "ring" in g and front:
        o.append('<ellipse cx="200" cy="360" rx="122" ry="30" fill="none" stroke="#2b1f1c" stroke-width="16"/><ellipse cx="200" cy="360" rx="122" ry="30" fill="none" stroke="#7ec8f2" stroke-width="9"/>')
    if "staff" in g and front:
        o.append('<path d="M70,760 L84,250" stroke="#2b1f1c" stroke-width="18" stroke-linecap="round"/><path d="M70,760 L84,250" stroke="#3a62c9" stroke-width="10" stroke-linecap="round"/>')
        o.append('<path d="M70,260 L98,260 L92,210 L76,210Z" fill="#e9ecf2" stroke="#2b1f1c" stroke-width="3"/><circle cx="84" cy="190" r="24" fill="#2d4fd0" stroke="#2b1f1c" stroke-width="4"/><circle cx="76" cy="182" r="7" fill="#cfe0ff"/>')
    if "headband" in g and front:
        o.append('<path d="M86,178 Q200,140 314,178 L312,200 Q200,164 88,200Z" fill="#f4f4f6" stroke="#2b1f1c" stroke-width="4"/>')
    if "sparks" in g and front:
        for x, y in [(40, 300), (350, 260), (30, 520), (360, 480)]:
            o.append(f'<path d="M{x},{y} l14,-22 l-6,20 l18,-14 l-12,30" stroke="#9fdcff" stroke-width="5" fill="none"/>')
    return "".join(o)

def character(spec, x, y, s):
    return (f'<g transform="translate({x},{y}) scale({s})"><ellipse cx="200" cy="772" rx="110" ry="16" fill="#000" opacity="0.18"/>'
            + gear(spec, False) + body(spec) + gear(spec, True) + face(spec) + hair_path(spec["hair"], spec["hair_col"])
            + (gear({"gear": ["headband"]}, True) if "headband" in spec.get("gear", []) else "") + front(spec) + "</g>")

def front(spec):
    if spec.get("pose") != "head": return ""
    sk = spec["skin"]
    return (f'<path d="M282,392 Q350,330 296,170" stroke="{INK}" stroke-width="30" fill="none" stroke-linecap="round"/>'
            f'<path d="M282,392 Q350,330 296,170" stroke="{sk}" stroke-width="22" fill="none" stroke-linecap="round"/>'
            f'<circle cx="294" cy="164" r="19" fill="{sk}" stroke="{INK}" stroke-width="4"/>'
            f'<path d="M352,120 q10,-16 0,-26 M368,136 q14,-6 18,-20" stroke="{INK}" stroke-width="4" fill="none"/>')

ARS = dict(kit="#db0007", sleeve="#ffffff", shorts="#ffffff", socks="#db0007")
CAST = [
  dict(ARS, name="GABRIEL", num="6", skin="#8d5b3f", hair="zoro", hair_col="#3f9a3c", beard="#2a1a12", scar=True, mood="worried", pose="head", gear=["swords"]),
  dict(ARS, name="TIMBER", num="12", skin="#6a4230", hair="curly", hair_col="#1c1412", shades=True, mood="smug", pose="hips", gear=["coat"]),
  dict(name="RAYA", num="1", kit="#1c1c22", sleeve="#1c1c22", shorts="#1c1c22", socks="#1c1c22", boots="#d9c39a", skin="#e0b08c", hair="whis", hair_col="#f2f2f6",
       beard="#3a2a1e", eyes="#5a3a26", mood="neutral", gear=["ring", "staff"], glove="#f0f0e6", collar="#2a2a30"),
  dict(ARS, name="GYOKERES", num="14", skin="#f2d0b0", hair="killua", hair_col="#f0f2f6", beard="#c9a27e", brow="#c9c9c9", eyes="#3f8fd8", mood="angry", gear=["headband", "sparks"]),
]

if __name__ == "__main__":
    W, H = 1080, 1920
    bg = sys.argv[1] if len(sys.argv) > 1 else None
    parts = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}"><style>@font-face{{font-family:Montserrat;src:url(file:///home/user/work/story-shorts-3d/engine/public/fonts/Montserrat-VF.ttf)}} text{{font-family:Montserrat}}</style>']
    parts.append(f'<image href="{bg}" x="0" y="0" width="{W}" height="{H}" preserveAspectRatio="xMidYMid slice"/>' if bg else '<rect width="1080" height="1920" fill="#e9c9a8"/>')
    for i, c in enumerate(CAST): parts.append(character(c, -20 + i * 262, 820, 0.78))
    parts.append("</svg>")
    open("/home/user/work/laser/draw/chibi.svg", "w").write("".join(parts))
