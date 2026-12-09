#!/usr/bin/env python3
"""Carlos Kaiser: "The Greatest Con Artist in Football" (~61 s, seamless loop). Brazilian stadium at night.
Real club COLOURS and kit patterns with ORIGINAL badges (no crests); fictional ad brands; @footballese branding.
Anchors are word indices into build/words.json; frames = round(s * 30) - 2.

Penalty-set geography: goal at z = 0 facing +z, back stand z < -6.6, side stands at x = +-41.5 (boards at x = +-38).
The bench / touchline is on the LEFT side: x = -35, z ~ 22. Camera az 90 = from the pitch looking at the left stand."""
import json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE); sys.path.insert(0, os.path.join(HERE, "..", "lib"))
from kits import KITS, player
from football import dribble, tackle_slide
W = json.load(open(os.path.join(HERE, "build/words.json")))
FPS = 30
fr = lambda i, o=0: max(0, round(W[i]["s"] * FPS) - 2 + o)
END = W[-1]["e"]

def A(id, at, face=0, **k): return {"id": id, "at": at, "face": face, **k}
def act(at, **k): return {"at": at, **k}
KAISER_LOOK = dict(skin="#d9a37a", hair="curly", hc="#1a1311", mustache="#1a1311", socks=None, boots="#f4f4f4", height=1.78)
def kaiser(club, socks):
    return player(club, KAISER_LOOK["skin"], "curly", "#1a1311", "10", "KAISER", mustache="#1a1311", socks=socks, boots="#f4f4f4", height=1.78)
cast = {
  "kaiser":   kaiser("bangu", "#d0182c"),
  "kaiser_bf": kaiser("botafogo", "#141414"),
  "kaiser_fl": kaiser("flamengo", "#141414"),
  "kaiser_tr": {**kaiser("bangu", "#d0182c"), "number": "10"},
  "coach":    {"skin": "#c99673", "hair": "balding", "hairColor": "#6a6a6a", "outfit": "suit", "color": "#2a2f3a", "color2": "#ffffff", "tie": "#d0182c", "brows": True, "mustache": "#6a6a6a", "build": "stout", "height": 1.74},
  "owner":    {"skin": "#e0b08a", "hair": "slick", "hairColor": "#141414", "outfit": "suit", "color": "#f4f1ea", "color2": "#d0182c", "tie": "#d0182c", "brows": True, "mustache": "#141414", "glasses": True, "build": "stout", "height": 1.72},
  "ref":      {"skin": "#a8714f", "hair": "buzz", "hairColor": "#141010", "outfit": "jersey", "color": "#141414", "color2": "#f7d117", "shorts": "#141414", "socks": "#141414", "brows": True},
  "fan":      {"skin": "#8a5a3c", "hair": "short", "hairColor": "#141010", "outfit": "tshirt", "color": "#141414", "color2": "#f4f4f4", "stripes": True, "brows": True, "beard": "#141010"},
  "kid":      {**player("bangu", "#7a5034", "buzz", "#141010", "23", "JUNIOR", socks="#d0182c"), "build": "kid", "height": 1.45},
  "mate1":    player("bangu", "#5c3a28", "afro", "#141010", "4", "SILVA", socks="#d0182c"),
  "mate2":    player("bangu", "#f0c4a0", "short", "#7a5a3a", "8", "RICARDO", socks="#d0182c"),
  "romario":  player("brazil", "#6b4430", "buzz", "#141010", "11", "ROMÁRIO", socks="#f4f4f4", boots="#141414", height=1.67),
  "bebeto":   player("brazil", "#5c3a28", "short", "#141010", "7", "BEBETO", socks="#f4f4f4", boots="#141414", height=1.77),
}

# ---------------- the Brazilian stadium (Bangu at home, losing 0-2 late on)
CHEER = [[0, fr(13)], [fr(19), fr(31, 10)], [fr(145), fr(155)]]
BOARDS = ["@FOOTBALLESE", "AÇAÍ BOM", "SAMBA TEL", "@FOOTBALLESE", "CARIOCA AIR", "PRAIA COLA", "RIO BANCO"]
BANNERS = [["TORCIDA", "#d0182c", "#ffffff"], ["@FOOTBALLESE", "#111118", "#ffd23a"], ["RAÇA!", "#ffffff", "#d0182c"]]
def SET(clock="78:12", scores=((0, 0, 2),), cheer=CHEER):
    return {"home": "BANGU", "away": "VISITANTE", "title": "@FOOTBALLESE", "sub": "CAMPEONATO CARIOCA", "clock": clock,
            "scores": [list(x) for x in scores], "cheer": cheer, "fansA": ["#d0182c", "#f4f4f4"], "fansB": ["#141414", "#f4f4f4"],
            "boards": BOARDS, "banners": BANNERS}
PEN = lambda opts=None: {"name": "penalty", "opts": opts or SET()}
CARD = lambda color="#e9e2cf": {"name": "card", "opts": {"color": color}}
ROOM = {"name": "side_room", "opts": {"doorSign": "DRESSING\nROOM", "doorSub": "BANGU", "tray": "KIT", "wall": "#d9d2c3", "floor": "#9aa3ad", "floor2": "#8a939d"}}
OFFICE = {"name": "boss_office", "opts": {}}
FIELD = {"name": "field", "opts": {}}
IN = lambda **k: {"in": k}
TITLE = lambda at, until, text, y=0.17, size=58, color=None: {"type": "title", "at": at, "until": until, "text": text, "y": y, "size": size, **({"color": color} if color else {})}
STAMP = lambda at, until, text, y=0.2, size=130, rot=-6, color=None: {"type": "stamp", "at": at, "until": until, "text": text, "y": y, "size": size, "rot": rot, **({"color": color} if color else {})}
LABEL = lambda at, until, text, x=0.5, y=0.3, size=44, color=None: {"type": "label", "at": at, "until": until, "text": text, "x": x, "y": y, "size": size, **({"color": color} if color else {})}

shots = []
def shot(start, set_, cam, actors, **k):
    s = {"start": start, "set": set_["name"], "cam": cam, "actors": actors, **k}
    if set_.get("opts"): s["setOpts"] = set_["opts"]
    shots.append(s)

# bench geography (shots 1, 25, 29 share it exactly: the loop)
BENCH_K, BENCH_C = [-35.2, 22.0], [-34.7, 22.75]
BENCH_PROPS = []
BENCH_CAM = [{"subject": "kaiser", "size": "MS", "az": 110, "el": 4}]
def bench_cast(point_at=None, k_expr="nervous", k_fx=None, mates=True):
    c = A("coach", BENCH_C, -120, expr="angry", pose="point" if point_at is None else "stand",
          do=[act(point_at, pose="point", expr="angry")] if point_at is not None else [])
    k = A("kaiser", BENCH_K, 60, expr=k_expr, **({"fx": k_fx} if k_fx else {}))
    m = [A("mate1", [-35.7, 20.9], 80, expr="worried", pose="cross"), A("mate2", [-35.6, 23.6], 100, expr="worried", pose="hands_head")] if mates else []
    return [c, k] + m

# ============================== HOOK (0-31) ==============================
# 1 "He was finally told to warm up." - the coach points at Kaiser on the touchline; he stands up, nervous
shot(0, PEN(), BENCH_CAM + [{"at": 3, "subject": "kaiser", "size": "MCU", "az": 104, "el": 2, "dur": 40}],
     bench_cast(k_expr="nervous", k_fx="sweat"), props=BENCH_PROPS, creep=0.003,
     overlays=[TITLE({"t": 0.5}, 6, "THE GREATEST CON\nIN FOOTBALL", y=0.16, size=64)])
# 2 "The crowd were screaming his name." - the left stand on its feet; crane up
shot(7, PEN(), [{"subject": [-41.5, 4.5, 22], "size": 13, "az": 96, "el": 0},
                {"at": 8, "subject": [-41.5, 7.0, 22], "size": 17, "az": 88, "el": 8, "dur": 36}],
     [], creep=0.0, **IN(type="whip", dir="left", frames=6))
# 3 "So he sprinted to the fence," - tracking him to the boards
shot(13, PEN(), [{"subject": "kaiser", "size": "MLS", "az": 135, "el": 6, "track": True}],
     [A("kaiser", BENCH_K, -90, expr="angry", do=[act(14, move={"to": [-37.4, 23.0], "dur": 0.7, "gait": "run", "face": -60})])],
     props=BENCH_PROPS, creep=0.002, **IN(type="cut"))
# 4 "jumped into the stands..." - he hurdles the boards; the camera orbits behind him into the crowd
shot(19, PEN(), [{"subject": [-38.4, 1.4, 23.5], "size": 4.6, "az": 80, "el": 4},
                 {"at": 20, "subject": [-38.9, 1.5, 23.6], "size": 3.8, "az": 72, "el": 4, "dur": 30}],
     [A("kaiser", [-37.4, 23.0], -60, expr="angry", do=[act(19, pose="jump")]),
      A("fan", [-39.8, 24.2], 90, expr="smug", pose="hips")],
     creep=0.002, kick=[{"at": 21, "g": 0.5}])
# 5 "and started a fight with a rival fan." - MCU two-shot in the stand; swing on "fight"
shot(23, PEN(), [{"subject": [-39.5, 1.45, 23.8], "size": 2.6, "az": 100, "el": 2}],
     [A("kaiser", [-39.2, 23.4], -40, expr="angry", fx="anger", do=[act(26, pose="fist")]),
      A("fan", [-39.9, 24.3], 140, expr="smug", pose="hips", do=[act(26, expr="shocked", fx="dizzy", pose="hands_head")])],
     creep=0.0, kick=[{"at": 26, "g": 0.5}], **IN(type="whip", dir="right", frames=6))
# 6 "Red card." - the referee's arm goes up; RED CARD slams in
shot(31, PEN(), [{"subject": "ref", "size": "MCU", "az": 20, "el": -8}],
     [A("ref", [-30.0, 22.0], 70, expr="angry", do=[act(31, pose="raise", item="paper")])],
     creep=0.004, punch=[31], **IN(type="flash", frames=4),
     overlays=[STAMP({"w": 31, "o": 2}, 33, "RED CARD", y=0.22, size=150, color="#ff2a2a")])
# 7 "Before he touched a single ball." - the ball sits alone on the spot, untouched
shot(33, PEN(), [{"subject": [0, 0.15, 11], "size": 1.4, "az": 10, "el": 4},
                 {"at": 34, "subject": [0, 0.12, 11], "size": 1.0, "az": 4, "el": 2, "dur": 40}],
     [], ball={"at": [0, 11], "flecks": False}, creep=0.0, **IN(type="dip", frames=6))

# ============================== THE CON (39-101) ==============================
# 8 "The club owner stormed into the dressing room," - door bursts; he storms in
shot(39, ROOM, [{"subject": "owner", "size": "MLS", "az": -160, "el": 2}, {"at": 41, "subject": "owner", "size": "MS", "az": -165, "el": 0, "dur": 20}],
     [A("owner", [0.42, 0.9], 200, expr="angry", fx="steam", pose="fist")],
     creep=0.002, **IN(type="whip", dir="left", frames=6))
# 9 "ready to rip up his contract." - the contract in his fists
shot(47, ROOM, [{"subject": "owner", "size": "MCU", "az": -50, "el": -6}],
     [A("owner", [0.42, 0.9], -90, expr="angry", fx="steam", pose="hold", item="paper", itemText="CONTRACT")],
     creep=0.004, punch=[49], kick=[{"at": 49, "g": 0.5}])
# 10 "Kaiser dropped to his knees, crying." - low angle, he sinks to his knees
shot(53, ROOM, [{"subject": "kaiser", "size": "MS", "az": 50, "el": -10},
                {"at": 55, "subject": "kaiser", "size": "MCU", "az": 45, "el": -8, "dur": 24}],
     [A("kaiser", [-0.4, 0.9], 90, expr="sad", do=[act(54, pose="beg", expr="cry", fx="tears")]),
      A("owner", [0.42, 0.9], -90, expr="angry", pose="hold", item="paper", itemText="CONTRACT")],
     creep=0.002, **IN(type="dip", frames=6))
# 11 "Boss... those fans called you a thief." - MCU Kaiser, sobbing, talking
shot(59, ROOM, [{"subject": "kaiser", "size": "MCU", "az": 48, "el": -4}],
     [A("kaiser", [-0.4, 0.9], 90, expr="cry", fx="tears", pose="beg", talk=True)], creep=0.004)
# 12 "You're like a father to me." - reverse on the owner: anger melts
shot(66, ROOM, [{"subject": "owner", "size": "MCU", "az": -48, "el": 6}],
     [A("owner", [0.42, 0.9], -90, expr="angry", pose="hold", item="paper", itemText="CONTRACT",
        do=[act(69, expr="sad"), act(70, fx="tears")])], creep=0.004, **IN(type="cut"))
# 13 "I couldn't let them say that." - two-shot; Kaiser peeks at the lens with a 4-frame smirk
shot(72, ROOM, [{"subject": [0, 1.0, 0.9], "size": 2.6, "az": 4, "el": 0},
                {"at": 73, "subject": [-0.15, 1.0, 0.9], "size": 2.4, "az": 14, "el": 2, "dur": 50}],
     [A("kaiser", [-0.4, 0.9], 90, expr="cry", fx="tears", pose="beg", talk=True,
        do=[act({"w": 76, "o": 0}, expr="smug", fx="none", look=0), act({"w": 76, "o": 5}, expr="cry", fx="tears")]),
      A("owner", [0.42, 0.9], -90, expr="sad", fx="tears", pose="hold", item="paper", itemText="CONTRACT")],
     creep=0.0)
# 14 "The owner melted. Hugged him." - the hug
shot(78, ROOM, [{"subject": [0, 1.2, 0.9], "size": 2.6, "az": 0, "el": 4},
                {"at": 81, "subject": [0, 1.2, 0.9], "size": 2.5, "az": 0, "el": 4, "dur": 30}],
     [A("kaiser", [-0.42, 0.9], 90, expr="cry", fx="tears", pose="stand", do=[act(81, pose="arms_up", expr="grin")]),
      A("owner", [0.42, 0.9], -90, expr="love", fx="hearts", do=[act(81, pose="arms_up")])],
     creep=0.0, **IN(type="xfade", frames=6))
# 15 "And the next morning... doubled his wages." - the office; contract slides across; WAGES x2
shot(83, OFFICE, [{"subject": [-0.2, 1.2, 0.05], "size": 3.0, "az": 10, "el": 6},
                  {"at": 87, "subject": [-0.1, 1.25, 0.1], "size": 2.6, "az": 4, "el": 4, "dur": 20}],
     [A("owner", [-0.9, -0.3], 60, expr="smile", pose="present", item="money"),
      A("kaiser", [0.5, 0.4], -110, expr="smug", do=[act(88, expr="grin", fx="sparkle")])],
     creep=0.002, **IN(type="dip", frames=8, color="#ffffff"),
     overlays=[{"type": "counter", "at": 87, "until": 90, "from": 1, "to": 2, "text": "WAGES ×{v}", "y": 0.2, "size": 120, "color": "#3cff7a"}])
# 16 "That's when Carlos Kaiser realised the game wasn't football." - alone on the floodlit pitch
shot(90, PEN(SET(cheer=[])), [{"subject": [0, 1.0, 16], "size": 20, "az": 4, "el": 22},
                              {"at": 92, "subject": [0, 1.2, 16], "size": 8, "az": 0, "el": 8, "dur": 60}],
     [A("kaiser", [0, 16], 180, expr="smug", pose="swagger")], creep=0.0, **IN(type="xfade", frames=8))
# 17 "It was theatre." - spotlight card: the bow
shot(99, CARD("#2a1018"), [{"subject": "kaiser", "size": "MS", "az": 0, "el": 4},
                           {"at": 100, "subject": "kaiser", "size": "MCU", "az": 0, "el": 2, "dur": 30}],
     [A("kaiser", [0, 0], 0, expr="smug", do=[act(100, pose="bow", fx="sparkle")])],
     creep=0.0, punch=[101], **IN(type="zoom", frames=8),
     overlays=[STAMP({"w": 101, "o": 6}, 102, "GENIUS OR FRAUD?", y=0.2, size=90, rot=-4, color="#ffd23a")])

# ============================== THE ACT FOR A DECADE (102-163) ==============================
# 18-20 "For over a decade he pulled the same act at clubs like Botafogo and Flamengo." - kit montage, same swagger
for st_w, en_w, who, kit in [(102, 112, "kaiser", "BANGU"), (112, 115, "kaiser_bf", "BOTAFOGO"), (115, 117, "kaiser_fl", "FLAMENGO")]:
    shot(st_w, PEN(SET(cheer=[[0, 9999]])), [{"subject": who, "size": "MS", "az": 20, "el": 2, "track": True}],
         [A(who, [-1.0, 24], 160, expr="smug", do=[act(st_w, move={"to": [-0.4, 21.6], "dur": 1.6, "gait": "walk", "face": 170})])],
         creep=0.003, **IN(type="whip", dir="right" if st_w % 2 else "left", frames=6),
         overlays=[LABEL({"w": st_w, "o": 2}, en_w, kit, y=0.24, size=52, color="#ffd23a")])
# 21 "Fake hamstring injuries." - training: he sprints... and collapses clutching nothing
_KA, _KK, _KS, _KF, _KE = dribble(W[117]["s"] - 0.6, [-2.0, 6.0], [0.6, 3.2], 0.55)
shot(117, FIELD, [{"subject": "kaiser_tr", "size": "MLS", "az": 40, "el": 6, "track": True}],
     [A("kaiser_tr", [-2.0, 6.0], _KF, expr="determined", do=_KA + [act(118, expr="cry", fx="tears"), act(118, dive={"dir": 1, "dur": 10, "dist": 0.8, "height": 0.2})])],
     ball={"at": [-1.6, 5.6], "kicks": _KK, "flecks": True}, creep=0.002, punch=[118], **IN(type="whip", dir="left", frames=6))
# 22 "Paying youth players to foul him in training so he could limp off." - cash to a kid, the kid's slide, the limp
_TA, _TS = tackle_slide(W[124]["s"], [2.6, 1.6], [0.9, 1.9])
shot(120, FIELD, [{"subject": [0.4, 1.0, 1.8], "size": 3.0, "az": 20, "el": 4},
                  {"at": 124, "subject": [0.4, 1.0, 1.8], "size": 6.0, "az": 30, "el": 8, "dur": 16},
                  {"at": 131, "subject": "kaiser_tr", "size": "MLS", "az": 60, "el": 4, "track": True, "cut": True}],
     [A("kaiser_tr", [0.0, 2.0], 60, expr="smug", pose="present", item="money",
        do=[act(123, pose="stand", item="none"), act({"w": 124, "o": 12}, dive={"dir": -1, "dur": 10, "dist": 0.6, "height": 0.2}, expr="cry", fx="tears"),
            act(131, expr="grin", fx="none", move={"to": [-3.0, 3.5], "dur": 1.6, "gait": "walk", "face": -60})]),
      A("kid", [1.0, 2.2], -110, expr="smile", pose="reach", do=[act(122, move={"to": [2.6, 1.6], "dur": 0.4, "gait": "run", "face": 60}), act({"w": 124, "o": -18}, turn=-100)] + _TA)],
     creep=0.002, kick=[{"at": {"w": 124, "o": 12}, "g": 0.8}],
     overlays=[TITLE({"w": 124, "o": 4}, 132, "TAG THE TEAMMATE WHO'S\nALWAYS \"INJURED\"", y=0.16, size=50)])
# 23 "He even carried a toy mobile phone," - the toy phone, CU
shot(133, ROOM, [{"subject": "kaiser", "size": "MCU", "az": 10, "el": -2}],
     [A("kaiser", [0.3, 0.8], 0, expr="smug", pose="phone", item="phone", talk=True)],
     creep=0.004, punch=[137], **IN(type="whip", dir="right", frames=6),
     overlays=[LABEL({"w": 137, "o": 0}, 140, "TOY PHONE", x=0.5, y=0.26, size=54, color="#ff9a2e")])
# 24 "pretending European giants were calling." - teammates stare in awe
shot(140, ROOM, [{"subject": [0.1, 1.1, 0.9], "size": 2.6, "az": 0, "el": 4},
                 {"at": 142, "subject": [0.1, 1.1, 0.9], "size": 2.3, "az": 16, "el": 4, "dur": 40}],
     [A("kaiser", [0.1, 0.8], 0, expr="smug", pose="phone", item="phone", talk=True),
      A("mate1", [-0.55, 0.35], 110, expr="surprised", fx="exclaim"), A("mate2", [0.7, 0.4], -110, expr="love", fx="sparkle")],
     creep=0.0, **IN(type="cut"))
# 25 "And his best friends? Romario and Bebeto. World Cup winners..." - arms round two legends
shot(145, PEN(SET(cheer=[[0, 9999]])), [{"subject": [0, 1.2, 14], "size": 3.0, "az": 10, "el": 2},
                                        {"at": 152, "subject": [0, 1.25, 14], "size": 2.6, "az": 4, "el": 2, "dur": 30}],
     [A("romario", [-0.62, 14.05], 10, expr="grin", pose="arms_up", item="trophy"), A("kaiser", [0, 14], 0, expr="smug", pose="hips"),
      A("bebeto", [0.62, 14.05], -10, expr="grin", pose="celebrate")],
     creep=0.002, **IN(type="zoom", frames=8),
     overlays=[LABEL({"w": 149, "o": 0}, 152, "ROMÁRIO", x=0.22, y=0.3, size=44, color="#f7d117"),
               LABEL({"w": 151, "o": 0}, 152, "BEBETO", x=0.78, y=0.3, size=44, color="#f7d117")])
# 26 "vouching for a man who never wanted to play." - push into Kaiser: the wink
shot(155, PEN(SET(cheer=[])), [{"subject": "kaiser", "size": "MCU", "az": 6, "el": 0},
                               {"at": 158, "subject": "kaiser", "size": "CU", "az": 0, "el": 0, "dur": 30}],
     [A("kaiser", [0, 14], 0, expr="smug", pose="hips", do=[act(161, expr="grin", fx="sparkle")])],
     creep=0.003, **IN(type="cut"),
     overlays=[{"type": "subscribe", "at": {"w": 155, "o": 2}, "until": 164, "y": 0.13}])

# ============================== THE REVEAL (164-192) ==============================
# 27 "So why did he jump into that crowd?" - back to the bench, the opening frame
shot(164, PEN(), BENCH_CAM + [{"at": 166, "subject": "kaiser", "size": "MCU", "az": 106, "el": 2, "dur": 40}],
     bench_cast(k_expr="nervous"), props=BENCH_PROPS, creep=0.003, **IN(type="dip", frames=6))
# 28 "Because his team was losing two-nil," - the stadium scoreboard: 0-2
shot(172, PEN(), [{"subject": [12.0, 14.6, -17.5], "size": 11, "az": -8, "el": 4},
                  {"at": 175, "subject": [12.0, 14.4, -17.5], "size": 8.5, "az": -4, "el": 3, "dur": 26}],
     [], creep=0.004, punch=[177], **IN(type="whip", dir="right", frames=6))
# 29 "there were no subs left..." - the empty bench, the coach searching
shot(178, PEN(), [{"subject": "coach", "size": "MS", "az": -165, "el": 6}],
     [A("coach", BENCH_C, -150, expr="worried", fx="question", do=[act(180, turn=-60)]), A("kaiser", [-35.6, 19.6], 90, expr="scared", fx="sweat")],
     props=BENCH_PROPS, creep=0.003)
# 30 "and the coach pointed straight at him." - CU the finger...
shot(183, PEN(), [{"subject": "coach", "size": "MCU", "az": 130, "el": -6}],
     [A("coach", BENCH_C, -150, expr="angry", do=[act(186, pose="point", turn=-120)])],
     props=BENCH_PROPS, creep=0.004, punch=[186], kick=[{"at": 186, "g": 0.6}], **IN(type="cut"))
# 31 "You're going in." - Kaiser's face drops
shot(190, PEN(), [{"subject": "kaiser", "size": "CU", "az": 90, "el": 0}],
     [A("kaiser", BENCH_K, 60, expr="scared", fx="sweat", do=[act(191, expr="shocked", fx="exclaim")])],
     props=BENCH_PROPS, creep=0.006, punch=[191], **IN(type="whip", dir="left", frames=5))

# ============================== PAYOFF + LOOP (193-215) ==============================
# 32 "Carlos Kaiser barely played a minute of real football... and still became a legend." - the golden legend card
shot(193, CARD("#3a2a08"), [{"subject": "kaiser", "size": "MS", "az": 0, "el": 2},
                            {"at": 202, "subject": "kaiser", "size": "MCU", "az": 0, "el": 2, "dur": 40}],
     [A("kaiser", [0, 0], 0, expr="proud", pose="arms_up", item="trophy", fx="shine")],
     creep=0.0, **IN(type="flash", frames=5),
     overlays=[{"type": "counter", "at": 196, "until": 202, "from": 0, "to": 1, "text": "MINUTES PLAYED: {v}", "y": 0.18, "size": 70, "color": "#ffd23a"},
               STAMP({"w": 206, "o": 0}, 207, "LEGEND", y=0.2, size=150, rot=-5, color="#ffd23a")])
# 33 "Because the one time they finally made him play-" - EXACTLY the opening frame (seamless loop)
shot(207, PEN(), BENCH_CAM, bench_cast(point_at=212, k_expr="nervous", k_fx="sweat"), props=BENCH_PROPS, creep=0.003, **IN(type="dip", frames=6))

for s in shots:
    if s.get("in", {}).get("type") == "cut": s.pop("in")

words = [{"w": w["w"], "s": w["s"], "e": w["e"]} for w in W]
B = lambda w, o=0: {"w": w, "o": o}
film = {"title": "Carlos Kaiser: the greatest con artist in football", "fps": FPS, "width": 1080, "height": 1920,
        "words": words, "tail": 0.35, "cast": cast, "shots": shots, "brand": {"handle": "@footballese"},
        "captions": {"mode": "groups", "y": 0.69, "size": 66, "maxWords": 2,
                     "highlight": ["red", "card.", "kaiser", "kaiser,", "thief.", "doubled", "wages.", "theatre.", "botafogo", "flamengo.",
                                   "romário", "bebeto.", "two-nil,", "legend.", "fake", "toy", "father"]},
        "finish": {"grain": 0.06, "vignette": 0.38},
        "audio": "film/mix.wav",
        "sound": {
          "music": [{"cue": "build", "from": {"t": 0}, "to": B(31, -1), "gain": -25, "hits": [19, 26], "fout": 0.05},
                    {"cue": "sting", "from": 31, "to": 33, "gain": -21, "tail": 0.8, "fout": 0.6},
                    {"cue": "tension", "from": 39, "to": B(78, -1), "gain": -27, "fin": 0.2, "fout": 0.2},
                    {"cue": "warm", "from": 78, "to": B(99, -1), "gain": -26, "fin": 0.2, "fout": 0.1},
                    {"cue": "sting", "from": 99, "to": 102, "gain": -22, "tail": 0.6, "fout": 0.4},
                    {"cue": "light", "from": 102, "to": B(164, -1), "gain": -26, "fin": 0.1, "fout": 0.2},
                    {"cue": "tension", "from": 164, "to": B(192, 6), "gain": -25, "hits": [172, 186], "fin": 0.1, "fout": 0.02, "tail": 0.02},
                    {"cue": "warm", "from": 193, "to": "end", "gain": -25, "fin": 0.1, "fout": 0.05}],
          "amb": [{"name": "stadium", "from": {"t": 0}, "to": B(39, -1), "gain": -25, "fin": 0.05, "fout": 0.1, "excite": 0.75},
                  {"name": "stadium", "from": 90, "to": B(99, -1), "gain": -34, "fin": 0.4, "fout": 0.3, "excite": 0.1},
                  {"name": "stadium", "from": 102, "to": B(117, -1), "gain": -30, "fin": 0.1, "fout": 0.1, "excite": 0.5},
                  {"name": "stadium", "from": 145, "to": B(155, -1), "gain": -28, "fin": 0.1, "fout": 0.2, "excite": 0.7},
                  {"name": "stadium", "from": 164, "to": B(193, -1), "gain": -29, "fin": 0.1, "fout": 0.05, "excite": 0.35},
                  {"name": "stadium", "from": 207, "to": "end", "gain": -25, "fin": 0.05, "fout": 0.0, "excite": 0.75}],
          "sfx": [{"at": {"t": 0.0}, "name": "crowd", "gain": -26, "args": {"dur": 3.0, "voices": 30, "excite": 0.7}},
                  {"at": 7, "name": "roar", "gain": -18, "args": {"dur": 3.0, "peak": 0.9}},
                  {"at": 7, "name": "whoosh", "gain": -26},
                  {"at": 14, "name": "footsteps", "gain": -26, "args": {"dur": 0.8, "rate": 4.0}},
                  {"at": 19, "name": "whoosh", "gain": -22, "args": {"dur": 0.5}},
                  {"at": 26, "name": "slap", "gain": -14}, {"at": 26, "name": "impact", "gain": -18},
                  {"at": 27, "name": "gasp", "gain": -18, "args": {"people": 30}},
                  {"at": 31, "name": "whistle", "gain": -14, "args": {"blasts": 1}}, {"at": 31, "name": "boom", "gain": -20},
                  {"at": 33, "name": "heartbeat", "gain": -24, "args": {"beats": 2, "bpm": 66}},
                  {"at": 39, "name": "door_slam", "gain": -14}, {"at": 39, "name": "whip", "gain": -24},
                  {"at": 49, "name": "impact", "gain": -24},
                  {"at": 54, "name": "impact", "gain": -26, "args": {"low": True}},
                  {"at": 76, "name": "ding", "gain": -22},
                  {"at": 81, "name": "pop", "gain": -24},
                  {"at": 87, "name": "ding", "gain": -20, "args": {"f": 1760}}, {"at": 88, "name": "pop", "gain": -22},
                  {"at": 99, "name": "crowd", "gain": -24, "args": {"dur": 2.0, "voices": 25, "excite": 0.9}},
                  {"at": 101, "name": "boom", "gain": -22},
                  {"at": 112, "name": "whip", "gain": -24}, {"at": 115, "name": "whip", "gain": -24},
                  {"at": 118, "name": "impact", "gain": -18}, {"at": 118, "name": "squeak", "gain": -20, "args": {"up": False}},
                  {"at": 122, "name": "tick", "gain": -22}, {"at": 122, "name": "ding", "gain": -26, "args": {"f": 2200}},
                  *_TS,
                  {"at": 131, "name": "squeak", "gain": -22},
                  {"at": 137, "name": "pop", "gain": -22},
                  {"at": 140, "name": "ding", "gain": -24, "args": {"f": 1500}}, {"at": 140, "name": "ding", "gain": -24, "o": 0.18, "args": {"f": 1500}},
                  {"at": 145, "name": "roar", "gain": -22, "args": {"dur": 2.5, "peak": 0.7}},
                  {"at": 161, "name": "squeak", "gain": -20},
                  {"at": 155, "name": "pop", "gain": -26}, {"at": 155, "name": "pop", "gain": -26, "o": 0.75}, {"at": 155, "name": "pop", "gain": -26, "o": 1.35},
                  {"at": 164, "name": "riser", "gain": -24, "args": {"dur": 1.6}},
                  {"at": 172, "name": "heartbeat", "gain": -20, "args": {"beats": 6, "bpm": 92}},
                  {"at": 177, "name": "boom", "gain": -22},
                  {"at": 186, "name": "impact", "gain": -20},
                  {"at": 191, "name": "boom", "gain": -16}, {"at": 191, "name": "gasp", "gain": -20, "args": {"people": 25}},
                  {"at": 193, "name": "riser", "gain": -26, "args": {"dur": 1.0}},
                  {"at": 206, "name": "boom", "gain": -20}, {"at": 206, "name": "roar", "gain": -22, "args": {"dur": 1.6, "peak": 0.8}},
                  {"at": 207, "name": "crowd", "gain": -26, "args": {"dur": 3.0, "voices": 30, "excite": 0.7}}]}}
out = os.path.join(HERE, "../../engine/public/film/film.json")
json.dump(film, open(out, "w"), indent=1)
print("shots", len(shots), "->", os.path.normpath(out), " frames", round((END + film["tail"]) * FPS))
