---
name: football-test-shorts
description: Makes 15-second vertical (1080x1920) blocky-3D football "test" Shorts in the style of the viral "Can X survive Y?" Minecraft-armour test videos - two caricature footballers take turns shooting at a diamond wall, one fails (ball bounces back into his face), one shatters it, with an "icon VS icon" header that turns into a tick/cross, glossy studio floor, synthesised SFX and a "WHO'S NEXT?" end card. Use when the user asks for a football test short, a blocky/Minecraft-style footballer video, "Messi vs Ronaldo" style test videos, wants to add a new player, or uploads a blocky footballer body image or a 3-face expression sheet.
---

# Football test shorts (blocky 3D)

Everything is code in this repo: no Blender, no GPU, no paid APIs, no network. One video renders in about
80 seconds on CPU.

| Path | What it is |
|---|---|
| `test_shorts/blocky/render.py` | The renderer: tiny 3D engine, poses/animation, wall + shard physics, header UI, audio |
| `test_shorts/blocky/prep_textures.py` | Turns a player's two images into textures |
| `test_shorts/blocky/grid.py` | Draws a pixel grid on an image so you can read crop boxes |
| `test_shorts/blocky/source/<name>/` | A player's `body.*`, `faces.*` and `spec.json` (the only inputs) |
| `test_shorts/blocky/players/<name>/` | Generated textures (commit them too) |
| `test_shorts/diamond_wall.py` | Older 2D version; `render.py` imports its text/icon/ball helpers, so keep it |
| `common/sfx.py` | Synthesised sound effects and music bed |

Background reading, only when needed:
- `references/format.md`: what the reference videos do (timing, header, camera, ending) and video ideas.
- `references/image-prompts.md`: prompts the user can paste into an image generator for a new player.

## Not inside the shorts-factory repo?
If `test_shorts/blocky/render.py` doesn't exist where you are working (for example, the skill was uploaded
on its own), the code ships with the skill in `code/`. Copy it into the working folder first, keeping the
layout:
```bash
cp -r <this skill's folder>/code/. .     # gives ./test_shorts/... and ./common/sfx.py
```
`code/` is a snapshot of the repo files listed above. When working inside the repo, use the repo's copies.

## Setup (once per machine)
```bash
pip install numpy pillow scipy soundfile     # ffmpeg must be on PATH
```

## Making a video

### 1. Decide the cast and the outcome
Ask, or take from the request: which player **fails** (round 1) and which **wins** (round 2). List
existing players with `ls test_shorts/blocky/source`. If both already exist, skip to step 4.

### 2. Get images for each new player
Each player needs two images on a plain white background, straight front view:
- **body**: full-body blocky figure, head to boots, arms slightly away from the body.
- **faces**: three blocky heads side by side: neutral, shocked (mouth open), happy (big grin).

If the user has none, give them the prompts in `references/image-prompts.md`. Check what they send:
white background, front view, the full body, three faces in that order. Ask for a redo rather than fight
a bad image.

### 3. Add the player
```bash
mkdir -p test_shorts/blocky/source/<name>
cp <body image>  test_shorts/blocky/source/<name>/body.png    # .jpg is fine too
cp <faces image> test_shorts/blocky/source/<name>/faces.jpg
mkdir -p out && cp test_shorts/blocky/source/ronaldo/spec.json test_shorts/blocky/source/<name>/spec.json
python test_shorts/blocky/grid.py test_shorts/blocky/source/<name>/body.png  out/<name>_body_grid.png
python test_shorts/blocky/grid.py test_shorts/blocky/source/<name>/faces.jpg out/<name>_faces_grid.png
```
Look at both grid images and edit `spec.json`:
- `faces`: three `[x0, y0, x1, y1]` boxes: hair line (just below spiky tips) down to the chin, **ears
  left out**. The heads in a generated sheet are rarely evenly spaced: measure each one.
- `torso`: the shirt front on the **body** image, collar to hem, sleeves left out. Never take the torso
  from the faces sheet: it usually carries crests and sponsor logos.
- `colors`: an `[x, y]` point inside each colour region of the body image: `hair`, `skin`, `beard`
  (use the chin if clean-shaven), `sleeve`, `band` (sleeve cuff), `arm` (skin), `shorts`, `stripe`,
  `sock`, `sockband`, `boot`, `shirt`, and optional `fade` (short sides of a fade haircut).
- `leg` / `arm`: where each band ends as a fraction of the limb from the top. The defaults suit most images.
- `style`: `hair` is `"long"` (hair covers the back of the head) or `"fade"`; `beard` true/false;
  `shorts_stripe` true if the shorts have a contrasting side stripe.
- `celebration`: the word that pops up when this player wins ("SIUUU!", "VAMOS!", ...). Keep it short
  and uppercase; the pixel font has no emoji.

### 4. Build textures and look at them
```bash
python test_shorts/blocky/prep_textures.py <name>
```
Open every PNG in `test_shorts/blocky/players/<name>/`. Each face should be a full head from the hair line
to the chin, with no white corners and no ears. `torso.png` should show the number and no logos. If a face is
cut off on one side, widen that box in `spec.json` and run it again.

### 5. Preview stills before rendering
```bash
PREVIEW=0.3,1.7,2.5,4.2,6.2,7.8,9.6,12.5 python test_shorts/blocky/render.py out/check.mp4 --fail <a> --win <b>
```
Stills are written as `out/check_<time>.png`, about 1 s each. What each time should show:

| t (s) | Expect |
|---|---|
| 0.3 | wall dropping in, round-1 player standing, header popping in |
| 1.7 | round-1 player mid-kick (leg swung back or forward) |
| 2.5 | ball hitting round-1 player's face, shocked face, wall cracked |
| 4.2 | round-1 player sitting on the floor, cross on his side of the header |
| 6.2 | round-2 player in power stance, celebration word on screen |
| 7.8 | wall exploding into diamond blocks, tick on his side |
| 9.6 | round-2 player landed arms-out, happy face, celebration word |
| 12.5 | end card: WHO'S NEXT?, both players, results row, COMMENT A PLAYER |

Check that nobody is cut off by the frame edge and that the faces are the right way up.

### 6. Render and check
```bash
python test_shorts/blocky/render.py out/<a>_vs_<b>.mp4 --fail <a> --win <b>
ffmpeg -v error -y -i out/<a>_vs_<b>.mp4 -vf "fps=1.6,scale=180:320,tile=12x2" -frames:v 1 out/sheet.png
ffprobe -v error -show_entries format=duration:stream=codec_name -of csv=p=0 out/<a>_vs_<b>.mp4
```
Look at the sheet. Expect a 15 s duration with an `h264` and an `aac` stream. You cannot hear the audio,
so tell the user to listen to it.

### 7. Deliver
Send the MP4. `out/`, `*.mp4` and `*.wav` are gitignored, so the video never goes into git. Commit
`source/<name>/` and `players/<name>/` so other accounts can render the same player.

## Timeline (all in `render.py`, top of file)
`R1=0` round 1 · `M_KICK 1.74` · `M_HIT 2.04` wall cracks · `M_BONK 2.42` ball hits face · `M_VERD 2.9` ·
`R2=5.0` round 2 · `R_KICK 7.5` · `R_HIT 7.72` shatter · `R_VERD 8.1` · `R_JUMP 8.6` · `R_LAND 9.2` ·
`END=11.0` end card · `DUR=15`. Sounds in `build_audio()` are tied to the same constants, so move them
together. Poses are in `fail_pose()`, `win_pose()` and `end_pose()`. Angles are in degrees through
`R_()`, and `seg(t, a, b)` ramps 0 to 1 between a and b.

## Changing the test (not just the players)
The wall test is the only one built so far. A new test ("Can goalkeeper gloves stop it?", a steel net and
so on) means code changes in `render.py`:
- the target object: `WX0..WZ1` size and position, `wall_textures()` / `diamond_tile()` for the look;
- where the ball hits: `IMPACT`;
- the ball path: `ball_state()`;
- the break-up effect: `simulate_shards()`;
- the right-hand header icon: `pix_icon("gem")` in `main()`.

Copy `render.py` to a new file per test rather than piling flags onto one.

## Rules
- Make caricatures, not lookalikes, and use no club crests, national badges, kit-maker or sponsor logos in
  textures. Kit colours and shirt numbers are enough for people to recognise a player.
- Test their shots, not their bodies. No gore, no weapons aimed at real players. The comic bonk and
  fall-over is as far as it goes.
- Don't copy Minecraft's own characters, item icons or textures. The blocky look is fine; Mojang's assets
  are not.
- Suggest the user labels uploads as animation or parody, and doesn't imply the players endorse anything.

## Gotchas
- `rm` with a shell variable (`rm -f $P/*`) is blocked by the safety check. Write previews to a new folder.
- An image generator that refuses a real name: describe the hair, beard, kit colours and number instead.
- The textures are small and pixelated on purpose (64 px wide faces) to match the blocky bodies. Don't
  raise the resolution: smooth faces on block bodies look pasted on.
