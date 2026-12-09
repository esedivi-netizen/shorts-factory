# shorts-factory

Code-only production of vertical (1080x1920) Shorts / Reels / TikToks. Free and open-source:
no paid generators, no stock-photo keys.

| Folder | What it makes |
|---|---|
| `skit/` | **No-narrator character skits** ("Ordering Coffee: Now vs. Then..."): cartoon characters on real 360-photo locations, a voice per character, talking mouths, shot/reverse-shot cuts, subtitles, era cards, stamps, synthesised SFX and period music |
| `explainer/` | **Narrated fact explainers** (FIFA golden-goal style): voiceover, word-by-word captions, scoreboards, running clocks, slam stamps, zoom/pan, SFX + music |
| `test_shorts/blocky/` | **Blocky 3D football test shorts** ("Can X survive Y?" format): jointed block footballers skinned from two images per player, swappable faces, diamond-wall test with shard physics. Step-by-step: [`.claude/skills/football-test-shorts/SKILL.md`](.claude/skills/football-test-shorts/SKILL.md) |
| `three_d/` | **Realistic 3D characters** (Blender + MakeHuman), lit by the same real locations. Work in progress |
| `common/` | Shared: synthesised sound effects/music (`sfx.py`), narrated voiceover tool (`voiceover.py`) |
| `notebooks/render_on_gpu.ipynb` | One-click rendering on a **free GPU** (Kaggle or Google Colab) |
| `docs/playbook.md` | Style analysis of the reference videos + production playbook |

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

## Football test shorts
```bash
pip install numpy pillow scipy soundfile
python test_shorts/blocky/render.py out/messi_vs_ronaldo.mp4 --fail messi --win ronaldo
```
Adding a player, previewing, checks and rules are in the `football-test-shorts` skill
(`.claude/skills/football-test-shorts/`). Claude Code picks it up automatically in this repo.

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
