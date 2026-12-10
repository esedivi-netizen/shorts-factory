---
name: make-short
description: Produce a vertical 1080x1920 Short/Reel/TikTok with this repo's free, code-only pipeline — a no-narrator character skit ("X: Now vs. Then..."), a narrated fact explainer (FIFA golden-goal style), or realistic 3D characters (Blender + MakeHuman). Use when the user asks for a new short, skit, explainer, episode, topic ideas, 3D character, or to continue the coffee 3D skit / golden-goal explainer.
---

# make-short — per-video playbook for shorts-factory

Everything here is **free and open-source, rendered by code**. Read this whole file before starting a video.

## Hard rules (the owner set these — do not break them)
- **No ElevenLabs, no Flashloop, no paid generators.** Even if those connectors are present. Free GitHub/open-source code only.
- Voices: **Kokoro** (local, `assets/kokoro`). Music and SFX: synthesised in `common/sfx.py` (no stock-audio sites).
- **Never remove watermarks** (Getty, Shutterstock, etc.) or use watermarked previews, even for "private" videos. Use CC0/free images (Poly Haven, Wikimedia Commons with credits) or files the user uploads.
- Don't spoof browser user-agents to get around rate limits. Use an honest UA and back off.
- Never ask for API keys in chat; use the environment's credential form.
- Commit on a `claude/...` branch, open a PR, let the owner merge.

## 0. Setup (every fresh machine)
```bash
pip install -r requirements.txt          # kokoro-onnx soundfile numpy scipy pillow
pip install bpy                          # only for three_d/ (Blender 4.x/5.x as a Python module)
bash setup_assets.sh                     # Kokoro model, Poly Haven 360 photos, MakeHuman data -> assets/
```
`assets/` and `out/` are gitignored. Hosts needed: github.com (+ release downloads), dl.polyhaven.org / api.polyhaven.com, pypi. Optional: commons.wikimedia.org / upload.wikimedia.org (rate-limits hard — be patient).
No GPU in cloud sessions: for heavy 3D use `notebooks/render_on_gpu.ipynb` on **Kaggle** (free ~30 GPU h/week, phone-verify, turn on GPU + Internet) or Colab. The notebook clones **main**, so merge first.

## 1. Pick the format
| Format | When | Renderer | Time on CPU |
|---|---|---|---|
| **Skit (no narrator)** | "Doing X: Now vs. Then", history jokes, characters arguing | `skit/skit.py` | ~2.5 min / 40 s |
| **Narrated explainer** | "Why FIFA removed…", fact countdowns | `explainer/render.py` | ~3 min / 60 s (needs images) |
| **3D characters** | realistic people instead of cartoons | `three_d/character.py` → stills → skit engine | ~1 min per still |

The skit format needs **no outside images** (Poly Haven backgrounds + drawn characters), so it is the default.

## 2. Writing the episode (all formats)
Formula: **ordinary modern action + specific era & place + one real shocking fact + a visual payoff**, ending on a line that loops back to the opening.
- Hook in second one: title card ≤ 6 words, the absurd image first.
- A cut / new beat every **1.2–2.5 s**; an SFX on every reveal (`whoosh`, `impact`, `pop`, `scratch`, `crowd`, `whistle`, `riser`).
- Fact-check every claim; put the sources as a comment at the top of the episode file (see `skit/episodes/coffee.py`).
- 30–45 s for skits, 45–65 s for explainers.
- Series ideas: "Buying X in [era]", "Ordering X: Now vs. Then", "Why [rule] got banned", "The creature that…".

## 3A. Skit — step by step
1. `cp skit/episodes/coffee.py skit/episodes/<topic>.py`
2. **CHARS** — `Char(NAME, voice, kind, skin=(r,g,b), speed, side, **style)`
   - kinds: `hoodie` (the recurring host: orange hoodie + beanie), `cap` (modern worker), `wig` (17th–18th c. man), `bonnet` (period woman), `king`.
   - style keys: `coat, hair, beanie, apron, capcol, stubble`.
   - Kokoro voices that work: `am_puck` (host), `am_michael`, `am_adam`, `af_nicole`, `af_bella`, `bm_lewis`, `bm_george`, `bf_emma`, `bf_isabella`. Keep the host's voice the same across episodes.
3. **SCENES** — `bg="bg/<polyhaven_name>.jpg"`, `yaws={CHAR: degrees, "two": degrees}` (where in the 360 photo each character's shot looks), `grade` (`cool` / `warm` / `gold`), `counter` (`modern` / `wood` / none), `ambience` (`cafe` / `tavern`), `music` (`lofi` / `harpsichord`), `pair=[A, B]` for two-shots. New location: browse polyhaven.com/hdris, add the name to `setup_assets.sh`, rerun it.
4. **BEATS** — one dict per line/card, in order:
   - dialogue: `dict(scene=, who=, say=, mood=)` + optional `shot="two"`, `listener_mood=`, `punch`, `shake`, `slowzoom`, `enter`, `hold=sec`, `stamp=("TEXT",(r,g,b))`, `stamp_at=sec`, `sfx=["pop", ("crowd", 1.7)]`, first beat `title=[l1, l2], title_dur=`.
   - moods: `neutral bored dead hopeful shock angry annoyed proud disgust blank stern sheepish`.
   - cards: `dict(card="era", big="1670s", small="(London, England)", scene=, dur=)`, `dict(card="parchment", lines=[(text, size), ...], dur=)`, `dict(card="black", text="11 days later...", dur=)`.
   - insert: `dict(insert="coffee", scene=, dur=)` (googly-eyed object close-up; add new inserts in `skit.py`).
   - subtitles are lowercase; CAPS in `say` = shouted.
5. Render: `python skit/skit.py skit/episodes/<topic>.py out/<topic>.mp4`
6. Check: extract 4–6 frames (`ffmpeg -ss T -i out.mp4 -frames:v 1 f.jpg`) and look at them before sending. Typical fixes: yaw pointing at a wall, subtitle covering a face, beat too long (> 3 s → split it).

## 3B. Narrated explainer — step by step
1. Folder `explainer/episodes/<topic>/` with `script.txt` (one sentence per line, punchy).
2. Voice: `python common/voiceover.py explainer/episodes/<topic> am_michael` → `voiceover.wav` + `timings.json` (line start/end).
3. Images in `img/` (CC0/Commons/uploaded; record credits in `credits.txt`). ~1 image per 2 s.
4. `episode.py`: `WATERMARK`, `KEYWORDS` (gold-highlighted caption words), `SCENES = [S(t0, t1, "img/x.jpg", zoom=(a,b), pan=, focus=, flash=)]` timed to `timings.json`, plus overlays (`badge`, `era`, `stamp`, `score`, `clock`) and sfx. Copy `golden_goal/episode.py`.
5. `python explainer/render.py explainer/episodes/<topic>/episode.py out/<topic>.mp4`
- Status: `golden_goal` has script + plan (`wikimedia_picks.txt`) but **no images** (Wikimedia kept returning 429). Re-try slowly, or ask the user to upload ~20 photos.

## 3C. Realistic 3D characters (hybrid) — step by step
`three_d/character.py` builds a MakeHuman body (age/weight/gender targets, arms down), fitted eyes, teeth, SSS skin with pores, particle hair/brows/stubble, coat shell + cravat + buttons, expression shape keys, lit by a Poly Haven HDRI.
```bash
RES=0.5 SAMPLES=64 python three_d/character.py keeper shock out/keeper_shock.png
```
- Presets in `CHARACTERS` (`keeper`, `king`, `you`); moods in `MOODS` (`neutral talk shock annoyed proud angry disgust blink`, built from MakeHuman expression units).
- Env vars: `RES`, `SAMPLES`, `NOHAIR=1` (fast test), `HAIRSYS=wig,brows` (subset).
- Quality = good video-game character, not photoreal. Known issues: blurry brows, wig curls undefined, jabot hidden by coat, face a bit dark.

**Planned next job (paused by the owner, ~1.5 h): the coffee skit with 3D characters.**
1. Add presets: `you` (orange hoodie, beanie, short hair), `cashier` (female barista, cap + apron), `wife` (female, bonnet, red dress), finish `king` (crown, robe). Female needs `gender=0.0` and a long-hair/bonnet style.
2. Batch-render stills: for every (character, mood used in `skit/episodes/coffee.py`) render mouth closed / half / open (scale `mouth-open`) + one blink → ~50 PNGs, transparent background (`film_transparent`) so the skit engine can composite them on its own backgrounds. One Blender process per character, reuse the scene, only change shape-key values between renders.
3. In `skit/skit.py`, add a `Char` kind `"sprite"` that picks the PNG by mood + mouth amplitude (the RMS envelope already computed) and blink timer, instead of drawing the 2D face.
4. Render `out/coffee_3d.mp4`, check frames, commit on `claude/3d-characters`.

## 4. Delivery checklist
- 1080x1920, 30 fps, H.264, loudness −14 LUFS (both renderers do this).
- Look at frames yourself before sending; send the MP4 with SendUserFile.
- Commit episode files (not `out/`) on a `claude/...` branch; open a PR.

## Repo state (Dec 2026)
- `main`: skit engine, coffee episode, explainer, sfx/voice tools, GPU notebook, playbook.
- `claude/3d-characters`: adds `three_d/character.py` + this skill.
- `claude/great-keller-arh1fm` (another session): `test_shorts/diamond_wall.py`, a blocky-3D football test short. Not merged; review before reusing.
- Finished 2D skit: `out/coffee.mp4` (local only — re-render with step 3A).
