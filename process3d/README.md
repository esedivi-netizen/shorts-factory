# process3d: "how it's made in your backyard" 3D Shorts

A pipeline for the 3D process-explainer format ("this vase was a bucket of sand yesterday", "how gold bars are
made", "a shipping-container pool"): semi-realistic 3D props in one backyard set, a camera that glides from station
to station, a one-word caption, coloured top labels for key terms and numbers, and a fast narrator.
It renders locally with three.js in headless Chromium (software WebGL, no GPU), at about 0.6 s per 1080×1920 frame on 4 CPUs.

```
script.txt ─voice.py─► voice.wav + words.json ─episode.js─► render.mjs cues ─► cues.json ─mix.py─► mix.wav
                                                  └──────────► render.mjs video ─────────────────────► out/<ep>.mp4
```

## Commands (run from the repo root)
```bash
python3 process3d/tools/voice.py process3d/episodes/glass am_michael 1.15     # voice + word timings, prints word indices
node process3d/tools/render.mjs still glass 0.5,12,30 --h 960                 # look-dev stills -> process3d/out/stills
process3d/tools/sheet.sh glass /tmp/sheet.jpg 24                              # contact sheet of the whole film
node process3d/tools/render.mjs cues glass && python3 process3d/tools/mix.py glass   # sound plan -> mix.wav
node process3d/tools/render.mjs video glass --workers 3                       # 1080x1920 mp4 (about 18 min per minute of film)
node process3d/tools/render.mjs video glass --from 20 --to 26 --out process3d/out/t.mp4   # re-render one range
```
Setup (once): `cd process3d && npm install` (three.js), then `python3 process3d/tools/fetch_assets.py` (43 MB of CC0 Poly Haven sky, textures and models listed in `assets.json`, saved to `ph/`; needs `api.polyhaven.com` + `dl.polyhaven.org`). Without them the engine falls back to procedural looks. Add `&lite` to the page URL for fast previews without post-processing. Playwright and Chromium are already installed; Kokoro uses
`assets/kokoro/`. `pip install pyloudnorm` is optional (exact LUFS mastering).
Live preview with sound: serve the folder (`python3 -m http.server -d process3d`), open
`/engine/index.html?ep=glass&w=540&h=960&play` and click.

## Files
| path | what |
|---|---|
| `engine/lib.js` | math and easing, procedural textures, `backyard()` set, props (tables, buckets, tub, piles, clock...), particles (`grainStream`, `sparkles`, `steam`, `shards`), `CamRig` |
| `engine/overlay.js` | caption, label, arrow, stamp, magnifier ring, watermark, vignette, flash |
| `engine/assets.js` | loads `ph/` assets: `pbr(name)` materials, `model(name, parent, {height})`, sky photo (HDRI) |
| `engine/post.js` | realism pass: ambient occlusion, bloom, depth of field (auto focus on the look point), grade + grain, motion blur by sub-frames |
| `engine/main.js` | builds the episode, renders time t (`window.renderAt`), magnifier pass |
| `episodes/<ep>/episode.js` | stations, props, animation (`upd` functions of t), camera keys, labels, arrows, lens, sound cues |
| `tools/voice.py`, `mix.py`, `render.mjs`, `sheet.sh` | voice, sound, render, contact sheet |

## Realism stack
Photographed sky as background and light (rotated so its sun matches the key light), photo-scanned PBR materials, CC0 models,
rounded box edges, instanced lawn blades with mowing stripes, a shadow map that follows the camera, ambient occlusion
for contact shadows, bloom, depth of field, a filmic grade with grain, and adaptive motion blur (3–5 sub-frames when the
picture moves more than about 7 px per frame). Cost: about 1.2 s per 1080p frame on 3 workers (vs 0.6 s before).

## The format (measured from 7 reference Shorts)
- **Shape:** 9:16, 30 fps, 60–90 s, one location (a striped lawn, a white picket fence, neighbours' houses with blue
  shutters, round trees). Each step of the process has its own *station* in the yard.
- **Hook (0–3 s):** show the finished thing and make the claim in one sentence ("This glass vase was a bucket of beach
  sand yesterday."). Second sentence: "And you can make one in your backyard." plus a wide shot of the whole yard.
- **Body:** 10–15 steps, one sentence each: an action and its reason ("so...", "which..."). Add a number, temperature
  or time label every 5–10 s. Put one *what goes wrong* beat at about 75 % (it cracks, it dissolves, it's fake).
- **Ending:** the product again, in the same framing as the first shot (seamless loop), with a stamp ("REAL").
- **Pace:** 190–210 words/min with almost no dead air (0.1 s between sentences).
- **Camera:** never static. Smooth 0.5–1.0 s glides between stations, a slow creep on every hold, a punch-in on the
  key word, hard cuts only for time jumps and reveals. Roughly one new camera position per sentence.
- **Text:** one word at a time, Title Case, white with a thick black outline at 60 % height; a 1–3 word
  CAPS label at the top (yellow by default; orange for heat, blue for water and cold, green for good, red for bad).
- **Devices:** a yellow arrow onto a detail, a magnifier for tiny things, a spinning clock plus "+12 HOURS" for
  time jumps, a thermometer for temperatures, sparkles on the finished product.
- **Sound:** an upbeat bed ducked under the voice, a pop on every label, a whoosh on every glide, foley for every
  action (pour, splash, fire, sizzle, shatter, tink), and silence on the shock moment.

## What makes ours better than the references
Seamless loop ending, a cut on every motivated word, a rewind gag after the failure beat, day→night→morning for
time jumps, stats on screen more often, per-action foley, a ducked and mastered mix, and every frame a pure function
of time, so any range re-renders exactly.

## New episode checklist
1. Copy `episodes/glass` → `episodes/<new>`. Write `script.txt` (hook, 12–15 steps, a failure beat, a loop ending).
2. `voice.py` → note the word indices. Anchor everything to `w(i)` (start of word i), never to raw seconds.
3. Lay out stations (`const X = [x, 0, z]`) left to right across the lawn (x -4..5, z -3.5..1.6), with the hero table at the front.
4. Build props from the lib. Animate in `upd` functions of t with `seg/smooth/outBack/pulse`.
5. Camera keys: `K(w(i), station, offset, lookOffset, {d, cut, fov})`. Then labels `L(i, j, 'TEXT', color)`, arrows, lens, sfx.
6. Contact sheet → fix framing → `cues` + `mix.py` → `video`. Look at the frames of the final file before posting.
