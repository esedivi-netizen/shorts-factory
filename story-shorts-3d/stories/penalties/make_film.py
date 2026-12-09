#!/usr/bin/env python3
"""Ronaldo vs Messi - one penalty each (~20 s). Cartoon caricatures in generic kit colours only (no crests, no real
club / sponsor marks). Anchors are word indices into build/words.json; frames = round(s * 30) - 2.

Staging (top-down, x right, z toward the pitch): goal line z = 0 (goal centred at x = 0), spot (0, 11).
Seen from behind the kicker (camera at +z looking -z), screen right = world +x.
  Ronaldo: wide stance at (-0.9, 13.6) -> run (stutter) -> strikes top RIGHT corner (+x). Keeper dives LEFT (-x).
  Messi:   (-0.7, 12.9) -> slow walk-up, waits for the keeper to dive LEFT -> rolls it RIGHT (+x), low."""
import json, os
HERE = os.path.dirname(os.path.abspath(__file__))
W = json.load(open(os.path.join(HERE, "build/words.json")))
FPS = 30
fr = lambda i, o=0: max(0, round(W[i]["s"] * FPS) - 2 + o)

cast = {
  "ronaldo": {"skin": "#d9a27a", "hair": "side", "hairColor": "#2a1d16", "outfit": "jersey", "color": "#c8102e", "color2": "#1f7a3a", "number": "7", "backName": "RONALDO", "build": "tall", "height": 1.84, "brows": True, "blush": True, "pants": "#1f7a3a"},
  "messi":   {"skin": "#e8b48e", "hair": "fringe", "hairColor": "#5a3a22", "beard": "#5a3a22", "outfit": "jersey", "color": "#7db4e6", "color2": "#ffffff", "stripes": True, "number": "10", "backName": "MESSI", "height": 1.66, "brows": True, "blush": True, "pants": "#1d1d2b"},
  "keeper":  {"skin": "#c98f68", "hair": "short", "hairColor": "#1c1412", "outfit": "jersey", "color": "#f2c230", "color2": "#1c1c1c", "number": "1", "backName": "KEEPER", "brows": True, "blush": True, "pants": "#1c1c1c"},
}

def A(id, at, face=0, **k): return {"id": id, "at": at, "face": face, **k}
def act(at, **k): return {"at": at, **k}

# ---- timing (words): 14 BANG = Ronaldo's strike, 21 dives = keeper commits, 24 Messi = Messi's touch
R_KICK = 14; M_KICK = 24
CHEER = [[fr(R_KICK, 6), fr(R_KICK, 6) + 75], [fr(M_KICK, 20), fr(M_KICK, 20) + 80], [fr(31), fr(31) + 90]]
SCORES = [[0, 0, 0], [round(9.75 * FPS), 1, 0], [round(15.8 * FPS), 1, 1]]
SET = {"home": "RONALDO", "away": "MESSI", "title": "PENALTY SHOOTOUT", "sub": "FRIENDLY CHALLENGE", "clock": "PENS",
       "cheer": CHEER, "scores": SCORES}

BALL_R = {"at": [0, 11], "kicks": [{"at": R_KICK, "to": [2.85, 2.05, -0.1], "dur": 11, "arc": 0.35, "curve": 0.25, "net": True}]}
BALL_M = {"at": [0, 11], "kicks": [{"at": M_KICK, "to": [2.3, 0.11, -0.12], "dur": 21, "arc": 0.0, "curve": 0.0, "net": True}]}
BALL_SPOT = {"at": [0, 11], "flecks": False}

# keeper: set + bounce, then the dive (same act in every shot after it, so he stays down across the cut)
def keeper(dive_at=None, dive_dir=-1, expr="determined"):
  do = [act(dive_at, dive={"dir": dive_dir, "dur": 14, "dist": 2.2, "height": 0.55}, expr="shocked")] if dive_at is not None else []
  return A("keeper", "keeper", 0, pose="keeper", expr=expr, do=do)

def ronaldo_kick_acts():
  return [act({"w": 12, "o": -3}, move={"to": [-0.55, 12.25], "dur": 0.45, "gait": "run", "face": 180}, expr="determined"),
          act({"w": 13, "o": 6}, move={"to": [-0.3, 11.36], "dur": 0.38, "gait": "walk", "face": 180}),
          act({"w": R_KICK, "o": -5}, kick={"dur": 10})]

def messi_kick_acts():
  return [act(19, move={"to": [-0.45, 11.85], "dur": 1.0, "gait": "walk", "face": 180}, expr="determined"),
          act({"w": 23, "o": -2}, move={"to": [-0.28, 11.36], "dur": 0.3, "gait": "walk", "face": 180}),
          act({"w": M_KICK, "o": -5}, kick={"dur": 10})]

shots = []
def shot(start, cam, actors, **k): shots.append({"start": start, "set": "penalty", "setOpts": SET, "cam": cam, "actors": actors, **k})

# 1  "Ronaldo versus Messi. Penalties!" - two-shot at the spot, low; on "Penalties" crane up and back: goal, keeper, crowd
shot(0, [{"subject": [0, 1.3, 15.0], "size": 3.0, "az": 10, "el": -4},
         {"at": 3, "subject": [0, 1.5, 11.5], "size": 7.5, "az": 4, "el": 11, "dur": 30}],
     [A("ronaldo", [-0.5, 15.0], 15, expr="smug", pose="hips"), A("messi", [0.5, 15.05], -15, expr="smile", pose="stand"), keeper()],
     ball=BALL_R, creep=0.0025,
     overlays=[{"type": "title", "at": 0, "until": 3, "text": "RONALDO  vs  MESSI", "y": 0.16, "size": 66}])
# 2  "One shot each." - the scoreboard, 0-0, clock running (double-exposure dissolve in, like the reference)
shot(4, [{"subject": [12.0, 16.6, -17.5], "size": 13, "az": -8, "el": 4}], [], ball=BALL_R, creep=0.0028, **{"in": {"type": "xfade", "frames": 12}})
# 3  "Ronaldo steps up. The run-up... the stutter... BANG!" - MS in front of him, ORBIT 180 to behind him (the
#    reference's signature move), follow the run-up, then chase the ball into the top corner (camera rises + pushes)
shot(7, [{"subject": "ronaldo", "size": "MS", "az": 180, "el": 2},
         {"at": 10, "subject": "ronaldo", "size": "MS", "az": 0, "el": 7, "dur": 20},
         {"at": {"w": 12, "o": -3}, "subject": "ronaldo", "size": "MLS", "az": 0, "el": 10, "dur": 14, "track": True},
         {"at": R_KICK, "subject": "ball", "size": 5.0, "az": 0, "el": 14, "dur": 22, "ease": "glide", "track": True}],
     [A("ronaldo", [-0.9, 13.6], 180, pose="hips", expr="determined", do=ronaldo_kick_acts()), keeper({"w": R_KICK, "o": 1}),
      A("messi", "wait", 200, expr="neutral")],
     ball=BALL_R, kick=[{"at": R_KICK, "g": 0.7}], creep=0.002)
# 4  "Top corner!" - Ronaldo wheels away to celebrate toward the camera; ball in the net, keeper down, crowd up
shot(15, [{"subject": "ronaldo", "size": "MLS", "az": 8, "el": -6, "track": True, "orbit": 10}],
     [A("ronaldo", [-0.3, 11.36], 0, expr="laugh", do=[act(15, move={"to": [-1.4, 13.9], "dur": 0.7, "gait": "run", "face": 0}), act({"w": 16, "o": 4}, pose="celebrate", hop=True)]),
      keeper({"w": R_KICK, "o": 1}), A("messi", "wait", 200, expr="shocked")],
     ball=BALL_R, punch=[16], **{"in": {"type": "zoom", "frames": 7}})
# 5  scoreboard flips 1-0
shot({"t": 9.6}, [{"subject": [12.0, 14.4, -17.5], "size": 11, "az": -8, "el": 4}], [], ball=BALL_R, creep=0.004, **{"in": {"type": "whip", "dir": "right", "frames": 6}})
# 6  "Now Messi. The keeper dives left... and Messi just rolls it right." - foreground-body wipe in; MS of Messi,
#    orbit to behind him, widen to see the keeper commit, then follow the slow roll into the other corner
shot(17, [{"subject": "messi", "size": "MS", "az": 200, "el": 2},
          {"at": {"w": 17, "o": 6}, "subject": "messi", "size": "MS", "az": 0, "el": 7, "dur": 20},
          {"at": 20, "subject": [-0.2, 1.1, 7.5], "size": 7.5, "az": 0, "el": 16, "dur": 24},
          {"at": M_KICK, "subject": "ball", "size": 3.2, "az": 0, "el": 13, "dur": 22, "ease": "glide", "track": True}],
     [A("messi", [-0.7, 12.9], 180, expr="neutral", do=messi_kick_acts()), keeper({"w": 21, "o": 0}), A("ronaldo", "wait", 200, expr="smug")],
     ball=BALL_M, creep=0.0018, **{"in": {"type": "wipe", "dir": "right", "frames": 10, "color": "#c8102e"}})
# 7  Messi celebrates (arms out, toward the camera); keeper on the turf behind
shot({"w": 28, "o": 12}, [{"subject": "messi", "size": "MLS", "az": -10, "el": -6, "track": True, "orbit": -10}],
     [A("messi", [-0.28, 11.36], 0, expr="grin", do=[act({"w": 28, "o": 12}, move={"to": [0.8, 13.4], "dur": 0.6, "gait": "run", "face": 0}), act({"w": 28, "o": 26}, pose="celebrate", hop=True)]),
      keeper({"w": 21, "o": 0}), A("ronaldo", "wait", 200, expr="surprised")],
     ball=BALL_M, **{"in": {"type": "zoom", "frames": 7}})
# 8  "One all." - scoreboard flips 1-1
shot({"t": 15.55}, [{"subject": [12.0, 14.4, -17.5], "size": 11, "az": -8, "el": 4}], [], ball=BALL_M, creep=0.004, punch=[29], **{"in": {"type": "whip", "dir": "left", "frames": 6}})
# 9  "Who wins this?" - face to face over the ball on the spot, slow orbit + push, crowd chanting
shot(31, [{"subject": [0, 1.2, 11.0], "size": 4.3, "az": -18, "el": 3, "orbit": 7},
          {"at": 33, "subject": [0, 1.25, 11.0], "size": 3.8, "az": -12, "el": 2, "dur": 26}],
     [A("ronaldo", [-0.6, 11.05], 90, expr="smug", pose="hips"), A("messi", [0.6, 10.95], -90, expr="determined"),
      A("keeper", [0.3, 0.6], 0, pose="keeper", expr="worried")],
     ball=BALL_SPOT, creep=0.0022, **{"in": {"type": "xfade", "frames": 10}})

film = {"title": "Ronaldo vs Messi - Penalties", "fps": FPS, "width": 1080, "height": 1920,
        "words": [{"w": w["w"], "s": w["s"], "e": w["e"]} for w in W], "tail": 2.6,
        "cast": cast, "shots": shots,
        "captions": {"mode": "groups", "y": 0.69, "size": 76, "maxWords": 3, "highlight": ["bang", "penalties", "corner"]},
        "finish": {"grain": 0.07, "vignette": 0.42},
        "audio": "film/mix.wav",
        "sound": {
          "music": [{"cue": "build", "from": {"t": 0}, "to": {"w": R_KICK, "o": -1}, "gain": -27, "hits": [3, 7], "fout": 0.05, "tail": 0.05},
                    {"cue": "sting", "from": R_KICK, "to": 15, "gain": -23, "tail": 1.4, "fout": 1.0},
                    {"cue": "tension", "from": 17, "to": {"w": M_KICK, "o": -1}, "gain": -27, "fin": 0.4, "fout": 0.05, "tail": 0.05},
                    {"cue": "warm", "from": 29, "to": "end", "gain": -26, "fin": 0.5, "fout": 1.4}],
          "amb": [{"name": "stadium", "from": {"t": 0}, "to": "end", "gain": -27, "fin": 0.4, "fout": 1.2, "excite": 0.4}],
          "sfx": [{"at": {"t": 0.05}, "name": "whistle", "gain": -24},
                  {"at": {"w": 12, "o": -6}, "name": "whistle", "gain": -21},
                  {"at": R_KICK, "name": "ball_kick", "o": 0.0},
                  {"at": R_KICK, "name": "net_swish", "o": 0.42},
                  {"at": R_KICK, "name": "roar", "o": 0.5, "args": {"dur": 3.2}},
                  {"at": {"w": 21, "o": 2}, "name": "whoosh", "gain": -26, "args": {"dur": 0.4}},
                  {"at": 18, "name": "whistle", "gain": -22, "o": 0.6},
                  {"at": M_KICK, "name": "ball_kick", "args": {"hard": 0.5}, "gain": -18},
                  {"at": M_KICK, "name": "net_swish", "o": 0.78, "gain": -22},
                  {"at": M_KICK, "name": "roar", "o": 0.85, "args": {"dur": 3.0, "seed": 41}},
                  {"at": 31, "name": "roar", "gain": -24, "args": {"dur": 3.2, "seed": 44, "peak": 0.8}}]}}
out = os.path.join(HERE, "../../engine/public/film/film.json")
json.dump(film, open(out, "w"), indent=1)
print("shots", len(shots), "->", os.path.normpath(out), " frames", round((W[-1]["e"] + film["tail"]) * FPS))
