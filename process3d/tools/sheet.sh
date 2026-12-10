#!/usr/bin/env bash
# Contact sheet: tools/sheet.sh <ep> <out.jpg> [n=24] [h=640] -> n evenly spaced stills tiled 6 wide
set -e
EP=$1; OUT=$2; N=${3:-24}; HH=${4:-640}
DIR=$(dirname "$0")/..; D=$(python3 -c "import json;print(json.load(open('$DIR/episodes/$EP/words.json'))['duration'])")
TS=$(python3 -c "print(','.join(f'{($D)*(i+0.5)/$N:.2f}' for i in range($N)))")
TMP=$(mktemp -d); node "$DIR/tools/render.mjs" still "$EP" "$TS" --h "$HH" --out "$TMP" >/dev/null
ffmpeg -v error -y -pattern_type glob -i "$TMP/*.jpg" -vf "scale=240:-1,tile=6x$(( (N+5)/6 ))" -frames:v 1 "$OUT"; rm -rf "$TMP"; echo "$OUT ($TS)"
