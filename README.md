# shorts-factory

Code-only production of vertical (1080x1920) Shorts / Reels / TikToks. Free and open-source:
no paid generators, no stock-photo keys.

| Folder | What it makes |
|---|---|
| `skit/` | **No-narrator character skits** ("Ordering Coffee: Now vs. Then..."): cartoon characters on real 360-photo locations, a voice per character, talking mouths, shot/reverse-shot cuts, subtitles, era cards, stamps, synthesised SFX and period music |
| `explainer/` | **Narrated fact explainers** (FIFA golden-goal style): voiceover, word-by-word captions, scoreboards, running clocks, slam stamps, zoom/pan, SFX + music |
| `three_d/` | **Realistic 3D characters** (Blender + MakeHuman): body shape, real eyes, teeth, skin with pores, strand hair/brows/stubble, period clothing, expressions (`neutral talk shock annoyed proud angry disgust blink`), lit by real locations. `python three_d/character.py keeper shock` |
| `common/` | Shared: synthesised sound effects/music (`sfx.py`), narrated voiceover tool (`voiceover.py`) |
| `notebooks/render_on_gpu.ipynb` | One-click rendering on a **free GPU** (Kaggle or Google Colab) |
| `docs/playbook.md` | Style analysis of the reference videos + production playbook |
| `.claude/skills/make-short/` | Step-by-step instructions for Claude (any account) to make a new video |

## Quick start
```bash
pip install -r requirements.txt     # + "pip install bpy" for 3D
bash setup_assets.sh                # downloads the free voice model, locations, MakeHuman data
python skit/skit.py skit/episodes/coffee.py out/coffee.mp4
```
Narrated explainer: put images in `explainer/episodes/<name>/img/`, write `script.txt`, then
```bash
python common/voiceover.py explainer/episodes/golden_goal am_michael
python explainer/render.py explainer/episodes/golden_goal/episode.py out/golden_goal.mp4
```

## Writing a new skit
Copy `skit/episodes/coffee.py`. Each beat is one line of dialogue (`who`, `say`, `mood`) or a card/insert.
Moods: neutral, bored, dead, hopeful, shock, angry, annoyed, proud, disgust, blank, stern, sheepish.
Extras per beat: `punch`, `shake`, `slowzoom`, `enter`, `hold`, `stamp=("TEXT", (r,g,b))`, `sfx=[...]`.
Locations: any of Poly Haven's ~1,000 CC0 360 photos (add the name to `setup_assets.sh`).

## Credits & licences
- Voices: [Kokoro](https://github.com/hexgrad/kokoro) (Apache-2.0) via [kokoro-onnx](https://github.com/thewh1teagle/kokoro-onnx)
- Locations: [Poly Haven](https://polyhaven.com) (CC0)
- 3D humans: [MakeHuman](https://github.com/makehumancommunity/makehuman) assets (CC0), rendered with [Blender](https://www.blender.org)
- All sound effects and music are synthesised in code.
