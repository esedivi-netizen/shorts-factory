#!/usr/bin/env python3
"""Arsenal 2-4 Real Madrid (UCL, 9 Dec 2026) as a laser race: "who can outrun a speed-of-light laser?" (~51 s, loops).
Format of the anime laser-race Short, rebuilt with our own original characters (power ARCHETYPES, not copies),
our golden-hour stadium track, our LX-0 machine, the broadcast score bar and @footballese branding.
Six mirror races in real goal order, so the score bar climbs like the match: 0-1, 0-2, 1-2, 1-3, 2-3, 2-4.

Track geography (football.ts laserTrack): lanes along z, START z = 0, runners face -z (face 180), FINISH z = -40,
machine at z = -46 aiming +z (lens ~ [0.3, 2.25, -45.2]). Arsenal runner lane 4 (x -0.61), Madrid lane 5 (x +0.61).
Camera az 180 = in front of runners (sees faces); az 0 = behind them / in front of anyone facing +z."""
import json, os
HERE = os.path.dirname(os.path.abspath(__file__))
W = json.load(open(os.path.join(HERE, "build/words.json")))
FPS = 30
fr = lambda i, o=0: max(0, round(W[i]["s"] * FPS) - 2 + o)
END = W[-1]["e"]
TAIL = 0.4
LAST = round((END + TAIL) * FPS)
LA, LR = -0.61, 0.61
LENS = [0.3, 2.25, -45.2]

# ------------------------------------------------------------------ kits (club COLOURS, ORIGINAL badges, no sponsors)
ARS = {"outfit": "jersey", "color": "#db0007", "color2": "#ffffff", "sleeves": "#ffffff", "trim": "#9c824a", "sponsor": "Emirates|FLY BETTER", "shorts": "#ffffff", "socks": "#ffffff", "boots": "#f4f4f4",
       "badge": {"color": "#d6303a", "crest": "ars"}}
RMA = {"outfit": "jersey", "color": "#f6f4ee", "color2": "#1d2a6e", "trim": "#d9b24a", "sponsor": "Emirates|FLY BETTER", "shorts": "#f6f4ee", "socks": "#f6f4ee", "boots": "#1d1d24",
       "badge": {"color": "#d9b24a", "crest": "rma"}}
ARS_GK = {**ARS, "sleeves": "#14141c", "color": "#1f9e74", "color2": "#14141c", "shorts": "#14141c", "socks": "#1f9e74", "badge": {"color": "#14141c", "crest": "ars"}}
RMA_GK = {**RMA, "sleeves": None, "color": "#e3dd3a", "color2": "#1d2a6e", "shorts": "#1d2a6e", "socks": "#e3dd3a", "badge": {"color": "#1d2a6e", "crest": "rma"}}
def P(kit, skin, hair, hc, num, name, **k):
    return {**kit, "skin": "#f6f3ee", "hair": hair, "hairColor": hc, "number": num, "backName": name, "brows": False, "bean": True, **k}
GREEN, WHITE = "#3fbf5a", "#eef2f8"
cast = {
  # R1 weights
  "rice_w":   P(ARS, "#f2d2b6", "leecut", "#17171c", "41", "RICE", gear=["weights"], height=1.85),
  "rice":     P(ARS, "#f2d2b6", "leecut", "#17171c", "41", "RICE", height=1.85),
  "mbappe_w": P(RMA, "#7a4e33", "leecut", "#17171c", "10", "MBAPPÉ", gear=["weights", "sash"], height=1.78),
  "mbappe":   P(RMA, "#7a4e33", "leecut", "#17171c", "10", "MBAPPÉ", gear=["sash"], height=1.78),
  # R2 the lost swordsmen (green hair, scar, three swords)
  "gabriel":  P(ARS, "#c99673", "zoro", GREEN, "6", "GABRIEL", gear=["swords", "scar"], beard="#2a1d16", height=1.90),
  "diomande": P(RMA, "#5c3a28", "zoro", GREEN, "25", "DIOMANDE", gear=["swords", "scar"], earrings=True, height=1.80),
  # R3 kunai teleporters (headband plate, white cape with a flame hem)
  "bellingham": P(RMA, "#8a5a3c", "minato", "#f2c94c", "5", "BELLINGHAM", hat="headband", hatColor="#1d2a6e", gear=["plate", "cape"], capeHem="#d6303a", height=1.86),
  "odegaard": P(ARS, "#f4d7bd", "minato", "#f2c94c", "8", "ØDEGAARD", hat="headband", hatColor="#1d2a6e", gear=["plate", "cape"], capeHem="#d6303a", height=1.78),
  # R4 light admirals (white coat, gold epaulettes, orange shades, golden aura)
  "timber":   P(ARS, "#7a4e33", "kizaru", "#2a2220", "12", "TIMBER", gear=["coat", "shades"], height=1.79),
  "valverde": P(RMA, "#f0c4a0", "kizaru", "#2a2220", "8", "VALVERDE", gear=["coat", "shades"], beard="#3a2a1a", auraColor="#ffd76a", height=1.82),
  # R5 lightning (white hair, sparks)
  "camavinga": P(RMA, "#6b4430", "killua", WHITE, "6", "CAMAVINGA", eyeColor="#4aa8e8", height=1.82),
  "gyokeres": P(ARS, "#f2d2b6", "killua", WHITE, "14", "GYÖKERES", beard="#8a6a4a", eyeColor="#4aa8e8", height=1.87),
  # R6 time-rewinders (tall white cone hair, neck ring, staff)
  "raya":     P(ARS_GK, "#e0b08a", "cone", "#f4f4f8", "22", "RAYA", gear=["ring", "staff"], eyeColor="#8a6ad8", beard="#3a2a1a", height=1.86),
  "courtois": P(RMA_GK, "#f4d7bd", "cone", "#f4f4f8", "1", "COURTOIS", gear=["ring", "staff"], eyeColor="#8a6ad8", beard="#9a8a72", build="tall", height=2.0),
}
for k in range(1, 9): cast[f"vg{k}"] = cast["valverde"]

# ------------------------------------------------------------------ set + helpers
BOARDS = ["@FOOTBALLESE|#0b1a4a|#ffffff", "LASER RACE|#0d2370|#7fd3ff", "LX-0|#091238|#ff4a5a", "@FOOTBALLESE|#0b1a4a|#ffffff", "NORTE AIR|#0d2370|#ffffff", "LUZ VOLT|#091238|#7fd3ff", "ARS v RMA|#0b1a4a|#ffffff"]
BANNERS = [["@FOOTBALLESE", "#0b1a4a", "#ffffff"], ["LX-0", "#0d2370", "#7fd3ff"], ["WHO OUTRUNS LIGHT?", "#091238", "#ffffff"]]
TRACK = {"name": "laser_track", "opts": {"look": "ucl_night", "home": "ARS", "away": "RMA", "title": "@FOOTBALLESE", "sub": "LASER RACE", "clock": "00:00",
         "boards": BOARDS, "banners": BANNERS, "fansA": ["#d6303a", "#ffffff"], "fansB": ["#f6f4ee", "#d9b24a"],
         "scores": [[0, 0, 0], [fr(36), 0, 1], [fr(68), 0, 2], [fr(95), 1, 2], [fr(118), 1, 3], [fr(150), 2, 3], [fr(174), 2, 4]],
         "cheer": [[fr(5), fr(9)], [fr(36), fr(38)], [fr(68), fr(70)], [fr(95), fr(97)], [fr(118), fr(120)], [fr(150), fr(152)], [fr(172), LAST]]}}
CARPARK = {"name": "street", "opts": {"golden": True}}
def A(id, at, face=180, **k): return {"id": id, "at": at, "face": face, **k}
def act(at, **k): return {"at": at, **k}
def beam(to, f0, f1, frm=LENS): return {"prop": "laser_beam", "at": [0, 0, 0], "opts": {"from": frm, "to": to, "on": [[f0, f1]]}}
IN = lambda **k: {"in": k}
STAMP = lambda at, until, text, y=0.3, size=150, rot=-6, color="#ff2a2a": {"type": "stamp", "at": at, "until": until, "text": text, "y": y, "size": size, "rot": rot, "color": color}
LABEL = lambda at, until, text, x=0.5, y=0.3, size=52, color=None: {"type": "label", "at": at, "until": until, "text": text, "x": x, "y": y, "size": size, **({"color": color} if color else {})}
HUD = lambda at, until, lines, text="LX-0 // SENSOR FEED": {"type": "hud", "at": at, "until": until, "lines": lines, "text": text}

# goal events (real minutes) and the clock the bar shows from each event
EVENTS = [(fr(36), 0, 1, "02:00", "MBAPPÉ 2'"), (fr(68), 0, 2, "04:00", "DIOMANDE 4'"), (fr(95), 1, 2, "13:00", "ØDEGAARD 13'"),
          (fr(118), 1, 3, "19:00", "MBAPPÉ 19'"), (fr(150), 2, 3, "38:00", "GYÖKERES 38'"), (fr(174), 2, 4, "45+3", "BELLINGHAM 45+3'")]
CLOCK_EXTRA = [(fr(31), "01:59"), (fr(167), "45+2")]

shots = []
def shot(start, set_, cam, actors, **k):
    s = {"start": start, "set": set_["name"], "cam": cam, "actors": actors, **k}
    if set_.get("opts"): s["setOpts"] = set_["opts"]
    shots.append(s)

# ============================== HOOK ==============================
MACHINE_A = {"subject": [0.0, 2.0, -46], "size": 4.4, "az": 28, "el": -10}
MACHINE_B = {"subject": [0.1, 2.2, -46], "size": 3.1, "az": 10, "el": -6}
# 1 "The laser machine is back." - LX-0 hero, low angle, push in
shot(0, TRACK, [MACHINE_A, {**MACHINE_B, "at": 1, "dur": 36, "ease": "glide"}], [], creep=0.0)
# 2 "Arsenal versus Real Madrid." - the line-up at the start, deep diagonal, crowd up
LINE = [("rice_w", -4.2), ("gabriel", -3.4), ("odegaard", -2.6), ("timber", -1.8), ("gyokeres", -1.0), ("raya", -0.2),
        ("courtois", 0.6), ("camavinga", 1.4), ("valverde", 2.2), ("bellingham", 3.0), ("diomande", 3.8), ("mbappe_w", 4.6)]
shot(5, TRACK, [{"subject": [0.4, 1.1, 0], "size": 4.4, "az": 148, "el": 4}, {"at": 6, "subject": [0.4, 1.1, 0], "size": 4.0, "az": 156, "el": 3, "dur": 40}],
     [A(i, [x, 0.0], 180 + (8 if x < 0.4 else -8), expr="determined" if x < 0.4 else "smug", pose="hips" if k % 3 == 0 else ("cross" if k % 3 == 1 else "stand"))
      for k, (i, x) in enumerate(LINE)], **IN(type="whip", dir="left", frames=6))
# 3 "Cross the line, move," - boots on the white line
shot(9, TRACK, [{"subject": [0.0, 0.25, 0.1], "size": 1.3, "az": 162, "el": 3}, {"at": 12, "subject": [0.0, 0.25, 0.1], "size": 1.1, "az": 170, "el": 2, "dur": 14}],
     [A("rice_w", [-0.24, 0.25]), A("mbappe_w", [0.24, 0.25])])
# 4 "and it fires at the speed of light." - behind the machine: the beam rips down the lanes
shot(13, TRACK, [{"subject": [0.2, 1.5, -12.0], "size": 5.5, "az": 90, "el": 2}],
     [A("rice_w", [LA, 0.2]), A("mbappe_w", [LR, 0.2])],
     props=[beam([0.0, 1.1, 0.6], fr(15), fr(21)), beam([0.0, 1.1, 0.6], fr(18, 1), fr(20))], kick=[{"at": 15, "g": 0.5}], creep=0.004,
     **IN(type="whip", dir="right", frames=5))

# ============================== R1: WEIGHTS (Rice vs Mbappe) ==============================
# 5 "Rice: ten million times slower than light." - drops the weights, runs: a 10,000,000x tag
shot(21, TRACK, [{"subject": "rice_w", "size": "MS", "az": 202, "el": 2}, {"at": 23, "subject": "rice", "size": "MLS", "az": 215, "el": 4, "track": True, "dur": 20}],
     [A("rice_w", [LA, 0.0], expr="determined", do=[act(22, hide=True)]),
      A("rice", [LA, 0.0], hidden=True, expr="determined", do=[act(22, show=True, sfx="impact"), act(23, move={"to": [LA, -4.2], "dur": 1.3, "gait": "run", "face": 180})]),
      A("mbappe_w", [LR, 0.6], expr="smug", pose="hips")],
     props=[{"prop": "box", "at": [LA - 0.18, 0, 0.12], "scale": 0.25}],
     overlays=[LABEL(22, 27, "10,000,000× SLOWER", y=0.3, color="#ffd23a")])
# 6 "He's out." - the beam hits him
shot(27, TRACK, [{"subject": "rice", "size": "MS", "az": 235, "el": 2}],
     [A("rice", [LA, -4.0], expr="determined", do=[act(28, expr="dead", fx="dizzy", pose="stand")])],
     props=[beam([LA, 1.25, -4.0], fr(28), fr(29, 4))], kick=[{"at": 28, "g": 0.6}], punch=[29],
     overlays=[STAMP(29, 30, "OUT", y=0.3)], **IN(type="flash", frames=3))
# 7 "Mbappé?" - smug, hands on hips, weights on
shot(30, TRACK, [{"subject": "mbappe_w", "size": "MCU", "az": 196, "el": -4}],
     [A("mbappe_w", [LR, 0.0], expr="smug", pose="hips", do=[act(30, look=0.3)])], creep=0.004)
# 8 "Gone in the second minute." - from behind the start: he is a streak, the beam fires late
shot(31, TRACK, [{"subject": [0.4, 1.0, -8], "size": 9.0, "az": 4, "el": 6}],
     [A("mbappe", [LR, 0.0], expr="determined", do=[act(31, move={"to": [LR, -41.5], "dur": 0.55, "gait": "run", "face": 180}, sfx="whoosh")])],
     props=[{"prop": "box", "at": [LR - 0.2, 0, 0.1], "scale": 0.25}, {"prop": "box", "at": [LR + 0.22, 0, 0.05], "scale": 0.25},
            beam([LR, 0.9, -6], fr(33), fr(33, 4)), beam([LR, 0.9, -3], fr(34, 1), fr(34, 4))], creep=0.0)
# 9 "Zero-one." - at the finish, arms crossed (the famous pose)
shot(36, TRACK, [{"subject": "mbappe", "size": "MCU", "az": 18, "el": -4}],
     [A("mbappe", [LR, -42.0], 0, expr="smug", pose="cross", do=[act(37, expr="cry", pose="fist")])], punch=[36], **IN(type="flash", frames=3))

# ============================== R2: THE LOST SWORDSMEN (Gabriel vs Diomande) ==============================
# 10 "Gabriel and Diomande both run the wrong way." - they sprint straight at the camera, away from the finish
shot(38, TRACK, [{"subject": [0.0, 1.2, 1.5], "size": 3.6, "az": 8, "el": 2}, {"at": 42, "subject": [0.0, 1.2, 5.5], "size": 3.2, "az": 4, "el": 2, "dur": 30}],
     [A("gabriel", [LA, 0.0], 0, expr="determined", do=[act(42, move={"to": [LA - 0.3, 9.0], "dur": 1.4, "gait": "run", "face": 0})]),
      A("diomande", [LR, 0.0], 0, expr="determined", do=[act(42, move={"to": [LR + 0.4, 9.0], "dur": 1.4, "gait": "run", "face": 0})])],
     overlays=[LABEL(44, 46, "WRONG WAY", y=0.28, color="#ff4a4a")])
# 11 "Gabriel ends up in the car park." - lost between parked cars
shot(46, CARPARK, [{"subject": "gabriel", "size": "MS", "az": 25, "el": 3}],
     [A("gabriel", [0.0, 2.0], 10, expr="worried", fx="question", pose="hands_head", do=[act(48, look=-0.6), act(50, look=0.6)])],
     props=[{"prop": "police_car", "at": [-2.4, 0, -1.5], "rot": 90}, {"prop": "police_car", "at": [2.6, 0, 0.5], "rot": -90},
            {"prop": "poster", "at": [1.6, 1.8, -3.5], "opts": {"text": "P\nCAR PARK", "bg": "#1f4fa8", "fg": "#ffffff", "w": 1.0, "h": 1.2}}],
     **IN(type="whip", dir="left", frames=6))
# 12 "Diomande goes round the whole stadium" - high aerial, a tiny white dot running the long way round
shot(53, TRACK, [{"subject": "diomande", "size": 12, "az": 300, "el": 34, "track": True}],
     [A("diomande", [9, 6], 150, expr="determined", do=[act(53, move={"to": [24, -22], "dur": 1.9, "gait": "run"})])],
     creep=0.002, **IN(type="zoom", frames=6))
# 13 "and comes out behind the machine." - pops out from behind LX-0
shot(59, TRACK, [{"subject": [0.5, 1.5, -46], "size": 3.6, "az": 2, "el": 2}],
     [A("diomande", [0.9, -48.2], 0, expr="smug", do=[act(60, move={"to": [1.5, -45.0], "dur": 0.6, "gait": "walk", "face": 0})])])
# 14 "Technically, he finished. Zero-two." - smug close-up, sword grip
shot(65, TRACK, [{"subject": "diomande", "size": "MS", "az": 20, "el": -3}],
     [A("diomande", [1.5, -45.0], 0, expr="smug", pose="hips", do=[act(68, expr="grin", pose="fist", item="katana")])], punch=[68], creep=0.004)

# ============================== R3: KUNAI (Bellingham vs Odegaard) ==============================
KA_F0, KA_F1 = fr(73), fr(85, 2)                 # Odegaard's kunai: start line -> finish line
KB_F0, KB_F1 = fr(73), fr(73) + 40               # Bellingham's: burnt mid-air on "burns"
KB_FROM, KB_TO, KB_HIDE = [LR - 0.3, 1.45, -0.4], [LR, 1.2, -30.0], fr(78, 3)
def kpos(frm, to, f0, f1, f, arc=0.6):
    import math; u = max(0, min(1, (f - f0) / (f1 - f0)))
    return [frm[i] + (to[i] - frm[i]) * u + (arc * math.sin(u * math.pi) if i == 1 else 0) for i in range(3)]
KA = {"prop": "kunai", "at": [0, 0, 0], "opts": {"from": [LA + 0.3, 1.45, -0.4], "to": [LA, 0.12, -40.0], "f0": KA_F0, "f1": KA_F1, "arc": 1.2}}
KB = {"prop": "kunai", "at": [0, 0, 0], "opts": {"from": KB_FROM, "to": KB_TO, "f0": KB_F0, "f1": KB_F1, "hideAt": KB_HIDE}}
BURN = kpos(KB_FROM, KB_TO, KB_F0, KB_F1, KB_HIDE)
# 15 "Bellingham and Odegaard throw a kunai." - both throw
shot(70, TRACK, [{"subject": [0.0, 1.35, 0.0], "size": 3.1, "az": 200, "el": 2}],
     [A("bellingham", [LR, 0.0], expr="determined", do=[act(73, pose="point", pointDir=-1)]),
      A("odegaard", [LA, 0.0], expr="smug", do=[act(73, pose="point", pointDir=1)])],
     props=[KA, KB], creep=0.003)
# 16 "The laser burns Bellingham's," - side-on: the beam meets his kunai mid-air, it flashes away
shot(76, TRACK, [{"subject": BURN, "size": 1.8, "az": 122, "el": 2}],
     [], props=[KA, KB, beam(BURN, KB_HIDE - 1, KB_HIDE + 3)], kick=[{"at": 79, "g": 0.4}], **IN(type="whip", dir="right", frames=5))
# 17 "but light doesn't push." - the machine's own camera: the beam hits Odegaard's kunai, it keeps flying
P17 = kpos([LA + 0.3, 1.45, -0.4], [LA, 0.12, -40.0], KA_F0, KA_F1, fr(81, 2), 1.2)
shot(80, TRACK, [{"pos": [0.3, 2.3, -44.6], "look": [P17[0], P17[1], P17[2]], "fov": 30}],
     [A("odegaard", [LA, 0.0], expr="smug", pose="point", pointDir=1), A("bellingham", [LR, 0.0], expr="shocked")],
     props=[KA, beam(P17, fr(81, 2), fr(83, 2))],
     overlays=[HUD(80, 84, ["TARGET: KUNAI", "PUSH: ≈ 0 N", "STATUS: STILL FLYING"])])
# 18 "Odegaard's lands at the finish line," - the kunai thunks into the line
shot(84, TRACK, [{"subject": [LA, 0.15, -40.0], "size": 1.2, "az": 150, "el": 14}],
     [], props=[KA], kick=[{"at": {"t": KA_F1 / FPS + 2 / FPS}, "g": 0.4}])
# 19 "and he teleports to it. One-two." - flash: he is there, beside it
shot(90, TRACK, [{"subject": [LA, 0.9, -40.2], "size": 2.6, "az": 164, "el": 4}, {"at": 95, "subject": "odegaard", "size": "MCU", "az": 170, "el": -2, "dur": 14}],
     [A("odegaard", [LA - 0.35, -40.3], 180, hidden=True, expr="smug", fx="sparkle", do=[act(92, show=True, sfx="teleport"), act(95, pose="arms_up", expr="laugh")])],
     props=[KA], punch=[95])

# ============================== R4: LIGHT (Timber vs Valverde) ==============================
# 20 "Timber is fast." - tracking a real sprint, coat flying
shot(97, TRACK, [{"subject": "timber", "size": "MLS", "az": 228, "el": 3, "track": True}],
     [A("timber", [LA, 0.0], expr="determined", do=[act(97, move={"to": [LA, -11.0], "dur": 1.3, "gait": "run", "face": 180})])],
     **IN(type="whip", dir="left", frames=6))
# 21 "Valverde is made of light." - golden aura switches on
shot(100, TRACK, [{"subject": "valverde", "size": "MCU", "az": 172, "el": -6}],
     [A("valverde", [LR, 0.0], expr="smug", pose="hips", do=[act(102, fx="aura")])], creep=0.004)
# 22 "Every image of him hits the machine at once," - the machine's feed: a corridor of golden copies
shot(105, TRACK, [{"pos": [0.35, 2.4, -44.4], "look": [LR, 1.2, -15.0], "fov": 30}],
     [A(f"vg{k}", [LR, -2.0 - 4.6 * (k - 1)], 180, expr="smug", fx="aura", pose="run", hidden=(k > 2),
        do=[act(105, show=True)] if k <= 2 else [act({"w": 105, "o": 2 * k}, show=True)]) for k in range(1, 9)],
     overlays=[HUD(105, 114, ["TARGETS: 41", "IMAGE GAP: 0.000 µs", "LOCK: ALL"])])
# 23 "and he's already done. One-three." - standing past the line, glowing
shot(114, TRACK, [{"subject": "valverde", "size": "MS", "az": 24, "el": -4, "shift": -0.18}],
     [A("valverde", [LR, -42.0], 0, expr="smug", fx="aura", pose="cross", do=[act(116, pose="point", pointDir=1, item="lightfinger")])], punch=[118], **IN(type="flash", frames=3))

# ============================== R5: LIGHTNING (Camavinga vs Gyokeres) ==============================
# 24 "Camavinga sparks up." - crouched, crackling
shot(120, TRACK, [{"subject": "camavinga", "size": "MCU", "az": 192, "el": -5}],
     [A("camavinga", [LR, 0.0], expr="determined", pose="jockey", fx="lightning")], **IN(type="whip", dir="right", frames=5))
# 25 "Gyokeres moves at a third of light speed." - low tracking blur
shot(123, TRACK, [{"subject": "gyokeres", "size": "MS", "az": 246, "el": 2, "track": True}],
     [A("gyokeres", [LA, 0.0], expr="determined", fx="lightning", do=[act(124, move={"to": [LA, -24.0], "dur": 1.1, "gait": "run", "face": 180})])])
# 26 "The machine shoots where it sees him," - machine feed, target box, the beam lands where he WAS
G26 = lambda f: [LA, 0, -8.0 - 22.0 * max(0, min(1, (f - fr(131)) / 40))]
shot(131, TRACK, [{"pos": [0.3, 2.3, -44.6], "look": [LA, 1.2, -16.0], "fov": 28}],
     [A("gyokeres", [LA, -8.0], expr="determined", fx="lightning", do=[act(131, move={"to": [LA, -30.0], "dur": 1.35, "gait": "run", "face": 180})])],
     props=[beam([LA, 1.1, G26(fr(135))[2] + 2.0], fr(136), fr(136, 3))],
     overlays=[HUD(131, 138, ["IMAGE AGE: 0.05 µs", "AIM: LAST SEEN", "RESULT: MISS"])])
# 27 "but that image is already old." - side-on run, beams snapping just behind his head
G27 = lambda f: -4.0 - 30.0 * max(0, min(1, (f - fr(138)) / 48))
shot(138, TRACK, [{"subject": "gyokeres", "size": "MS", "az": 96, "el": 2, "track": True}],
     [A("gyokeres", [LA, -4.0], expr="grin", fx="lightning", do=[act(138, move={"to": [LA, -34.0], "dur": 1.6, "gait": "run", "face": 180})])],
     props=[beam([LA, 2.05, G27(f) + 0.7], f, f + 3) for f in (fr(139), fr(141), fr(143))], creep=0.0)
# 28 "Every beam just trims his hair. Two-three." - singed white hair, then the grin
shot(144, TRACK, [{"subject": "gyokeres", "size": "MCU", "az": 14, "el": -4}],
     [A("gyokeres", [LA, -42.0], 0, expr="annoyed" if False else "worried", fx="steam", do=[act(150, expr="grin", fx="lightning", pose="fist")])], punch=[150])

# ============================== R6: REWIND (Raya vs Courtois) ==============================
# 29 "Raya gets hit."
shot(152, TRACK, [{"subject": "raya", "size": "MS", "az": 204, "el": 2}],
     [A("raya", [LA, 0.0], expr="smug", do=[act(154, expr="dead", fx="dizzy")])],
     props=[beam([LA, 1.3, 0.0], fr(154), fr(154, 4))], kick=[{"at": 154, "g": 0.6}], **IN(type="whip", dir="left", frames=6))
# 30 "Courtois gets hit too."
shot(155, TRACK, [{"subject": "courtois", "size": "MS", "az": 160, "el": 2}],
     [A("courtois", [LR, 0.0], expr="smug", do=[act(157, expr="shocked", fx="dizzy")])],
     props=[beam([LR, 1.4, 0.0], fr(157), fr(157, 4))], kick=[{"at": 157, "g": 0.6}])
# 31 "He didn't like that," - low close-up, furious
shot(159, TRACK, [{"subject": "courtois", "size": "MCU", "az": 182, "el": -8}],
     [A("courtois", [LR, 0.0], expr="angry", fx="anger")], punch=[161], creep=0.005)
# 32 "so he rewound time," - staff up, the world spins back
shot(163, TRACK, [{"subject": "courtois", "size": "MS", "az": 170, "el": 0, "orbit": -160}],
     [A("courtois", [LR, 0.0], expr="determined", pose="raise", fx="sparkle")],
     overlays=[{"type": "rewind", "at": 165, "until": 167, "text": "REWIND"}, HUD(165, 167, [], text="◀◀ 45+3 → 45+2")], **IN(type="flash", frames=4))
# 33 "back to stoppage time, where Bellingham scores." - the kunai is in the line again: Bellingham, arms wide
shot(167, TRACK, [{"subject": "bellingham", "size": "MS", "az": 190, "el": 0}, {"at": 172, "subject": "bellingham", "size": "MCU", "az": 182, "el": -4, "dur": 12}],
     [A("bellingham", [LR + 0.1, -40.6], 180, expr="smug", do=[act(172, pose="celebrate", expr="laugh")])],
     props=[{"prop": "kunai", "at": [0, 0, 0], "opts": {"from": [LR, 0.12, -40.0], "to": [LR, 0.12, -40.0], "f0": 0, "f1": 1}}], punch=[172],
     **IN(type="zoom", frames=6))
# 34 "Two-four." - back on LX-0: the loop (ends on shot 1's opening frame)
shot(174, TRACK, [MACHINE_B, {"at": {"w": 174, "o": 6}, **MACHINE_A, "dur": max(10, LAST - fr(174) - 8), "ease": "glide"}], [], creep=0.0,
     **IN(type="flash", frames=4))

# ------------------------------------------------------------------ the score bar on every shot from #2 (no re-intro at cuts)
spans = [s["start"] for s in shots] + [LAST]
def sframe(a): return fr(a) if isinstance(a, int) else (fr(a["w"], a.get("o", 0)) if "w" in a else round(a["t"] * FPS))
for i, s in enumerate(shots):
    a, b = sframe(s["start"]), (sframe(spans[i + 1]) if i + 1 < len(shots) else LAST)
    if i == 0: continue
    hs = as_ = 0; clock = "00:00"; scores = []; clocks = []; events = []
    for (f, h, aw, c, ev) in EVENTS:
        if f <= a: hs, as_, clock = h, aw, c
        elif f < b: scores.append([f - a, h, aw]); clocks.append([f - a, c]); events.append([f - a, ev])
    for (f, c) in CLOCK_EXTRA:
        if f <= a and f > max([e[0] for e in EVENTS if e[0] <= a] or [-1]): clock = c
        elif a < f < b: clocks.append([f - a, c])
    clocks.sort()
    # an event that fired in the previous shot keeps its ribbon for its remaining frames
    for (f, h, aw, c, ev) in EVENTS:
        if f < a and a - f < 50: events.insert(0, [f - a, ev])
    o = {"type": "scorebar", "at": {"t": a / FPS}, "until": {"t": b / FPS}, "home": "ARS", "away": "RMA", "hc": "#d6303a", "ac": "#ffffff",
         "clock": clock, "scores": [[0, hs, as_]] + scores, "clocks": clocks, "events": events, "run": i > 1, "y": 0.085}
    if i == len(shots) - 1: o["from"] = 1; o["until"] = {"t": (LAST - 6) / FPS}
    s.setdefault("overlays", []).append(o)
# like + subscribe at the half-way race
shots[19].setdefault("overlays", []).append({"type": "subscribe", "at": 100, "until": 117, "y": 0.26})

for s in shots:
    if s.get("in", {}).get("type") == "cut": s.pop("in")

B = lambda w, o=0: {"w": w, "o": o}
film = {"title": "Arsenal 2-4 Real Madrid: who can outrun a laser?", "fps": FPS, "width": 1080, "height": 1920,
        "words": W, "tail": TAIL, "cast": cast, "shots": shots, "brand": {"handle": "@footballese"},
        "captions": {"mode": "groups", "y": 0.7, "size": 70, "maxWords": 2,
                     "highlight": ["laser", "light.", "out.", "gone", "wrong", "car", "park.", "machine.", "finished.", "kunai.", "burns",
                                   "push.", "teleports", "fast.", "light.", "done.", "sparks", "old.", "hair.", "hit.", "rewound", "scores.",
                                   "zero", "one.", "two.", "three.", "four.", "one", "two"]},
        "finish": {"grain": 0.05, "vignette": 0.32},
        "audio": "film/mix.wav",
        "sound": {
          "music": [{"cue": "build", "from": {"t": 0}, "to": B(21, -1), "gain": -24, "hits": [15], "fout": 0.05},
                    {"cue": "light", "from": 21, "to": B(70, -1), "gain": -25, "fin": 0.05, "fout": 0.05},
                    {"cue": "tension", "from": 70, "to": B(97, -1), "gain": -25, "hits": [78, 92], "fin": 0.05, "fout": 0.05},
                    {"cue": "build", "from": 97, "to": B(152, -1), "gain": -25, "hits": [118, 150], "fin": 0.05, "fout": 0.05},
                    {"cue": "tension", "from": 152, "to": B(167, -1), "gain": -24, "hits": [163], "fin": 0.05, "fout": 0.02},
                    {"cue": "sting", "from": 172, "to": "end", "gain": -21, "tail": 0.4, "fout": 0.2}],
          "amb": [{"name": "stadium", "from": {"t": 0}, "to": B(46, -1), "gain": -27, "fin": 0.05, "fout": 0.05, "excite": 0.6},
                  {"name": "stadium", "from": 53, "to": "end", "gain": -28, "fin": 0.05, "fout": 0.1, "excite": 0.6}],
          "sfx": [{"at": 2, "name": "riser", "gain": -26, "args": {"dur": 0.9}},
                  {"at": 5, "name": "roar", "gain": -22, "args": {"dur": 2.0, "peak": 0.8}},
                  {"at": 5, "name": "whoosh", "gain": -24},
                  {"at": 15, "name": "zap", "gain": -14}, {"at": 18, "name": "zap", "gain": -18, "args": {"seed": 44}},
                  {"at": 22, "name": "impact", "gain": -20, "args": {"low": True}},
                  {"at": 23, "name": "footsteps", "gain": -26, "args": {"dur": 1.2, "rate": 4.5}},
                  {"at": 28, "name": "zap", "gain": -14}, {"at": 28, "name": "impact", "gain": -18},
                  {"at": 29, "name": "squeak", "gain": -20, "args": {"up": False}},
                  {"at": 31, "name": "whoosh", "gain": -16, "args": {"dur": 0.35, "bright": 1.4}},
                  {"at": 33, "name": "zap", "gain": -20, "args": {"seed": 45}}, {"at": 34, "name": "zap", "gain": -22, "args": {"seed": 46}},
                  {"at": 36, "name": "roar", "gain": -20, "args": {"dur": 1.6, "peak": 0.9}}, {"at": 36, "name": "ding", "gain": -22},
                  {"at": 42, "name": "footsteps", "gain": -24, "args": {"dur": 1.3, "rate": 5.0}},
                  {"at": 46, "name": "whip", "gain": -24}, {"at": 47, "name": "squeak", "gain": -22},
                  {"at": 53, "name": "whoosh", "gain": -24},
                  {"at": 60, "name": "pop", "gain": -22},
                  {"at": 68, "name": "roar", "gain": -20, "args": {"dur": 1.6, "peak": 0.9}}, {"at": 68, "name": "ding", "gain": -22},
                  {"at": 73, "name": "whoosh", "gain": -20, "args": {"dur": 0.4, "bright": 1.6}},
                  {"at": 78, "name": "zap", "gain": -14}, {"at": 79, "name": "boom", "gain": -24},
                  {"at": 81, "name": "zap", "gain": -18, "args": {"seed": 47}},
                  {"at": 85, "name": "impact", "gain": -18},
                  {"at": 95, "name": "roar", "gain": -20, "args": {"dur": 1.6, "peak": 0.9}}, {"at": 95, "name": "ding", "gain": -22},
                  {"at": 97, "name": "footsteps", "gain": -24, "args": {"dur": 1.2, "rate": 5.0}}, {"at": 97, "name": "whip", "gain": -24},
                  {"at": 102, "name": "teleport", "gain": -22},
                  {"at": 105, "name": "riser", "gain": -26, "args": {"dur": 1.4}},
                  {"at": 118, "name": "roar", "gain": -20, "args": {"dur": 1.6, "peak": 0.9}}, {"at": 118, "name": "ding", "gain": -22},
                  {"at": 120, "name": "zapline", "gain": -20},
                  {"at": 124, "name": "whoosh", "gain": -18, "args": {"dur": 0.5, "bright": 1.5}}, {"at": 124, "name": "zapline", "gain": -24, "args": {"seed": 48}},
                  {"at": 136, "name": "zap", "gain": -18},
                  {"at": 139, "name": "zap", "gain": -20, "args": {"seed": 49}}, {"at": 141, "name": "zap", "gain": -20, "args": {"seed": 50}}, {"at": 143, "name": "zap", "gain": -20, "args": {"seed": 51}},
                  {"at": 147, "name": "squeak", "gain": -22},
                  {"at": 150, "name": "roar", "gain": -20, "args": {"dur": 1.6, "peak": 0.9}}, {"at": 150, "name": "ding", "gain": -22},
                  {"at": 154, "name": "zap", "gain": -14}, {"at": 154, "name": "impact", "gain": -20},
                  {"at": 157, "name": "zap", "gain": -14}, {"at": 157, "name": "impact", "gain": -20},
                  {"at": 161, "name": "impact", "gain": -24, "args": {"low": True}},
                  {"at": 165, "name": "rewind", "gain": -16},
                  {"at": 167, "name": "whoosh", "gain": -22},
                  {"at": 172, "name": "roar", "gain": -16, "args": {"dur": 2.6, "peak": 1.0}}, {"at": 172, "name": "whistle", "gain": -18, "args": {"blasts": 1}},
                  {"at": 174, "name": "ding", "gain": -20}, {"at": 174, "name": "boom", "gain": -22}]}}
out = os.path.join(HERE, "../../engine/public/film/film.json")
json.dump(film, open(out, "w"), indent=1)
print("shots", len(shots), "->", os.path.normpath(out), " frames", LAST)
