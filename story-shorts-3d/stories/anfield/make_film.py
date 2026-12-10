#!/usr/bin/env python3
"""Could Liverpool beat 10 blind players? (~99 s). Hypothetical comedy match at a floodlit stadium.
Caricatures in generic kit colours only: no crests, sponsor marks, league marks or real ad brands.
Anchors are word indices into build/words.json (the tightened voice-over); frames = round(s * 30) - 2.

Staging (top-down, x right, z toward the pitch): goal line z = 0 (goal at x = 0), the "Kop" stand behind it (z < -6.6),
side stands at x = +-41.5. First half: Liverpool attack the goal (they face 180, toward -z); Blind FC defend it (face 0).
Final minute (ends switched): Blind FC attack the same goal, Alisson in it. Camera az 0 = behind the attackers looking
at the goal and the Kop, which is where all the noise comes from."""
import json, os
HERE = os.path.dirname(os.path.abspath(__file__))
W = json.load(open(os.path.join(HERE, "build/words.json")))
FPS = 30
fr = lambda i, o=0: max(0, round(W[i]["s"] * FPS) - 2 + o)
t2f = lambda t: round(t * FPS)

LFC, LFC2 = "#c8102e", "#ffffff"
BFC, BFC2, SHADE = "#1b2a4a", "#f2c230", "#121318"
def red(skin, hair, hc, num, name, **k):
    return {"skin": skin, "hair": hair, "hairColor": hc, "outfit": "jersey", "color": LFC, "color2": LFC2, "number": num,
            "backName": name, "brows": True, "blush": True, "pants": "#c8102e", **k}
def blind(skin, hair, hc, num, **k):
    return {"skin": skin, "hair": hair, "hairColor": hc, "outfit": "jersey", "color": BFC, "color2": BFC2, "number": num,
            "backName": "BLIND FC", "brows": True, "pants": "#16213a", "eyeshade": SHADE, **k}
cast = {
  "barcola": red("#6b4430", "curly", "#141010", "29", "BARCOLA", build="tall", height=1.8),
  "wirtz":   red("#f1c7a3", "side", "#7a5a3a", "7", "WIRTZ"),
  "isak":    red("#7a5034", "curly", "#1a1311", "9", "ISAK", build="tall", height=1.9),
  "szobo":   red("#f0c4a0", "short", "#d9c28a", "8", "SZOBOSZLAI"),
  "jacquet": red("#5c3a28", "short", "#120d0b", "18", "JACQUET", build="tall", height=1.88),
  "munoz":   red("#e0b08a", "side", "#2a1a12", "21", "MUNOZ"),
  "araujo":  red("#d8a07a", "short", "#1a1210", "4", "ARAUJO", beard="#1a1210", build="tall", height=1.88),
  "alisson": {"skin": "#e8b896", "hair": "side", "hairColor": "#4a3020", "beard": "#4a3020", "outfit": "jersey", "color": "#2e9b5a",
              "color2": "#0f3d24", "number": "1", "backName": "ALISSON", "brows": True, "blush": True, "pants": "#0f3d24", "build": "tall", "height": 1.93},
  "iraola":  {"skin": "#e6b892", "hair": "short", "hairColor": "#2b211b", "beard": "#5a4636", "outfit": "suit", "color": "#1f2433", "tie": "#c8102e", "brows": True},
  "chair":   {"skin": "#f0c8a8", "hair": "balding", "hairColor": "#8a8a8a", "outfit": "suit", "color": "#2a2f3d", "tie": "#c8102e", "brows": True, "build": "stout", "glasses": True},
  "b1": blind("#e2b48c", "short", "#2a1c14", "2"),
  "b2": blind("#6e4630", "short", "#120d0b", "3", build="tall", height=1.86),
  "b3": blind("#f0c8a4", "side", "#8a5a30", "4"),
  "b4": blind("#c48a64", "curly", "#1a1410", "5", build="tall", height=1.84),
  "b5": blind("#e8bc94", "spiky", "#3a2418", "6"),
  "b6": blind("#8a5a3c", "short", "#140f0c", "8"),
  "b7": blind("#f2cca8", "fringe", "#c9a36a", "10"),
  "b8": blind("#b07a54", "bowl", "#1c1410", "11"),
  "bk": {"skin": "#d9a882", "hair": "short", "hairColor": "#1c1412", "outfit": "jersey", "color": "#8d949e", "color2": "#1c1c1c",
         "number": "1", "backName": "BLIND FC", "brows": True, "pants": "#1c1c1c"},
}

def A(id, at, face=0, **k): return {"id": id, "at": at, "face": face, **k}
def act(at, **k): return {"at": at, **k}
import math as _m
def dribble(t0, p0, p1, secs, touches=3, lead=0.6):
    """Footballer dribble: one continuous run p0->p1 from t0 (s); the ball is touched `touches` times, always landing
    `lead` m ahead of the boot on the run line, so it stays at his feet. Returns (move act, ball kicks, face, end ball)."""
    dx, dz = p1[0] - p0[0], p1[1] - p0[1]; L = _m.hypot(dx, dz); ux, uz = dx / L, dz / L
    face = round(_m.degrees(_m.atan2(dx, dz))) % 360
    pos = lambda t: (p0[0] + dx * t, p0[1] + dz * t)
    kicks = []; dt = secs / touches
    for k in range(touches):
        f = min(1.0, (k + 1) / touches + 0.12); x, z = pos(f)
        kicks.append({"at": {"t": round(t0 + k * dt, 3)}, "to": [round(x + ux * lead, 2), 0.11, round(z + uz * lead, 2)],
                      "dur": max(8, round(dt * 30 * 1.1))})
    end = [round(p1[0] + ux * lead, 2), round(p1[1] + uz * lead, 2)]
    return act({"t": t0}, move={"to": p1, "dur": secs, "gait": "run", "face": face}), kicks, face, end
LIV_ALL = ["barcola", "wirtz", "isak", "szobo", "jacquet", "munoz", "araujo"]
BLIND = ["b1", "b2", "b3", "b4", "b5", "b6", "b7", "b8"]

# ---- stadium scoreboard (prop) + crowd jumps. Cheer windows = moments the Kop goes up.
CHEER = [[0, t2f(6.3)], [fr(54), fr(64, 20)], [fr(94), fr(107, 30)], [fr(128), fr(137, 10)], [fr(151), fr(160)]]
def SET(clock="00:00", scores=((0, 0, 0),), cheer=CHEER):
    return {"home": "LIVERPOOL", "away": "BLIND FC", "title": "ANFIELD", "sub": "HYPOTHETICAL FRIENDLY", "clock": clock,
            "scores": [list(x) for x in scores], "cheer": cheer, "fansA": [LFC, "#ffffff"], "fansB": [LFC, "#f4f4f4"]}
SET_1H = SET("12:31")
SET_FT = SET("FT", ((0, 0, 0), (fr(238, 2), 0, 1)), cheer=[])

def TV(at, until, clock, scores=((0, 0, 0),), run=True, y=0.085, size=1.0):
    return {"type": "tvscore", "at": at, "until": until, "home": "LIV", "away": "BFC", "hc": LFC, "hc2": "#f6d7a7",
            "ac": BFC, "ac2": BFC2, "clock": clock, "run": run, "scores": [list(x) for x in scores], "y": y, "size": size}
def TITLE(at, until, text, y=0.17, size=58): return {"type": "title", "at": at, "until": until, "text": text, "y": y, "size": size}

shots = []
def shot(start, set_, cam, actors, **k):
    s = {"start": start, "set": set_["name"], "cam": cam, "actors": actors, **k}
    if set_.get("opts") is not None: s["setOpts"] = set_["opts"]
    shots.append(s)
PEN = lambda opts=SET_1H: {"name": "penalty", "opts": opts}
CARD = {"name": "card", "opts": {"color": "#e9e2cf", "ground": "#3f8f39"}}
IN = lambda **k: {"in": k}

# ============================== HOOK (0-16) ==============================
# 1 "Could Andoni Iraola's brand new Liverpool side win a game" - high aerial over the floodlit stadium, both teams lined
#   up at halfway, the Kop roaring; crane down + push toward the lineup. Big hook title.
LINE_L = [A(n, [-7.5 + i * 1.25, 30.0], 0, expr="smug", pose=("hips" if i % 2 else "cross")) for i, n in enumerate(LIV_ALL)]
LINE_B = [A(n, [2.2 + i * 1.15, 30.2], 0, expr="neutral") for i, n in enumerate(BLIND)]
shot(0, PEN(), [{"subject": [0, 3.0, 22], "size": 30, "az": 6, "el": 22},
                {"at": 5, "subject": [-1.5, 1.2, 30], "size": 14, "az": 4, "el": 16, "dur": 40}],
     LINE_L + LINE_B, creep=0.0, overlays=[TITLE(0, 16, "COULD LIVERPOOL BEAT\n10 BLIND PLAYERS?", y=0.16, size=62)])
# 2 "ten elite blind footballers" - low push along the blind lineup (eyeshades), dutch roll for the absurdity
shot(11, PEN(), [{"subject": [5.8, 1.35, 30.2], "size": 3.2, "az": 18, "el": -6, "roll": -5},
                 {"at": 14, "subject": [7.6, 1.4, 30.2], "size": 2.4, "az": 14, "el": -4, "dur": 22, "roll": -3}],
     LINE_B + LINE_L, creep=0.003, **IN(type="xfade", frames=10))
# 3 "at Anfield?" - whip to a huge wide of the Kop behind the goal; punch on the word
shot(15, PEN(), [{"subject": [0, 7.5, -14], "size": 30, "az": 0, "el": -6}], [], creep=0.004, punch=[16],
     **IN(type="whip", dir="right", frames=6))

# ============================== THE SIGNINGS (17-45) ==============================
# 4 "In this hypothetical, Liverpool have spent another fortune." - card set, the chairman with a wad of cash, the
#   spend counter rolls up
shot(17, CARD, [{"subject": "chair", "size": "MS", "az": 10, "el": 2},
                {"at": 21, "subject": "chair", "size": "MCU", "az": 4, "el": 0, "dur": 30}],
     [A("chair", [0, 0], 0, expr="smug", item="money", pose="present", do=[act(22, expr="laugh", fx="sparkle", hop=True)])],
     creep=0.003, punch=[24], **IN(type="flash", frames=6),
     overlays=[{"type": "counter", "at": 21, "until": 25, "from": 0, "to": 200, "text": "£{v}M", "y": 0.2, "size": 150, "color": "#ffd23a"}])
# 5 the signings walk out of the tunnel, cocky - one shot, hard-cut coverage on every name (rapid-fire list grammar)
WALK = [("barcola", -4.2), ("jacquet", -2.6), ("munoz", -1.0), ("araujo", 0.6), ("wirtz", 2.2), ("isak", 3.8)]
walkers = [A(n, [x, 33.5], 0, expr="smug", pose="hips" if k % 2 == 0 else "cross",
             do=[act(25, move={"to": [x, 31.2], "dur": 4.5, "gait": "walk", "face": 0})]) for k, (n, x) in enumerate(WALK)]
def LBL(at, until, text, x=0.5, y=0.25): return {"type": "label", "at": at, "until": until, "text": text, "x": x, "y": y, "size": 46}
shot(25, PEN(), [{"subject": "barcola", "size": "MS", "az": 14, "el": -3, "track": True},
                 {"at": 30, "subject": "jacquet", "size": "MS", "az": -12, "el": -2, "track": True, "cut": True},
                 {"at": 32, "subject": "munoz", "size": "MS", "az": 12, "el": -2, "track": True, "cut": True},
                 {"at": 34, "subject": "araujo", "size": "MS", "az": -14, "el": -4, "track": True, "cut": True},
                 {"at": 38, "subject": "wirtz", "size": "MS", "az": 10, "el": -2, "track": True, "cut": True},
                 {"at": 42, "subject": "isak", "size": "MS", "az": -8, "el": -12, "track": True, "cut": True}],
     walkers, creep=0.0028, **IN(type="wipe", dir="right", frames=10, color=LFC),
     overlays=[LBL(25, 30, "BARCOLA · £100M+"), LBL(30, 32, "JACQUET"), LBL(32, 34, "MUÑOZ"), LBL(34, 38, "ARAUJO · LOAN"),
               LBL(38, 42, "WIRTZ · STILL COOKING"), LBL(42, 46, "ISAK · UP TOP")])

# ============================== THE COACH + THE FANS (46-64) ==============================
# 6 "Andoni Iraola's high-intensity, high-pressing machine is finally here." - Iraola on the touchline, low angle,
#   fist on "machine"; his players sprint a press drill behind him
press = [A(n, [-24 + (i % 4) * 3.0, 18 + (i // 4) * 4.0], 90, expr="determined",
           do=[act(48, move={"to": [-14 + (i % 4) * 3.0, 18 + (i // 4) * 4.0], "dur": 2.2, "gait": "run", "face": 90})]) for i, n in enumerate(LIV_ALL)]
shot(46, PEN(), [{"subject": "iraola", "size": "MS", "az": 64, "el": -6},
                 {"at": 49, "subject": "iraola", "size": "MLS", "az": 40, "el": -10, "dur": 26}],
     [A("iraola", [-31, 22], 90, expr="determined", pose="cross", do=[act(50, pose="fist", expr="proud", hop=True)])] + press,
     creep=0.0032, punch=[50], **IN(type="whip", dir="left", frames=6))
# 7 "The fans are ready to declare the new era has begun." - the Kop on its feet, crane up; the slogan
shot(54, PEN(), [{"subject": [-6, 5.5, -13], "size": 16, "az": 10, "el": -4},
                 {"at": 59, "subject": [4, 7.5, -15], "size": 22, "az": -6, "el": 2, "dur": 40}],
     [], creep=0.0, **IN(type="xfade", frames=10),
     overlays=[TITLE(57, 65, "NEW COACH. NEW SIGNINGS.\nNEW HOPE.", y=0.16)])

# ============================== THE OPPONENTS (65-96) ==============================
# 8 "Their opponents? Ten elite blind footballers." - the blind team walks out toward the camera, eyeshades on, low
#   angle tracking; the captain at the front
bwalk = [A(n, [-3.0 + (i % 4) * 1.6, 30.0 - (i // 4) * 1.6], 0, expr="determined",
           do=[act(65, move={"to": [-3.0 + (i % 4) * 1.6, 34.5 - (i // 4) * 1.6], "dur": 4.0, "gait": "walk", "face": 0})]) for i, n in enumerate(BLIND)]
shot(65, PEN(), [{"subject": "b2", "size": "MS", "az": 4, "el": -10, "track": True},
                 {"at": 67, "subject": [-0.6, 1.2, 33.6], "size": 6.0, "az": 10, "el": -4, "dur": 30}],
     bwalk, creep=0.0025, **IN(type="wipe", dir="left", frames=10, color=BFC))
# 9 "In blind football, they track a rattling ball and live off shouted instructions." - ball close-up (it rattles),
#   cut to a player hand-to-ear, then a team-mate shouting
shot(71, PEN(), [{"subject": "b7", "size": "MS", "az": 30, "el": 2},
                 {"at": 76, "subject": [0.6, 0.2, 31.6], "size": 0.9, "az": 16, "el": 10, "cut": True},
                 {"at": 80, "subject": "b3", "size": "MCU", "az": -26, "el": -2, "cut": True},
                 {"at": 82, "subject": "b5", "size": "MCU", "az": 28, "el": -4, "cut": True}],
     [A("b7", [0, 31.0], 0, expr="determined", pose="cheek"), A("b3", [-1.4, 31.4], 20, expr="neutral", pose="cheek", look=0.6),
      A("b5", [1.6, 31.6], -30, expr="angry", pose="point", pointDir=-1, talk=[[82, 83]], fx="exclaim")],
     ball={"at": [0.6, 31.6], "flecks": False}, creep=0.0035, kick=[{"at": 77, "g": 0.35}])
# 10 "Normally the crowd stays quiet so they can hear." - slow drift across a hushed stand
shot(84, PEN(), [{"subject": [-41.5, 6.0, 10], "size": 14, "az": 80, "el": -2},
                 {"at": 88, "subject": [-41.5, 6.0, 20], "size": 12, "az": 74, "el": -2, "dur": 60}],
     [], creep=0.0, **IN(type="xfade", frames=10))
# 11 "Unfortunately..." - the blind captain, nervous, alone in silence; slow creep
shot(93, PEN(), [{"subject": "b2", "size": "MCU", "az": 6, "el": 0}],
     [A("b2", [0, 34], 0, expr="nervous", fx="sweat")], creep=0.0045)
# 12 "this is Anfield." - flash to the Kop exploding; huge title
shot(94, PEN(), [{"subject": [0, 6.5, -13], "size": 24, "az": 0, "el": -8},
                 {"at": 96, "subject": [0, 7.5, -13], "size": 18, "az": 0, "el": -6, "dur": 24}],
     [], creep=0.0, **IN(type="flash", frames=5),
     overlays=[{"type": "stamp", "at": 96, "until": 97, "text": "THIS IS\nANFIELD", "y": 0.22, "size": 120, "rot": -5}])

# ============================== KICK-OFF (97-121) ==============================
# geography for the first half: Liverpool attack the goal (face 180)
POS_L = {"barcola": [-11, 24], "wirtz": [1.5, 27], "isak": [0.5, 21], "szobo": [-3, 31], "jacquet": [-4, 44], "araujo": [4, 44], "munoz": [13, 38]}
POS_B = {"b1": [-9, 15], "b2": [-3.2, 12.8], "b3": [3.2, 12.8], "b4": [9, 15], "b5": [-5, 20], "b6": [5, 20], "b7": [0, 24.5], "b8": [-1, 33]}
def team_l(skip=(), **over): return [A(n, p, 180, expr="smug") for n, p in POS_L.items() if n not in skip]
def team_b(skip=(), face=0, **k): return [A(n, p, face, expr="determined", **k) for n, p in POS_B.items() if n not in skip]
KO = [{"at": 97, "to": [-10.4, 0.11, 24.6], "dur": 22, "arc": 0.05}]  # Szoboszlai's kick-off ball out to Barcola
BALL1 = {"at": [-3, 30.2], "kicks": KO, "flecks": False}
# 13 "Kick-off. Barcola receives." - whistle; behind Szoboszlai looking at the goal + Kop, chase the pass to Barcola
shot(97, PEN(SET("00:00")), [{"subject": "szobo", "size": "MS", "az": 60, "el": 8},
                             {"at": {"w": 97, "o": 4}, "subject": "ball", "size": 5.0, "az": 20, "el": 12, "dur": 22, "ease": "glide", "track": True},
                             {"at": 99, "subject": "barcola", "size": "MS", "az": 28, "el": 4, "dur": 20}],
     team_l(skip=["szobo"]) + [A("szobo", [-2.56, 30.53], 233, expr="determined", do=[act({"w": 97, "o": -5}, kick={"dur": 10})])] + team_b(),
     ball=BALL1, creep=0.002, **IN(type="cut"),
     overlays=[TV(97, 100, "00:00")])
# 14 "The entire Kop starts You'll Never Walk Alone." - the Kop on its feet, singing; scarves up; crane
shot(100, PEN(SET("00:04")), [{"subject": [3, 7.5, -14], "size": 14, "az": -8, "el": 2},
                              {"at": 104, "subject": [0, 8.5, -15], "size": 24, "az": 4, "el": 6, "dur": 50}],
     [], creep=0.0, **IN(type="xfade", frames=8))
# 15 "Every single blind defender turns toward the sound like a sonar system just activated." - high wide over the
#    defence; on "turns" every eyeshade snaps toward Barcola in a ripple; push in on "sonar"
SONAR = []
for i, n in enumerate(BLIND):
    p = POS_B[n]; bx, bz = POS_L["barcola"]
    import math
    f = round(math.degrees(math.atan2(bx - p[0], bz - p[1])))
    SONAR.append(A(n, p, [0, 40, -50, 120, -100, 160, 70, -140][i], expr="neutral",
                   do=[act({"w": 112, "o": i * 2}, turn=f, expr="determined", fx="exclaim", hop=True)]))
shot(108, PEN(SET("00:06")), [{"subject": [-1, 1.0, 18], "size": 20, "az": 28, "el": 28},
                              {"at": 116, "subject": [-4, 1.0, 18], "size": 12, "az": 22, "el": 18, "dur": 40}],
     SONAR + [A("barcola", POS_L["barcola"], 180, expr="smug", pose="hips")] + team_l(skip=["barcola"]),
     ball={"at": [-10.4, 24.6], "flecks": False}, creep=0.0, punch=[118], **IN(type="whip", dir="left", frames=6),
     overlays=[TITLE(116, 122, "70,000-PERSON RADAR\nACTIVATED", y=0.17)])

# ============================== THE MATCH (122-175) ==============================
# 16 "Barcola tries to use his pace." - tracking MLS, he bursts down the wing with the ball
_BMOVE, _BK, _BF, _BEND = dribble(46.05, [-10.4, 25.2], [-9.7, 18.4], 1.4, touches=3)
B_RUN = {"at": [-10.38, 24.6], "flecks": False,
         "kicks": _BK + [{"at": {"w": 128, "o": 6}, "to": [-17.0, 0.11, 22.0], "dur": 16}]}
shot(122, PEN(SET("06:12")), [{"subject": "barcola", "size": "MLS", "az": 35, "el": 6, "track": True},
                              {"at": 126, "subject": "barcola", "size": "MLS", "az": 18, "el": 8, "dur": 20, "track": True}],
     [A("barcola", [-10.4, 25.2], _BF, expr="determined", do=[_BMOVE])] +
     [A(n, POS_B[n], 0, expr="determined") for n in ("b1", "b5", "b2")],
     ball=B_RUN, creep=0.002, **IN(type="cut"),
     overlays=[TV(122, 128, "06:12")])
# 17 "The boos and singing follow him like a heat-seeking missile." - high wide: three blind defenders converge on him
#    from all sides, the ball squirts away; the Kop jeers
shot(128, PEN(SET("06:15")), [{"subject": [-9.5, 1.0, 18.5], "size": 9, "az": 30, "el": 30},
                              {"at": 134, "subject": [-9.6, 1.0, 18.4], "size": 6, "az": 18, "el": 22, "dur": 30}],
     [A("barcola", [-9.7, 18.4], 180, expr="shocked", do=[act(133, expr="scared", fx="sweat")]),
      A("b1", [-15, 16], 90, expr="determined", do=[act(129, move={"to": [-11.0, 17.6], "dur": 1.1, "gait": "run"})]),
      A("b5", [-6, 22], -120, expr="determined", do=[act(130, move={"to": [-8.8, 19.6], "dur": 1.0, "gait": "run"})]),
      A("b2", [-5, 13], -45, expr="determined", do=[act(131, move={"to": [-8.6, 17.2], "dur": 1.0, "gait": "run"})])],
     ball=B_RUN, creep=0.0, punch=[136], **IN(type="xfade", frames=8))
# 18 "Wirtz drops into the pocket - the noise pinpoints him." - Wirtz drops off the striker; two defenders arrive on
#    "pinpoints"; an arrow marks him
shot(138, PEN(SET("19:40")), [{"subject": "wirtz", "size": "MS", "az": -30, "el": 6, "track": True},
                              {"at": 145, "subject": "wirtz", "size": "MLS", "az": -18, "el": 14, "dur": 18, "track": True}],
     [A("wirtz", [2.0, 21.0], 180, expr="smug",
        do=[act(138, move={"to": [1.4, 24.6], "dur": 1.0, "gait": "walk", "face": 10}), act(146, expr="shocked")]),
      A("b6", [6.5, 19.0], -40, expr="determined", do=[act({"w": 145, "o": -6}, move={"to": [2.4, 23.8], "dur": 0.6, "gait": "run"})]),
      A("b7", [5.2, 26.8], -110, expr="determined", do=[act({"w": 145, "o": -4}, move={"to": [2.4, 25.3], "dur": 0.6, "gait": "run"})]),
      A("isak", [0.5, 16], 180, expr="smug")],
     creep=0.0025, **IN(type="whip", dir="right", frames=6),
     overlays=[{"type": "arrow", "at": 143, "until": 147, "text": "⬇", "x": 0.5, "y": 0.33, "size": 100}])
# 19 "Isak makes a run - the Kop screams and the blind centre-backs are already there." - behind Isak, looking at the
#    goal and the screaming Kop; he sprints in behind... and the two centre-backs are simply standing there
shot(147, PEN(SET("27:03", cheer=CHEER)), [{"subject": "isak", "size": "MS", "az": 6, "el": 6, "track": True},
                                            {"at": 151, "subject": [0.4, 1.3, 13.5], "size": 6.0, "az": 4, "el": 8, "dur": 24, "track": True},
                                            {"at": 159, "subject": "isak", "size": "MCU", "az": -30, "el": 0, "cut": True}],
     [A("isak", [0.6, 22], 180, expr="determined",
        do=[act(148, move={"to": [0.4, 14.4], "dur": 1.4, "gait": "run", "face": 180}), act(156, expr="shocked", fx="exclaim")]),
      A("b2", [-0.5, 12.9], 0, expr="smug", pose="cross"), A("b3", [1.3, 12.9], 0, expr="smug", pose="hips"),
      A("bk", [0, 0.6], 0, pose="keeper", expr="neutral")],
     creep=0.002, kick=[{"at": 156, "g": 0.6}], **IN(type="cut"))
# 20 "Iraola is on the touchline screaming tactical instructions..." - CU, angry, pointing, mouth going
shot(161, PEN(SET("31:22")), [{"subject": "iraola", "size": "MCU", "az": 58, "el": -4},
                              {"at": 166, "subject": "iraola", "size": "MCU", "az": 74, "el": -10, "dur": 24}],
     [A("iraola", [-31, 20], 90, expr="angry", pose="point", fx="anger", talk=[[161, 168]])],
     creep=0.004, kick=[{"at": 166, "g": 0.4}], **IN(type="whip", dir="left", frames=6))
# 21 "the blind players can hear those too." - the blind defence all turns to the touchline, nods, and shifts across
shot(169, PEN(SET("31:25")), [{"subject": [-8, 1.0, 16], "size": 13, "az": 54, "el": 16},
                              {"at": 172, "subject": [-10, 1.0, 15], "size": 9, "az": 60, "el": 12, "dur": 28}],
     [A("iraola", [-31, 20], 90, expr="angry", pose="point", talk=True)] +
     [A(n, POS_B[n], 0, expr="neutral", do=[act({"w": 170, "o": i * 2}, turn=-80, pose="cheek", expr="grin"),
                                              act({"w": 173, "o": i}, move={"to": [POS_B[n][0] - 3, POS_B[n][1]], "dur": 0.8, "gait": "run", "face": -80})])
      for i, n in enumerate(["b1", "b2", "b3", "b4", "b5", "b6"])],
     creep=0.0, **IN(type="xfade", frames=8),
     overlays=[TITLE(170, 176, "EVEN THE MANAGER\nIS HELPING THEM", y=0.17)])

# ============================== HALFTIME STATS (176-198) ==============================
# 22 "Halftime." - flash; the stadium scoreboard + the broadcast bug, 0-0 HT
shot(176, PEN(SET("HT")), [{"subject": [12.0, 14.6, -17.5], "size": 11, "az": -8, "el": 4}], [], creep=0.004,
     **IN(type="flash", frames=5), overlays=[TV(176, 177, "45:00", run=False, y=0.78)])
# 23 "Liverpool: 81% possession. Zero shots on target." - card: Wirtz + Isak shrugging, the numbers stamp in
shot(177, CARD, [{"subject": [0, 1.3, 0], "size": 5.0, "az": 0, "el": 2},
                 {"at": 180, "subject": [0, 1.3, 0], "size": 4.4, "az": -6, "el": 2, "dur": 30}],
     [A("wirtz", [-0.75, 0], 15, expr="worried", pose="shrug"), A("isak", [0.75, 0], -15, expr="sad", pose="shrug", do=[act(181, pose="facepalm")])],
     creep=0.003, **IN(type="whip", dir="right", frames=6),
     overlays=[TV(177, 184, "45:00", run=False, y=0.06, size=0.9),
               {"type": "counter", "at": 178, "until": 180, "from": 0, "to": 81, "text": "{v}%\nPOSSESSION", "y": 0.24, "size": 110, "color": "#ffffff"},
               {"type": "stamp", "at": 180, "until": 184, "text": "0 SHOTS\nON TARGET", "y": 0.24, "size": 96, "color": "#ffd23a", "rot": -4}])
# 24 "The blind team has somehow created three big chances just by listening to the crowd." - card: three blind
#    players with hands at their ears, grinning; the chance counter ticks to 3
shot(184, CARD, [{"subject": [0, 1.3, 0], "size": 5.4, "az": 4, "el": 2},
                 {"at": 193, "subject": [0, 1.3, 0], "size": 4.8, "az": -4, "el": 0, "dur": 30}],
     [A("b5", [-1.15, 0.1], 20, expr="grin", pose="cheek"), A("b7", [0, 0], 0, expr="laugh", pose="cheek", fx="sparkle"),
      A("b6", [1.15, 0.1], -20, expr="grin", pose="cheek")],
     creep=0.003, **IN(type="xfade", frames=8),
     overlays=[TV(184, 199, "45:00", run=False, y=0.06, size=0.9),
               {"type": "counter", "at": 190, "until": 199, "from": 0, "to": 3, "text": "BIG CHANCES: {v}", "y": 0.21, "size": 92, "color": "#ffd23a"}])

# ============================== 90th MINUTE (199-233) ==============================
# 25 "90th minute. Last throw of the dice." - the broadcast bug ticking over 89:59 -> 90:00 on the stadium screen;
#    heartbeat; slow push
shot(199, PEN(SET("90:00")), [{"subject": [12.0, 14.6, -17.5], "size": 12, "az": -10, "el": 4},
                              {"at": 201, "subject": [10.0, 13.0, -17.5], "size": 9, "az": -6, "el": 2, "dur": 40}],
     [], creep=0.0045, **IN(type="whip", dir="left", frames=6),
     overlays=[TV(199, 206, "89:58", y=0.78)])
# ends switched: Liverpool now attack away from this goal; Alisson in it
# 26 "Szoboszlai tries the Hollywood ball." - MS, he wraps a foot round an outrageous long pass; the ball sails off-frame
HOLLY = {"at": [-1.33, 21.88], "flecks": True, "kicks": [{"at": {"t": 72.47}, "to": [-1.33, 0.11, 21.88], "dur": 12, "arc": 0.75},
    {"at": {"t": 72.9}, "to": [-1.33, 0.11, 21.88], "dur": 12, "arc": 0.6}, {"at": 209, "to": [9.0, 7.0, 40.0], "dur": 26, "arc": 0.55, "curve": 0.3}]}
shot(206, PEN(SET("90:04")), [{"subject": "szobo", "size": "MLS", "az": 235, "el": 6},
                              {"at": 209, "subject": "ball", "size": 7.0, "az": 215, "el": 8, "dur": 22, "ease": "glide", "track": True}],
     [A("szobo", [-1.6, 21.4], 30, expr="smug", do=[act({"t": 72.47 - 4 / 30}, kick={"dur": 7}), act({"t": 72.9 - 4 / 30}, kick={"dur": 7}), act({"w": 209, "o": -5}, kick={"dur": 10}), act(210, expr="grin")]),
      A("b8", [3, 28], 200, expr="determined")],
     ball=HOLLY, creep=0.002, **IN(type="cut"))
# 27 "The crowd groans in perfect unison." - the side stand deflates (no cheer), slow sinking crane
shot(211, PEN(SET("90:06", cheer=[])), [{"subject": [41.5, 7.0, 18], "size": 14, "az": -76, "el": -4},
                                         {"at": 213, "subject": [41.5, 5.0, 22], "size": 12, "az": -70, "el": 6, "dur": 50}],
     [], creep=0.0, **IN(type="xfade", frames=8))
# 28 "The blind midfielder intercepts, drives forward, and chips Alisson..." - b7 reads the ball by ear, takes it down,
#    drives at goal; behind him toward the Kop; Alisson charges out screaming; the chip loops over him into the net
_CMOVE, _CK, _CF, _CEND = dribble(77.5, [5.6, 29.6], [2.4, 20.4], 1.35, touches=3)
CHIP = {"at": [9.0, 40.0], "flecks": True,
        "kicks": [{"at": {"w": 217, "o": -16}, "to": [5.39, 0.11, 29.04], "dur": 16, "arc": 0.25}] + _CK +
                 [{"at": 224, "to": [0.6, 2.05, -0.1], "dur": 44, "arc": 1.25, "curve": 0.05, "net": True}]}
ALI = lambda: A("alisson", [0, 0.6], 0, pose="keeper", expr="determined",
                do=[act(222, move={"to": [1.6, 12.6], "dur": 1.0, "gait": "run", "face": 0}, expr="angry", talk=True),
                    act({"w": 224, "o": 10}, pose="arms_up", expr="shocked")])
B7 = lambda: A("b7", [5.6, 29.6], 200, expr="determined", pose="cheek",
               do=[act({"t": 77.3}, pose="stand", expr="determined"), _CMOVE,
                   act({"t": 78.9}, turn=185),
                   act({"w": 224, "o": -5}, kick={"dur": 10}), act({"w": 224, "o": 12}, expr="smug")])
shot(217, PEN(SET("90:09", cheer=[])), [{"subject": "b7", "size": "MS", "az": 35, "el": 4, "track": True},
                                         {"at": {"w": 220, "o": 2}, "subject": "b7", "size": "MLS", "az": 16, "el": 8, "dur": 30, "ease": "glide", "track": True},
                                         {"at": 224, "subject": "ball", "size": 7.0, "az": 4, "el": 14, "dur": 26, "ease": "glide", "track": True}],
     [B7(), ALI(), A("szobo", [-2, 30], 180, expr="shocked"), A("araujo", [-3.5, 27], 160, expr="shocked",
        do=[act(221, move={"to": [0.4, 22.4], "dur": 1.0, "gait": "run", "face": 170})])],
     ball=CHIP, creep=0.002, kick=[{"at": 220, "g": 0.4}], **IN(type="whip", dir="right", frames=6),
     overlays=[{"type": "stamp", "at": {"w": 225, "o": 12}, "until": 227, "text": "GOAL.", "y": 0.22, "size": 150, "rot": -6}])
# 29 "because he heard the keeper charging and screaming." - REPLAY: low CU of Alisson charging out, mouth wide, and
#    b7 with a hand at his ear
shot(226, PEN(SET("90:10", cheer=[])), [{"subject": "alisson", "size": "MCU", "az": 20, "el": -8, "track": True},
                                         {"at": 230, "subject": "b7", "size": "MCU", "az": -150, "el": -4, "cut": True}],
     [A("alisson", [0.4, 6.0], 10, expr="angry", talk=True, do=[act(226, move={"to": [1.4, 11.6], "dur": 1.6, "gait": "run", "face": 10})]),
      A("b7", [2.2, 20.0], 195, expr="smug", pose="cheek")],
     creep=0.003, **IN(type="dip", frames=8, color="#ffffff"),
     overlays=[{"type": "label", "at": 226, "until": 234, "text": "REPLAY", "x": 0.18, "y": 0.06, "size": 40, "color": "#ffd23a"},
               {"type": "title", "at": 230, "until": 234, "text": "GOAL. BLIND FOOTBALL CLUB.", "y": 0.17, "size": 54}])

# ============================== FULL TIME (234-282) ==============================
# 30 "Final score: Liverpool 0, Blind Football Club one." - stadium scoreboard flips 0-1 + the broadcast bug
shot(234, PEN(SET_FT), [{"subject": [12.0, 14.6, -17.5], "size": 11, "az": -8, "el": 4},
                        {"at": 238, "subject": [12.0, 14.4, -17.5], "size": 8.5, "az": -4, "el": 3, "dur": 26}],
     [], creep=0.004, punch=[238], **IN(type="flash", frames=5),
     overlays=[TV(234, 242, "90:00", scores=((0, 0, 0), (fr(238, 2) - fr(234), 0, 1)), run=False, y=0.78)])
# 31 "Two hundred million pounds of new signings." - the signings on the turf, heads in hands; the counter
shot(242, PEN(SET("FT", ((0, 0, 1),), cheer=[])), [{"subject": [-0.2, 1.1, 24.0], "size": 9.5, "az": 8, "el": 10},
                                                  {"at": 246, "subject": [-0.2, 1.1, 24.0], "size": 8.5, "az": -4, "el": 14, "dur": 30}],
     [A("barcola", [-2.4, 24.3], 20, expr="cry", pose="hands_head"), A("wirtz", [-0.9, 23.6], -10, expr="sad", pose="hands_head"),
      A("isak", [0.6, 24.4], 10, expr="sad", pose="facepalm"), A("szobo", [2.0, 23.8], -20, expr="cry", pose="hands_head")],
     creep=0.002, **IN(type="xfade", frames=8),
     overlays=[{"type": "counter", "at": 242, "until": 249, "from": 0, "to": 200, "text": "£{v}M", "y": 0.2, "size": 140, "color": "#ffd23a"}])
# 32 "A new high-press coach." - Iraola, facepalm, sweating
shot(249, PEN(SET("FT", ((0, 0, 1),), cheer=[])), [{"subject": "iraola", "size": "MS", "az": 52, "el": 2}],
     [A("iraola", [-31, 22], 90, expr="sad", pose="facepalm", fx="sweat")], creep=0.0045, **IN(type="whip", dir="left", frames=6))
# 33 "The most famous atmosphere in world football..." - wide crane over the hushed Kop
shot(253, PEN(SET("FT", ((0, 0, 1),), cheer=[])), [{"subject": [0, 6.0, -14], "size": 20, "az": 6, "el": -8},
                                                  {"at": 256, "subject": [0, 8.0, -14], "size": 30, "az": -4, "el": 4, "dur": 60}],
     [], creep=0.0, **IN(type="xfade", frames=10))
# 34 "and they just got beaten by ten lads who can't even see the ball." - the blind team celebrating toward camera
shot(260, PEN(SET("FT", ((0, 0, 1),), cheer=[])), [{"subject": "b7", "size": "MLS", "az": 6, "el": -8, "track": True, "orbit": 8},
                                                  {"at": 268, "subject": [0, 1.2, 15.0], "size": 6.5, "az": -6, "el": -4, "dur": 30}],
     [A("b7", [0, 15.0], 0, expr="laugh", pose="celebrate", hop=True),
      A("b2", [-1.6, 14.0], 15, expr="laugh", pose="arms_up", do=[act(263, hop=True)]),
      A("b5", [1.6, 14.2], -15, expr="grin", pose="celebrate", do=[act(265, hop=True)]),
      A("b3", [-3.0, 13.4], 20, expr="laugh", pose="clap"), A("b6", [3.0, 13.4], -20, expr="laugh", pose="arms_up")],
     creep=0.002, punch=[271], **IN(type="zoom", frames=7))
# 35 "The Anfield factor didn't intimidate them." - the captain, smug, hand to ear toward the Kop
shot(274, PEN(SET("FT", ((0, 0, 1),), cheer=[])), [{"subject": "b2", "size": "MCU", "az": -24, "el": -10}],
     [A("b2", [0, 14], -10, expr="smug", pose="cheek")], creep=0.004, **IN(type="whip", dir="right", frames=6))
# 36 "It coached them." - the blind team bows to the Kop; end card
shot(280, PEN(SET("FT", ((0, 0, 1),), cheer=[])), [{"subject": [0, 1.4, 10.0], "size": 9, "az": 0, "el": 4},
                                                  {"at": 282, "subject": [0, 2.0, 8.0], "size": 14, "az": 0, "el": 10, "dur": 60}],
     [A(n, [-4.2 + i * 1.2, 10.0], 180, expr="grin", pose="bow") for i, n in enumerate(BLIND)],
     creep=0.0, **IN(type="flash", frames=5),
     overlays=[{"type": "stamp", "at": 281, "until": {"t": 100.1}, "text": "LIVERPOOL 0-1 BLIND FC", "y": 0.16, "size": 78, "rot": -3},
               {"type": "title", "at": {"w": 282, "o": 12}, "until": {"t": 100.1}, "text": "THE ATMOSPHERE DID TOO MUCH", "y": 0.27, "size": 50},
               {"type": "title", "at": {"t": 98.2}, "until": {"t": 100.1}, "text": "WOULD YOUR TEAM\nBEAT THEM? COMMENT", "y": 0.42, "size": 56}])

# kicks and keys need explicit "in" defaults; drop {"type": "cut"} (it's the default)
for s in shots:
    if s.get("in", {}).get("type") == "cut": s.pop("in")

words = [{"w": w["w"], "s": w["s"], "e": w["e"]} for w in W]
film = {"title": "Could Liverpool beat 10 blind players?", "fps": FPS, "width": 1080, "height": 1920,
        "words": words, "tail": 2.4, "cast": cast, "shots": shots,
        "captions": {"mode": "groups", "y": 0.69, "size": 66, "maxWords": 2,
                     "highlight": ["ten", "10", "81%", "0", "zero", "three", "90th", "one", "anfield", "anfield?", "anfield.", "kop", "goal"]},
        "finish": {"grain": 0.06, "vignette": 0.4},
        "audio": "film/mix.wav",
        "sound": {
          "music": [{"cue": "build", "from": {"t": 0}, "to": {"w": 17, "o": -1}, "gain": -26, "hits": [5, 11, 16], "fout": 0.1},
                    {"cue": "light", "from": 17, "to": {"w": 46, "o": -1}, "gain": -27, "fin": 0.2, "fout": 0.1},
                    {"cue": "warm", "from": 46, "to": {"w": 65, "o": -1}, "gain": -26, "fin": 0.3, "fout": 0.2},
                    {"cue": "tension", "from": 65, "to": {"w": 93, "o": -1}, "gain": -27, "fin": 0.3, "fout": 0.05, "tail": 0.05},
                    {"cue": "sting", "from": 96, "to": 97, "gain": -22, "tail": 1.0, "fout": 0.8},
                    {"cue": "light", "from": 122, "to": {"w": 176, "o": -1}, "gain": -28, "fin": 0.4, "fout": 0.1},
                    {"cue": "light", "from": 177, "to": {"w": 199, "o": -1}, "gain": -27, "fin": 0.2, "fout": 0.2},
                    {"cue": "tension", "from": 199, "to": {"w": 224, "o": 8}, "gain": -26, "hits": [206, 217, 221], "fin": 0.2, "fout": 0.05, "tail": 0.05},
                    {"cue": "sting", "from": {"w": 225, "o": 12}, "to": 226, "gain": -21, "tail": 1.2, "fout": 1.0},
                    {"cue": "warm", "from": 242, "to": "end", "gain": -27, "fin": 0.6, "fout": 1.6}],
          "amb": [{"name": "stadium", "from": {"t": 0}, "to": {"w": 84, "o": -1}, "gain": -27, "fin": 0.3, "fout": 0.3, "excite": 0.5},
                  {"name": "stadium", "from": 84, "to": {"w": 94, "o": -2}, "gain": -40, "fin": 0.3, "fout": 0.05, "excite": 0.0},
                  {"name": "stadium", "from": 94, "to": {"w": 211, "o": -1}, "gain": -25, "fin": 0.05, "fout": 0.4, "excite": 0.85},
                  {"name": "stadium", "from": 211, "to": {"w": 225, "o": 10}, "gain": -30, "fin": 0.3, "fout": 0.1, "excite": 0.2},
                  {"name": "stadium", "from": {"w": 225, "o": 10}, "to": "end", "gain": -36, "fin": 0.5, "fout": 1.5, "excite": 0.0}],
          "sfx": [{"at": {"t": 0.05}, "name": "roar", "gain": -24, "args": {"dur": 4.0, "peak": 0.7}},
                  {"at": 14, "name": "riser", "gain": -26, "args": {"dur": 1.2}},
                  {"at": 24, "name": "ding", "gain": -24},
                  {"at": 77, "name": "tick", "gain": -20}, {"at": 77, "name": "tick", "gain": -22, "o": 0.09}, {"at": 77, "name": "tick", "gain": -20, "o": 0.2},
                  {"at": 78, "name": "tick", "gain": -22, "o": 0.05}, {"at": 78, "name": "tick", "gain": -21, "o": 0.16},
                  {"at": 93, "name": "heartbeat", "gain": -22, "args": {"beats": 2, "bpm": 70}},
                  {"at": 96, "name": "roar", "gain": -16, "args": {"dur": 5.0, "peak": 1.0, "seed": 51}},
                  {"at": 96, "name": "boom", "gain": -20},
                  {"at": 97, "name": "whistle", "gain": -18, "args": {"blasts": 1}},
                  {"at": {"w": 97, "o": 0}, "name": "ball_kick", "gain": -22, "args": {"hard": 0.4}},
                  {"at": 100, "name": "crowd", "gain": -22, "args": {"dur": 8.0, "voices": 40, "excite": 0.9}},
                  {"at": 112, "name": "whoosh", "gain": -24, "args": {"dur": 0.5}},
                  {"at": 118, "name": "pop", "gain": -22},
                  {"at": 122, "name": "ball_kick", "gain": -24, "args": {"hard": 0.3}},
                  {"at": 125, "name": "ball_kick", "gain": -24, "args": {"hard": 0.3}},
                  {"at": 129, "name": "murmur_rise", "gain": -20, "args": {"dur": 3.0}},
                  {"at": 136, "name": "whoosh", "gain": -22},
                  {"at": {"w": 145, "o": 0}, "name": "impact", "gain": -24},
                  {"at": 152, "name": "roar", "gain": -20, "args": {"dur": 3.0, "seed": 47, "peak": 0.8}},
                  {"at": 156, "name": "impact", "gain": -20},
                  {"at": 176, "name": "whistle", "gain": -18, "args": {"blasts": 2}},
                  {"at": 180, "name": "boom", "gain": -24},
                  {"at": 190, "name": "ding", "gain": -24},
                  {"at": 199, "name": "heartbeat", "gain": -21, "args": {"beats": 5, "bpm": 84}},
                  {"at": 209, "name": "ball_kick", "gain": -18}, {"at": {"t": 72.47}, "name": "ball_kick", "gain": -28, "args": {"hard": 0.2}}, {"at": {"t": 72.9}, "name": "ball_kick", "gain": -28, "args": {"hard": 0.2}},
                  {"at": 209, "name": "whoosh", "gain": -24, "o": 0.1, "args": {"dur": 0.7}},
                  {"at": 213, "name": "gasp", "gain": -18, "args": {"people": 30}},
                  {"at": 221, "name": "ball_kick", "gain": -24, "args": {"hard": 0.3}},
                  {"at": 222, "name": "ball_kick", "gain": -24, "args": {"hard": 0.3}},
                  {"at": 224, "name": "ball_kick", "gain": -18, "args": {"hard": 0.6}},
                  {"at": 224, "name": "net_swish", "gain": -18, "o": 1.45},
                  {"at": {"w": 225, "o": 12}, "name": "gasp", "gain": -16, "args": {"people": 40, "seed": 61}},
                  {"at": 237, "name": "whistle", "gain": -20, "o": -0.4, "args": {"blasts": 3}},
                  {"at": 238, "name": "boom", "gain": -22},
                  {"at": 263, "name": "crowd", "gain": -30, "args": {"dur": 3.0, "voices": 10, "excite": 0.8, "seed": 70}},
                  {"at": 281, "name": "boom", "gain": -20}]}}
out = os.path.join(HERE, "../../engine/public/film/film.json")
json.dump(film, open(out, "w"), indent=1)
print("shots", len(shots), "->", os.path.normpath(out), " frames", round((W[-1]["e"] + film["tail"]) * FPS))
