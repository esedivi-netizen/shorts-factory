---
name: story-shorts-3d
description: Makes finished 9:16 story Shorts (45–90 s) in the "2D cartoon characters inside lit 3D sets" style — flat ink-outlined characters on camera-facing cards, painted 3D locations with real sun, shadows, depth of field and ink lines, a measured camera grammar (glides, creep, punch-ins, impact kicks, whips), one-word pop or phrase captions, football / penalty scenes (stadium, ball physics, keeper dives, net bulge), a per-frame collision lint gate, open-source TTS voice-over with exact word timings, synthesized SFX + music, and a loudness-mastered MP4. Everything renders locally (Remotion + three.js), no video-generator credits. Use when the user wants a story video, animated Short, cartoon story, "make a video of …", a script turned into a video, or a cast sheet / storyboard in this style.
---

# Story Shorts 3D

One command chain turns a script into a finished Short:

```
script.txt ──tts.py──► voice.wav + words.json ──make_film.py──► film.json ──render.mjs──► picture
                                                       └──────mix.py──► mix.wav ──────────┘──► MP4 ──qa.py──► PASS
```

Everything is anchored to the **words** of the voice-over: every cut, camera move, expression, prop animation and
sound lands on a word index. Change the script → re-run TTS → the whole film re-times itself.

## Layout

| path | what |
|---|---|
| `engine/` | Remotion project. `src/engine/*` = the 3D engine, `src/Film.tsx` = the film composition |
| `engine/scripts/render.mjs` | `still <frames>` / `video` / `comp <id>` renders (software WebGL, no GPU needed) |
| `engine/scripts/frames.py`, `sheet.py`, `qa.py` | contact-sheet frames, montage, final QA gate |
| `audio/tts.py` | Kokoro TTS (GitHub-hosted model) with exact word timings |
| `audio/sfx.py`, `music.py`, `mix.py` | synthesized SFX library, mood cues, mixer + mastering |
| `stories/<name>/` | one folder per video: `script.txt`, `make_film.py`, `build/` |
| `references/` | style bible, camera grammar, film.json schema, asset catalogue |

## Workflow (follow in order)

1. **Story + script** (`stories/<name>/script.txt`). 140–190 words ≈ 50–65 s. Hook in the first sentence; a turn
   at 40–50 %; a payoff line at the end. One line per take: `tag: text [gap]`; `n:` narrator, other tags = character
   voices. Short sentences. Spell numbers as words ("Two minutes later") — captions highlight them anyway.
   Original stories only; never copy another channel's script or characters. Sensitive content (violence, abuse):
   imply it — show the build-up and the reactions, cut away on the moment, never show the hit or play it for laughs,
   and land on consequences.
2. **Voice**: `python3 audio/tts.py stories/<name>/script.txt --out stories/<name>/build --voices n=af_heart,jake=am_fenrir,lena=af_sky --speed 1.1`
   then copy `voice.wav` to `engine/public/film/`. (First time only: download the model, see *Setup*.)
   Print the word list with indices — you author the film against it.
3. **Film** (`stories/<name>/make_film.py` → `engine/public/film/film.json`): cast, one entry per shot (set, actors,
   acts, camera keys, transition, overlays), and the `sound` plan. Read `references/camera-grammar.md` and
   `references/film-schema.md` first; copy `stories/market/make_film.py` as the template.
4. **Lint (error gate)**: `node engine/scripts/render.mjs lint` must print `lint: clean`. It walks EVERY frame and
   reports the lens inside a prop / car / wall / person, actors inside props or each other, the ball through a post,
   the framed head leaving the frame, lens snaps and overlapping camera keys. Fix each line (see camera-grammar.md
   "Error-proofing"), re-run until clean (~1 min).
5. **Look-dev pass**: `node engine/scripts/render.mjs still $(python3 engine/scripts/frames.py engine/public/film/film.json) --scale 0.4 --out out/sheet`
   then `python3 engine/scripts/sheet.py out/sheet out/sheet.png 6 240` and LOOK at it. Fix: cropped heads, faces
   blocked by foreground props, camera inside a prop/wall, actors off-frame, missing poses. Iterate (≈3 min / pass).
6. **Mix**: `cd audio && python3 mix.py ../engine/public/film/film.json --stems ../stories/<name>/build/stems`
   (prints the event log and loudness). Check the short-term loudness timeline if a section matters (silences!).
7. **Render**: `node engine/scripts/render.mjs video --conc 4 --props '{"height":1280}' --out out/<name>-720p.mp4`
   (≈ 2 s/frame on 4 CPUs without GPU; a 56 s film ≈ 55 min). Full 1080×1920: drop `--props` (≈ 2× longer).
   Never use fractional `--scale` for video (non-integer sizes abort at the stitch step) — use `height`.
8. **QA**: `python3 engine/scripts/qa.py out/<name>-720p.mp4 engine/public/film/film.json` must print no FAIL; look
   at the contact sheet it writes. Then deliver the MP4.

## Videos already made (start here)
`stories/README.md` lists every finished video with its brief, settings and status. `bash stories/build.sh <name>`
rebuilds one end to end (voice -> film -> lint -> mix -> render -> QA) from `stories/<name>/video.json`. For a new video,
copy the closest story folder and follow its VIDEO.md.

## Viral formula (read before writing any script)
`references/viral-playbook.md`: measured from a 12M-view Short in this style. A mid-action transgression hook in the
first 3 s, 5 stacked open loops, 3.4 words/s with zero dead air, a camera that never stops, hero-prop ECUs, a
"You see, in real life..." explainer turn, and a **seamless loop ending** (the last line runs into the first line, the
last shot = the first composition). `qa.py` checks pace, dead air and the loop match.
Likeness of real players / characters (hair silhouette, kit, signature detail, series formats): `references/character-likeness.md`.
Footballer motion + SFX helpers: `stories/lib/football.py` (dribble, strike, keepy_ups, tackle_slide). Study a
reference's sound with `python3 audio/listen.py ref.mp4` (a sound-event timeline).

## Rules that make it better than the references

- **Camera**: never static. Every hold creeps (0.15–0.35 %/frame), moves are symmetric smootherstep glides of
  18–40 frames, punch-ins on key words, impact kicks on hits, dutch roll 4–8° only for menace/instability.
  Average shot length 1.5–3.5 s; cut on the word (picture leads the word by 2 frames).
- **Coverage**: alternate sizes (never two same-size shots in a row of the same person); shot/reverse-shot for
  dialogue with the camera on the side each actor faces; a wide every 4–6 shots to re-establish geography.
- **Staging = geography**: plan positions once (top-down, x right, z toward camera) and keep them consistent; move
  people with `move` acts instead of teleporting between shots.
- **Characters act on the word**: expressions/poses change on the word that motivates them; talkers get `talk`
  ranges so mouths flap on their own lines only.
- **Sound**: every transition and overlay has its sound automatically; author the story beats (hits, sirens,
  silence). Silence is a tool: cut music + ambience dead on the shock moment, let a heartbeat or room tone carry it.
- **Captions**: one word, Montserrat 900, white + thick black stroke, pop-in, keywords/numbers yellow (`captions.highlight`);
  or `"mode": "groups"` for the sports/story reference look (1-3 word phrases, sentence case, lower third).
- **Zero visual errors**: the engine never lerps the camera through a subject (orbital glides), slides the lens out
  of solids and people every frame, poses the world before the camera, and the lint gate proves it on every frame.
- **Sports**: the `penalty` set + `ball` + `dive` / `kick` acts + back views reproduce the football reference grammar
  (orbit to behind the kicker, ball chase, net bulge, crowd jump, scoreboard flip, body wipe). See
  `stories/penalties/make_film.py`.

## Setup (once per machine)

```
cd engine && npm install
pip install kokoro-onnx soundfile scipy numpy onnx
mkdir -p tts_models && cd tts_models
curl -LO https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/kokoro-v1.0.onnx
curl -LO https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/voices-v1.0.bin
python3 ../audio/tts.py --expose kokoro-v1.0.onnx     # adds the duration output -> exact word timings
```
Rendering uses the system Chromium headless shell with `--gl=swangle` (set `CHROME=` to override the path).

## Credits

Ink, lens-blur, grade and two-tone shading modules and `audio/dsp.py` / `instruments.py` are adapted from
mromidev/claude-animated-shorts (MIT, see `licenses/UPSTREAM-MIT.txt`). Montserrat: SIL OFL. Kokoro-82M: Apache-2.0;
kokoro-onnx: MIT. Everything else is original to this skill.
