#!/usr/bin/env python3
"""Market story -> film.json. Fictional story: a man hits his girlfriend in a busy market (implied, never shown),
the crowd steps in and he is arrested. Anchors are word indices into build/words.json."""
import json, os
HERE = os.path.dirname(os.path.abspath(__file__))
W = json.load(open(os.path.join(HERE, "build/words.json")))

cast = {
  "jake":   {"skin": "#f0c6a0", "hair": "spiky", "hairColor": "#1f1a1c", "outfit": "hoodie", "color": "#5b2f3a", "pants": "#2b2f3a", "brows": True},
  "lena":   {"skin": "#e9b892", "hair": "ponytail", "hairColor": "#7a3e1e", "outfit": "dress", "color": "#f2c14e", "earrings": True},
  "seller": {"skin": "#c98f68", "hair": "balding", "hairColor": "#3a2a20", "outfit": "tshirt", "color": "#3f9a4f", "mustache": "#3a2a20", "build": "stout"},
  "woman":  {"skin": "#8d5a3b", "hair": "bun", "hairColor": "#1c1412", "outfit": "dress", "color": "#8a4fb0"},
  "butcher":{"skin": "#f2c9a8", "hat": "chef", "outfit": "labcoat", "color": "#f4f4f2", "beard": "#6a4a32", "build": "stout"},
  "caller": {"skin": "#e3b089", "hair": "curly", "hairColor": "#2b1d14", "outfit": "shirt", "color": "#2f7fd0", "glasses": True},
  "cop1":   {"skin": "#d7a27c", "hair": "short", "hairColor": "#2a2020", "hat": "police", "outfit": "uniform", "color": "#24345e", "build": "tall"},
  "cop2":   {"skin": "#a86f4c", "hair": "bun", "hairColor": "#1a1412", "hat": "police", "outfit": "uniform", "color": "#24345e"},
}
EXTRA = [("#f1c7a3", "short", "#3a2a20", "shirt", "#e0607a"), ("#c98f68", "long", "#1c1412", "dress", "#3fb0a8"),
         ("#8d5a3b", "short", "#1c1412", "tshirt", "#e8a92a"), ("#f2d0b0", "side", "#b5853a", "hoodie", "#6a8ac8"),
         ("#e3b089", "fringe", "#5a3420", "shirt", "#c0503a"), ("#a86f4c", "curly", "#1c1412", "tshirt", "#7fb04a"),
         ("#f0c6a0", "balding", "#7a7a7a", "suit", "#5a5f6e"), ("#d7a27c", "ponytail", "#2b1d14", "hoodie", "#d8402f")]
for i, (sk, h, hc, o, c) in enumerate(EXTRA):
  cast[f"e{i+1}"] = {"skin": sk, "hair": h, "hairColor": hc, "outfit": o, "color": c, **({"build": "stout"} if i in (2, 6) else {})}

def A(id, at, face=0, **k): return {"id": id, "at": at, "face": face, **k}
def act(at, **k): return {"at": at, **k}

# ---- staging (x right, z toward the default camera; fruit stall on the left at x=-4.3, melon stand on the right at x=+4.3)
SELLER0 = [-4.85, 1.0]; LENA0 = [-3.0, 1.2]; JAKE0 = [-1.95, 1.35]
# shoppers drifting along the lane in the opening shots
def shoppers(extra=()):
  return [A("e1", [1.2, -5], 180, do=[act(0, move={"to": [0.8, 4], "dur": 9})]), A("e2", [2.4, 3], 0, do=[act(0, move={"to": [2.0, -6], "dur": 10})]),
          A("e3", [3.4, -1.5], -90, look=0.6), A("e4", [-0.6, -4], 20, do=[act(0, move={"to": [0.2, 5], "dur": 10})]),
          A("e5", [3.5, 4.6], -90), A("e6", [-3.6, -3.2], 90), A("e7", [0.6, -9], 0, do=[act(0, move={"to": [1.6, 2], "dur": 9})]),
          A("e8", [-3.5, 5.0], 90), *extra]
# after the slap everyone freezes and turns toward the couple
def onlookers(expr="shocked", walls=False):
  if not walls:
    pos = {"e1": [0.4, 0.2, -110], "e2": [1.0, 2.6, -100], "e3": [2.6, -0.6, -100], "e4": [-0.8, -1.6, -170], "e5": [2.9, 3.4, -110], "e6": [-2.4, -2.0, 160], "e7": [1.6, -2.4, -130], "e8": [-2.2, 4.2, 20]}
  else:  # the wall: everyone between Jake (right) and Lena (left), facing Jake
    pos = {"e1": [0.9, -0.6, 90], "e2": [1.2, 3.2, 90], "e3": [0.2, 0.1, 90], "e4": [0.3, 2.7, 90], "e5": [-0.3, 1.0, 90], "e6": [-0.2, -1.2, 90], "e7": [0.6, 4.0, 90], "e8": [-0.4, 3.5, 90]}
  return [A(k, [v[0], v[1]], v[2], expr=expr) for k, v in pos.items()]

shots = []
def shot(start, cam, actors, **k): shots.append({"start": start, "set": "market", "cam": cam, "actors": actors, **k})

# 1  Saturday morning. The busiest market in town.            establishing crane-down over the lane
shot(0, [{"subject": [0, 1.6, -2], "size": 9, "az": 8, "el": 24, "fov": 40}, {"at": 2, "subject": [-1.5, 1.4, 0], "size": 6.0, "az": 14, "el": 12, "dur": 40}],
     [A("seller", SELLER0, 90, expr="smile"), A("lena", LENA0, -90, expr="smile"), A("jake", JAKE0, -90), *shoppers()],
     overlays=[{"type": "map_pin", "at": 3, "until": 7, "text": "CITY MARKET", "y": 0.2}], creep=0.003)
# 2  Jake and his girlfriend Lena were buying fruit.           two-shot at the fruit stall, names pop in
shot(7, [{"subject": [-2.45, 1.0, 1.3], "size": 2.9, "frame": 0.48, "az": 32, "el": 4}, {"at": 11, "subject": [-2.55, 1.0, 1.3], "size": 2.7, "frame": 0.48, "az": 22, "dur": 30}],
     [A("seller", SELLER0, 90, expr="smile", item="food"), A("lena", LENA0, -90, expr="smile", item="food"), A("jake", JAKE0, -90, expr="neutral"), *shoppers()],
     overlays=[{"type": "label", "at": 7, "until": 11, "text": "JAKE", "x": 0.68, "y": 0.27}, {"type": "label", "at": 11, "until": 15, "text": "LENA", "x": 0.32, "y": 0.27, "color": "#ffd23a"}])
# 3  The old fruit seller made a joke, and Lena laughed.       seller MCU -> Lena laughing (cut key)
shot(15, [{"subject": "seller", "size": "MCU", "az": 72, "el": 12}, {"at": 22, "subject": "lena", "size": "MCU", "az": 60, "cut": True}],
     [A("seller", SELLER0, 90, expr="grin", talk=[[16, 21]], do=[act(22, expr="laugh")]), A("lena", LENA0, -90, expr="smile", do=[act(22, expr="laugh")]), A("jake", JAKE0, -90), *shoppers()],
     **{"in": {"type": "whip", "dir": "right"}})
# 4  Jake didn't like that.                                    Jake CU, slow dutch, punch
shot(25, [{"subject": "jake", "size": "CU", "az": -35, "el": -4, "roll": -4}],
     [A("jake", JAKE0, -90, expr="angry", fx="anger"), A("lena", LENA0, -90, expr="laugh"), *shoppers()], punch=[25], creep=0.004)
# 5  "Why are you smiling at him?" he snapped.                 over Lena's shoulder onto Jake
shot(29, [{"subject": "jake", "size": "MCU", "az": -62, "el": 0, "shift": 0.12}],
     [A("jake", JAKE0, -90, expr="angry", pose="point", talk=[[29, 35]], do=[act(35, pose="hips")]), A("lena", LENA0, 90, expr="surprised"), *shoppers()])
# 6  "Jake, calm down. People are watching."                   Lena, reverse; glide wider to reveal onlookers
shot(37, [{"subject": "lena", "size": "MCU", "az": 62, "el": 0, "shift": -0.1}, {"at": 40, "subject": "lena", "size": "MS", "az": 40, "el": 4, "shift": -0.18, "dur": 26}],
     [A("lena", LENA0, 90, expr="worried", pose="beg", talk=[[37, 43]]), A("jake", JAKE0, -90, expr="angry"),
      *[dict(x, look=-0.8, expr="worried") for x in onlookers()[:4]]])
# 7  That only made him angrier.                               Jake ECU, punch + steam
shot(43, [{"subject": "jake", "size": "CU", "az": -30, "el": -2, "roll": 5}],
     [A("jake", JAKE0, -90, expr="angry", fx="steam"), A("lena", LENA0, 90, expr="worried")], punch=[47], creep=0.003, **{"in": {"type": "zoom", "frames": 6}})
# 8  And then, in front of everyone...                         high wide: the whole market around them
shot(48, [{"subject": [-2.3, 1.0, 1.3], "size": 7.5, "az": 25, "el": 16}, {"at": 50, "subject": [-2.4, 1.2, 1.3], "size": 5.2, "az": 20, "el": 12, "dur": 50, "ease": "linear"}],
     [A("seller", SELLER0, 90, expr="worried"), A("lena", LENA0, 90, expr="worried"), A("jake", JAKE0, -90, expr="angry"), *onlookers("worried")], creep=0.0)
# 9  he raised his hand.                                       low angle on Jake, the hand goes up
shot(54, [{"subject": "jake", "size": "MS", "az": -50, "el": -14, "roll": -7}],
     [A("jake", JAKE0, -90, expr="angry", do=[act(55, pose="raise")]), A("lena", LENA0, 90, expr="scared")], punch=[55], creep=0.003)
# 10 SLAP!                                                     never shown: hard flash-cut to the crowd's faces on the sound
shot(58, [{"subject": "e1", "size": 2.6, "az": 70, "el": 2, "shift": 0.05}],
     [*onlookers("shocked")], kick=[{"at": 58, "g": 1.4}], **{"in": {"type": "flash"}}, overlays=[])
# 11 The whole market went silent.                             everyone frozen, slow pull back and up
shot(59, [{"subject": [-1.0, 1.2, 0.8], "size": 6.0, "az": 10, "el": 14}, {"at": 60, "subject": [-1.0, 1.4, 0.4], "size": 8, "az": 10, "el": 14, "dur": 70, "ease": "linear"}],
     [A("seller", SELLER0, 90, expr="shocked"), A("lena", LENA0, 90, expr="shocked", pose="cheek"), A("jake", JAKE0, -90, expr="angry"), *onlookers("shocked")], creep=0.0)
# 12 Lena froze, holding her cheek.                            Lena CU, tears
shot(64, [{"subject": "lena", "size": "MCU", "az": 50, "el": 0, "shift": -0.06}],
     [A("lena", LENA0, 90, expr="shocked", pose="cheek", do=[act(66, expr="cry", fx="tears")])], creep=0.003)
# 13 Jake thought nobody would do anything.                    Jake smug, looking around (orbit)
shot(69, [{"subject": "jake", "size": "MS", "az": -40, "el": 2, "orbit": -6}],
     [A("jake", [-1.6, 1.6], -90, expr="smug", pose="cross", do=[act(71, look=0.9), act(74, look=-0.9)]), *onlookers("shocked")])
# 14 He was wrong.                                             whip to the seller, determined
shot(75, [{"subject": "seller", "size": "CU", "az": 80, "el": 8}],
     [A("seller", SELLER0, 90, expr="determined")], punch=[77], **{"in": {"type": "whip", "dir": "left"}})
# 15 The fruit seller stepped out from behind his stall.       he walks out and plants himself between them (follow)
shot(78, [{"subject": "seller", "size": "FS", "az": 40, "el": 6, "track": True}],
     [A("seller", SELLER0, 90, expr="determined", do=[act(79, move={"to": [-2.6, 1.6], "dur": 1.6, "face": 60}), act(85, pose="block")]),
      A("lena", [-3.2, 0.9], 90, expr="cry", pose="cheek"), A("jake", [-1.5, 1.8], -90, expr="smug", pose="cross", do=[act(85, expr="surprised", pose="stand")]), *onlookers("shocked")])
# 16 Then a woman... Then the butcher. Then ten more people.   rapid-fire: woman MCU / butcher MCU / everyone closes in
shot(87, [{"subject": "woman", "size": "MCU", "az": 50, "el": 0}, {"at": 94, "subject": "butcher", "size": "MCU", "az": 30, "el": -4, "cut": True},
          {"at": 97, "subject": [-0.4, 1.2, 1.4], "size": 6.4, "az": 12, "el": 18, "cut": True}],
     [A("woman", [-2.3, 0.4], 70, expr="determined", item="box"), A("butcher", [-2.2, 2.6], 80, expr="angry", pose="fist"),
      A("seller", [-2.6, 1.6], 60, expr="determined", pose="block"), A("lena", [-3.2, 0.9], 90, expr="cry", pose="cheek"),
      A("jake", [-1.0, 1.8], -90, expr="surprised", do=[act(97, move={"to": [2.6, 1.8], "dur": 2.2, "face": -90})]),
      *[dict(x, do=[act(97, move={"to": [x["at"][0] * 0.4 - 0.3, x["at"][1] * 0.7 + 0.5], "dur": 1.8, "face": 90})], expr="determined") for x in onlookers()]],
     overlays=[{"type": "counter", "at": 98, "until": 101, "from": 0, "to": 10, "text": "+{v}", "y": 0.2, "color": "#ffd23a"}])
# 17 They stood between Jake and Lena like a wall.             low wide from behind Jake: the wall of people
shot(101, [{"pos": [4.0, 1.15, 2.95], "look": [0.2, 1.35, 1.3], "fov": 56}, {"at": 107, "pos": [3.75, 1.05, 2.75], "look": [0.2, 1.45, 1.3], "fov": 50, "dur": 30}],
     [A("jake", [2.7, 1.9], -90, expr="scared"), A("seller", [0.6, 1.4], 90, expr="angry", pose="block"), A("woman", [0.4, 0.4], 90, expr="determined", pose="cross"),
      A("butcher", [0.7, 2.5], 90, expr="angry", pose="cross"), A("lena", [-3.0, 1.2], 90, expr="sad"), *onlookers("determined", walls=True)],
     punch=[109], **{"in": {"type": "whip", "dir": "right"}})
# 18 Someone had already called the police.                   a bystander on the phone
shot(110, [{"subject": "caller", "size": "MCU", "az": 30, "el": 0}],
     [A("caller", [1.6, -1.6], 20, expr="determined", pose="phone", item="phone", talk=[[110, 116]]), *onlookers("determined", walls=True)])
# 19 Two minutes later, sirens.                                police car at the end of the lane, lights going
shot(116, [{"subject": [1.6, 1.2, -8.5], "size": 4.4, "az": -12, "el": -4}, {"at": 119, "subject": [1.5, 1.2, -7.0], "size": 3.8, "az": -6, "el": -6, "dur": 24}],
     [A("cop1", [0.8, -7.7], 10, expr="determined", do=[act(118, move={"to": [0.6, -6.4], "dur": 2.0})]), A("cop2", [2.5, -7.7], -10, expr="determined", do=[act(118, move={"to": [2.4, -6.5], "dur": 2.2})])],
     props=[{"prop": "police_car", "at": [1.6, 0, -9], "rot": -18, "opts": {"on": True}}], **{"in": {"type": "dip", "frames": 8}},
     overlays=[{"type": "title", "at": 116, "until": 119, "text": "2 MINUTES LATER", "y": 0.2}])
# 20 Twenty witnesses told the officers the same thing.        everyone points at Jake; counter
shot(120, [{"subject": [1.6, 1.3, 1.2], "size": 4.8, "az": 30, "el": 8}, {"at": 124, "subject": "cop1", "size": "MS", "az": 60, "el": 2, "dur": 26}],
     [A("cop1", [1.6, -0.2], 0, expr="determined"), A("cop2", [2.4, 0.2], -30, expr="neutral"), A("jake", [2.9, 1.9], -110, expr="nervous", fx="sweat"),
      A("seller", [0.4, 1.4], 90, expr="angry", pose="point"), A("woman", [0.3, 0.3], 70, expr="angry", pose="point"), A("butcher", [0.6, 2.6], 100, expr="angry", pose="point"),
      *[dict(x, pose="point") for x in onlookers("angry", walls=True)[:5]]],
     overlays=[{"type": "counter", "at": 120, "until": 124, "from": 0, "to": 20, "text": "{v} WITNESSES", "y": 0.2, "size": 96}])
# 21 Jake was handcuffed right next to the melon stand.        cuffs on, melons behind him
shot(128, [{"subject": "jake", "size": "MS", "az": -70, "el": 4}, {"at": 135, "subject": "jake", "size": "MLS", "az": -55, "el": 6, "dur": 30}],
     [A("jake", [3.0, 1.7], -60, expr="sad", do=[act(130, pose="cuffed", sfx="cuffs")]), A("cop1", [2.7, 2.6], -40, expr="determined", pose="hold"), A("cop2", [2.4, 0.9], -80, expr="neutral")],
     punch=[130], **{"in": {"type": "whip", "dir": "right"}})
# 22 Lena wasn't alone anymore. ... water ... hug.             warm: people around her
shot(137, [{"subject": "lena", "size": "MS", "az": 40, "el": 2}, {"at": 146, "subject": "lena", "size": "MCU", "az": 30, "el": 0, "dur": 34}],
     [A("lena", [-3.0, 1.2], 70, expr="sad", do=[act(143, item="cup", expr="sad"), act(147, expr="smile", fx="sparkle")]),
      A("woman", [-3.7, 0.5], 60, expr="smile", do=[act(141, pose="present")]), A("e2", [-3.8, 2.0], 110, expr="smile", do=[act(146, pose="hold")]),
      A("seller", [-3.6, 2.1], 120, expr="smile")], **{"in": {"type": "xfade", "frames": 10}})
# 23 Because when you hurt someone in public... the public doesn't stay quiet.   crane up: Jake led away, crowd around Lena
shot(151, [{"subject": [0, 1.4, 0], "size": 6.0, "az": 15, "el": 10}, {"at": 153, "subject": [0, 1.4, -2], "size": 11, "az": 10, "el": 32, "dur": 90, "ease": "linear"}],
     [A("jake", [2.6, 0.8], 180, pose="cuffed", expr="sad", do=[act(152, move={"to": [1.8, -7], "dur": 6})]), A("cop1", [3.2, 1.0], 180, do=[act(152, move={"to": [2.4, -6.8], "dur": 6})]),
      A("cop2", [2.0, 0.4], 180, do=[act(152, move={"to": [1.2, -7.4], "dur": 6})]),
      A("lena", [-2.8, 1.2], 70, expr="smile"), A("woman", [-2.2, 1.7], -110, expr="smile"), A("seller", [-2.3, 0.6], -70, expr="smile"), A("butcher", [-1.9, 2.4], -100, expr="proud"),
      *[A(f"e{i}", [-1.6 + (i % 3) * 0.6, -0.8 + (i // 3) * 1.5], -90, expr="smile") for i in (1, 3, 4, 6, 7)]],
     props=[{"prop": "police_car", "at": [1.6, 0, -9], "rot": -18, "opts": {"on": True}}],
     overlays=[{"type": "title", "at": 158, "text": "SPEAK UP.", "y": 0.2, "size": 72}], **{"in": {"type": "xfade", "frames": 12}})

film = {"title": "The Market", "fps": 30, "width": 1080, "height": 1920, "words": [{"w": w["w"], "s": w["s"], "e": w["e"]} for w in W], "tail": 1.2,
        "cast": cast, "shots": shots,
        "captions": {"y": 0.6, "size": 112, "highlight": ["slap", "silent", "wrong", "police", "sirens", "wall", "handcuffed", "twenty", "ten", "two", "quiet", "everyone"]},
        "audio": "film/mix.wav",
        "sound": {
          "music": [{"cue": "light", "from": {"t": 0}, "to": 25, "gain": -25, "fout": 0.6},
                    {"cue": "tension", "from": 25, "to": 58, "gain": -25, "fin": 0.3, "fout": 0.02, "tail": 0.0},
                    {"cue": "sting", "from": 77, "to": 78, "gain": -21, "tail": 1.5, "fout": 1.2},
                    {"cue": "build", "from": 78, "to": 116, "gain": -24, "hits": [87, 94, 97, 101], "fout": 1.2},
                    {"cue": "warm", "from": 137, "to": "end", "gain": -24, "fin": 1.0, "fout": 1.5}],
          "amb": [{"name": "market", "from": {"t": 0}, "to": {"w": 58, "o": 3}, "gain": -29, "fout": 0.02, "tail": 0.0},
                  {"name": "market", "from": 87, "to": 137, "gain": -31, "excite": 0.7, "fin": 2.0, "fout": 1.0, "seed": 61},
                  {"name": "market", "from": 137, "to": "end", "gain": -32, "fin": 1.0, "seed": 62}],
          "sfx": [{"at": 55, "name": "riser", "args": {"dur": 1.45}},
                  {"at": 58, "name": "slap"},
                  {"at": {"w": 58, "o": 7}, "name": "gasp"},
                  {"at": 59, "name": "heartbeat", "args": {"beats": 6}},
                  {"at": 81, "name": "murmur_rise", "args": {"dur": 3.0}},
                  {"at": 116, "name": "siren", "args": {"dur": 6.5}}]}}
out = os.path.join(HERE, "../../engine/public/film/film.json")
json.dump(film, open(out, "w"), indent=1)
print("shots", len(shots), "->", os.path.normpath(out))
