# CLAUDE.md: read this instead of exploring the repo

## Effort tiers (pick the lowest tier that fits)
| Tier | Use for | Model / effort | Budget rules |
|---|---|---|---|
| **L1 Lite** (default) | New episode from a template, script or fact edits, timings, captions, colours, README/docs text | haiku or sonnet, low | Read only the file being changed. No exploration. One edit pass, no re-reads. Reply in 3 lines or fewer. |
| **L2 Standard** | Changes to one renderer feature (a stamp, a card, an SFX, a caption style) | sonnet, medium | `grep -n` for the function, then read only its line range with `sed -n A,Bp`. Never read a whole renderer. |
| **L3 Deep** | New pipeline, `three_d/`, cross-file refactor, performance, or debugging a broken render | opus, high | Only when the prompt says "deep" or L2 failed. Plan in 5 bullets max first. |

## Token rules (always on)
- Trust the map below. Do not run `ls`/`find`/`cat` to rediscover it.
- Never open `assets/`, `out/`, `*.mp4`, `*.wav`, `*.ipynb` or episode `img/` folders (big or binary).
- Edit with exact replacements. Do not re-read a file to check an edit.
- Test explainers cheaply: `LIMIT_S=3 python explainer/render.py <episode.py> out/test.mp4`.
- Batch: when a prompt has several tasks, do them all in one pass and one commit.
- Report changes as one line per file, nothing more.

## Repo map
- `skit/skit.py` (604 lines): `Char` class L74, `view` (360 photo crop) L44, `subtitle` L262, `stamp` L278, `counter` L292, `coffee_insert` L307, cards `card_era` L333 / `card_parchment` L343 / `card_black` L368, `tts_lines` L375, music `harpsichord` L398 / `lofi` L419, `main` L436.
  Run: `python skit/skit.py skit/episodes/<ep>.py out/<ep>.mp4`
- `skit/episodes/coffee.py`: the skit template. `CHARS` (`Char(name, kokoro_voice, outfit, skin, coat, hair, ...)`), `SCENES` (bg 360 photo, yaws, grade, counter, ambience, music, pair), then beats (`who`, `say`, `mood`, extras).
- `explainer/render.py` (406 lines): `load_scene_image` L40, `render_bg` L83, `shake_at` L109, `build_chunks` L121, `caption_image` L152, `draw_captions` L190, `gradient_text_badge` L215, `era_stamp` L237, `red_stamp` L251, `scoreboard` L262, `make_overlay` L281, `draw_overlays` L307, `build_audio` L340, `main` L374.
- `explainer/episodes/golden_goal/`: the explainer template. `script.txt` (voiceover), `episode.py` (`WATERMARK`, `KEYWORDS`, `SCENES` via `S(t0, t1, img, zoom, focus, pan, flash)`, overlays), `wikimedia_picks.txt` (image sources), images in `img/` (git-ignored).
  Run: `python common/voiceover.py <ep_dir> am_michael`, then `python explainer/render.py <ep_dir>/episode.py out/<ep>.mp4`
- `common/sfx.py`: `whoosh impact whistle scratch pop crowd riser music_bed mix` (48 kHz, synthesised).
- `common/voiceover.py`: Kokoro TTS, writes the voice wav and timings.json.
- `three_d/test_render.py`: Blender/MakeHuman, work in progress (L3 only).
- `docs/playbook.md`: style rules (hook in 0–3 s, a cut every 1.2–2.7 s, one-word caps captions for explainers). Read only the section you need.
- Moods: neutral bored dead hopeful shock angry annoyed proud disgust blank stern sheepish.

Line numbers drift: if a `sed -n` range misses, `grep -n "def <name>"` once and continue.

## Installed animation toolkit
- 2D/video: moviepy, opencv-python-headless, Pillow, ffmpeg. 3D: `bpy` (Blender 5.x as a module, `requirements-3d.txt`), trimesh.
- Audio: Kokoro (many voices, one per character), pydub for mixing, `common/sfx.py` for synthesised effects.
- Headless Blender has no GPU: render with `scene.render.engine="CYCLES"`, `scene.cycles.device="CPU"`, low samples (4–16). Workbench and EEVEE fail.
- manim is not installed (needs system pango/cairo libraries).
- Lip sync: `assets/rhubarb/rhubarb -q -f json -o out/x.json voice.wav` gives `mouthCues` (letters A–H, X = rest) to drive mouth shapes.
- Cut-outs: `rembg.remove(img, session=new_session("u2netp"))` returns an RGBA image (fast, small model).
- Rigging: Blender's built-in Rigify add-on is available in bpy (`addon_utils.enable("rigify")`) to auto-rig a character skeleton.
- Talking object (googly eyes + lip sync): `python common/talking_object.py OBJ.png "line" out/x.mp4 [--voice am_puck] [--bg assets/bg/x.jpg] [--wav v.wav] [--no-rembg] [--eyes-y 0.38] [--eye-size 0.17]`. Photo in, rembg cut-out, Rhubarb mouth, 1080x1920 mp4. Library: `make_video(obj, wav, out, ...)`.

## Reference Video Analysis Tools
- **YOLOv8** (`from ultralytics import YOLO`): object/person detection, pose estimation from video frames.
- **Librosa** (`librosa.onset_detect, librosa.feature.tempogram`): beat/tempo detection, rhythm analysis from audio.
- **OpenCV optical flow** (`cv2.calcOpticalFlowFarneback`): motion direction and speed between frames.
- **Torch + torchvision** (`torchvision.models`): pre-trained vision models for classification.
- **Whisper** (already in assets): transcription with timestamps.
- **Example:** `python3 common/analyze_reference.py ref.mp4` → extract pose, objects, beats, speech timing.

## Vision/Style Analysis (Additional)
- **Open-CLIP**: classify video mood/style without needing a GPU-heavy model
- **Timm**: 500+ pretrained vision models (ResNet, ViT, etc.) for feature extraction
- **Kornia**: geometric transforms, warping, distortion effects on video frames
- **Scikit-image**: morphological ops, denoising, edge detection from frames
- **Librosa + Resampy**: beat/onset detection, audio resampling for sync

## Full workflow example:
```bash
python common/analyze_reference.py myvideo.mp4 --out ref.json  # extract timing, objects, beats
python common/talking_object.py obj.png "speech" out.mp4 --bg assets/bg/x.jpg  # render talking object
# Then use timings from ref.json to sync cuts in moviepy
```

## process3d ("how it's made in your backyard" 3D Shorts)
- `process3d/README.md`: the format guide, measured from the references, plus the workflow. Engine `engine/{lib,overlay,main}.js` (three.js, headless Chromium).
- Episode template: `process3d/episodes/glass/` (`script.txt`, `episode.js`: stations, `upd` animations, camera `K()`, labels `L()`, sfx cues).
- Run: `python3 process3d/tools/voice.py <ep_dir>` → `node process3d/tools/render.mjs cues <ep>` → `python3 process3d/tools/mix.py <ep>` → `node process3d/tools/render.mjs video <ep>` (about 0.6 s per frame). Look-dev: `process3d/tools/sheet.sh <ep> out.jpg`.

## story-shorts-3d (cartoon-in-3D-set football Shorts)
- `story-shorts-3d/`: the Remotion + three.js engine and skill. Read `SKILL.md`, then `references/viral-playbook.md` and `references/character-likeness.md`.
- Stories: `stories/anfield/` (Liverpool vs Blind FC, finished), `stories/kaiser/kits.py` (club kits with original badges). Helpers: `stories/lib/football.py`.
- Setup: `cd story-shorts-3d/engine && npm install`. Tools: `audio/listen.py` (SFX timeline), `tools/transcribe.py` + `tools/align.py` (sherpa ASR), `tools/splice.py` (patch re-rendered ranges).
- Brand: `@footballese` (`film.brand.handle`, `"@FOOTBALLESE"` boards and banners, `subscribe` overlay).
