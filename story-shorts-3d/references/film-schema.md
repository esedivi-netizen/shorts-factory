# film.json (engine/src/engine/film.ts is the source of truth)

```jsonc
{ "fps": 30, "width": 1080, "height": 1920, "tail": 1.2,
  "words": [{"w": "Saturday", "s": 0.3, "e": 0.69}],          // from tts.py
  "cast": { "jake": { "skin": "#f0c6a0", "hair": "spiky", "hairColor": "#1f1a1c", "outfit": "hoodie", "color": "#5b2f3a", "brows": true } },
  "shots": [{
     "start": 7,                                // anchor: word index | {"w": i, "o": frames} | {"t": seconds}
     "set": "market", "setOpts": {}, "look": "day",
     "props":  [{"prop": "police_car", "at": [1.6, 0, -9], "rot": -18, "opts": {"on": true}}],
     "actors": [{"id": "jake", "at": [-1.95, 1.35], "face": -90, "expr": "angry", "pose": "point",
                 "talk": [[29, 35]],             // mouth flaps over these word ranges (true = all words of the shot)
                 "do": [{"at": 55, "pose": "raise"}, {"at": 97, "move": {"to": [2.6, 1.8], "dur": 2.2, "face": -90}},
                        {"at": 130, "pose": "cuffed", "sfx": "cuffs"}]}],
     "cam": [{"subject": "jake", "size": "MCU", "az": -62, "el": 0, "shift": 0.12},
             {"at": 40, "subject": "lena", "size": "MS", "az": 40, "dur": 26}],
     "creep": 0.003, "punch": [47], "kick": [{"at": 58, "g": 1.4}],
     "in": {"type": "whip", "dir": "right"},    // cut | whip | xfade | flash | dip | zoom | wipe (+ "color")
     "ball": {"at": [0, 11], "kicks": [{"at": 14, "to": [2.85, 2.05, -0.1], "dur": 11, "arc": 0.35, "curve": 0.25, "net": true}]},
     "overlays": [{"type": "label", "at": 7, "until": 11, "text": "JAKE", "x": 0.68, "y": 0.27}]
  }],
  "captions": {"y": 0.6, "size": 112, "highlight": ["slap", "police"]},  // or {"mode": "groups", "y": 0.69, "size": 76, "maxWords": 3}
  "finish": {"grain": 0.07, "vignette": 0.42},
  "audio": "film/mix.wav",
  "sound": { "music": [{"cue": "tension", "from": 25, "to": 58, "gain": -25}],
             "amb":   [{"name": "market", "from": {"t": 0}, "to": {"w": 58, "o": 3}, "gain": -29}],
             "sfx":   [{"at": 58, "name": "slap"}] } }
```
Subjects: actor id, `"mark:<name>"`, `"prop:<index>"` or `[x, y, z]`. Positions `[x, z]` or mark names.
Overlay types: stamp, title, counter (`from`, `to`, `text` with `{v}`), arrow, label, map_pin.
Acts also take `"dive": {"dir": -1|1, "dur": 14, "dist": 2.2, "height": 0.55}` (keeper: flies along world x, the card
rolls flat, lands lying; repeat the same act in later shots to keep him down) and `"kick": {"dur": 10}` (the kick pose
animates from that frame; put it 5 f before the ball's kick). Actors seen from behind switch to the back view by
themselves (hair, `backName`, number). Camera subject `"ball"` follows the shot's ball. The same `ball` spec in
consecutive shots = one continuous ball (kicks use absolute anchors).
`"captions": {"mode": "groups"}` = the reference style: 1-3 word phrases in sentence case with punctuation, lower third.
