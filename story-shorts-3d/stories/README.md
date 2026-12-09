# Videos made with this skill

Each folder is one finished video, packaged so any account with this skill can rebuild it exactly or use it as a template.

| folder | video | length | status |
|---|---|---|---|
| `penalties/` | Ronaldo vs Messi - one penalty each | 19.9 s, 1080x1920 | lint clean, QA pass - ready to re-render |
| `market/` | The Market - slap in a market (implied), crowd steps in, arrest | 55.9 s, 720x1280 | QA pass when rendered; **fails the newer lint gate** - fix before re-rendering (see its VIDEO.md) |

Every folder holds:
- `VIDEO.md` - the brief, the rules it follows, the staging plan, exact commands, known issues.
- `video.json` - build settings (Kokoro voices, speed, render height, concurrency, output file name).
- `script.txt` - the voice-over script (`tag: text [pause]`).
- `make_film.py` - writes `engine/public/film/film.json` (shots, cast, camera, sound plan).
- `build/voice.wav`, `build/words.json` - the exact voice-over and word timings used, so a rebuild matches the
  delivered video without downloading the TTS model.

## Rebuild a video

```
cd story-shorts-3d
(cd engine && npm install)                 # first time only (see SKILL.md "Setup")
bash stories/build.sh penalties            # voice -> film -> lint -> mix -> render -> QA
bash stories/build.sh penalties --stills   # also writes a contact sheet of one frame per shot
bash stories/build.sh market --no-render   # stop after the mix
bash stories/build.sh <name> --tts         # re-synthesize the voice (needs the Kokoro model, SKILL.md "Setup")
```
The build stops at the lint step if any frame has a collision, a framing error or a camera snap.
Output: `engine/out/<out from video.json>`. Only one film can be built at a time (they share `engine/public/film/`).

## Make a new video from one of these

Copy the closest folder to `stories/<new-name>/`, rewrite `script.txt`, edit `video.json`, run
`bash stories/build.sh <new-name> --tts --stills --no-render`, then re-author `make_film.py` against the printed word
indices until lint is clean and the contact sheet looks right, then build without `--no-render`.
