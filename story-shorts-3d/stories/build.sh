#!/usr/bin/env bash
# Rebuild one video end to end:  bash stories/build.sh <name> [--tts] [--stills] [--no-render]
#   1 voice     uses the committed build/voice.wav + words.json (identical timings); --tts re-synthesizes with Kokoro
#   2 film      make_film.py -> engine/public/film/film.json
#   3 lint      every frame: collisions, framing, camera snaps (stops the build on any problem)
#   4 stills    --stills: one look-dev frame per shot -> engine/out/<name>_sheet.png (look at it)
#   5 mix       audio/mix.py -> engine/public/film/mix.wav (-14 LUFS, <= -1 dBTP)
#   6 render    engine/out/<out from video.json>
#   7 qa        engine/scripts/qa.py must print no FAIL
# Settings per video live in stories/<name>/video.json (voices, speed, render height, concurrency, output name).
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"; NAME="${1:?usage: build.sh <story-name> [--tts] [--stills] [--no-render]}"; shift
S="$ROOT/stories/$NAME"; [ -f "$S/video.json" ] || { echo "no $S/video.json"; exit 1; }
cfg() { python3 -c "import json,sys;print(json.load(open('$S/video.json'))['$1'])"; }
TTS=0; STILLS=0; RENDER=1
for a in "$@"; do case "$a" in --tts) TTS=1;; --stills) STILLS=1;; --no-render) RENDER=0;; esac; done
mkdir -p "$S/build" "$ROOT/engine/public/film"
if [ "$TTS" = 1 ] || [ ! -f "$S/build/voice.wav" ]; then
  python3 "$ROOT/audio/tts.py" "$S/script.txt" --out "$S/build" --voices "$(cfg voices)" --speed "$(cfg speed)"
fi
cp "$S/build/voice.wav" "$ROOT/engine/public/film/voice.wav"
python3 "$S/make_film.py"
cd "$ROOT/engine"
node scripts/render.mjs lint
if [ "$STILLS" = 1 ]; then
  rm -rf "out/$NAME-stills"
  node scripts/render.mjs still "$(python3 scripts/frames.py public/film/film.json)" --scale 0.4 --out "out/$NAME-stills"
  python3 scripts/sheet.py "out/$NAME-stills" "out/${NAME}_sheet.png" 6 240
fi
(cd "$ROOT/audio" && python3 mix.py ../engine/public/film/film.json)
[ "$RENDER" = 1 ] || exit 0
OUT="out/$(cfg out)"; H="$(cfg height)"
if [ "$H" = 1920 ]; then node scripts/render.mjs video --conc "$(cfg conc)" --out "$OUT"
else node scripts/render.mjs video --conc "$(cfg conc)" --props "{\"height\":$H}" --out "$OUT"; fi
python3 scripts/qa.py "$OUT" public/film/film.json
echo "done: engine/$OUT"
