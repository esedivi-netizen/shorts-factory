#!/usr/bin/env bash
# Downloads the free assets the code needs (not stored in git because they are large).
set -e
cd "$(dirname "$0")"
mkdir -p assets/kokoro assets/bg out

# 1) Kokoro TTS model (Apache-2.0) from GitHub releases
K=https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0
[ -f assets/kokoro/kokoro.onnx ] || curl -sL -o assets/kokoro/kokoro.onnx $K/kokoro-v1.0.onnx
[ -f assets/kokoro/voices.bin ]  || curl -sL -o assets/kokoro/voices.bin  $K/voices-v1.0.bin

# 2) Real-location backgrounds: Poly Haven 360 photos (CC0)
for n in comfy_cafe castle_zavelstein_cellar old_hall ballroom courtyard; do
  [ -f assets/bg/$n.jpg ] || curl -sL -o assets/bg/$n.jpg \
    "https://dl.polyhaven.org/file/ph-assets/HDRIs/extra/Tonemapped%20JPG/$n.jpg"
done

# 3) MakeHuman base human, eyes and expression/body targets (CC0) for the 3D characters
if [ ! -d assets/makehuman ]; then
  git clone -q --depth 1 --filter=blob:none --sparse https://github.com/makehumancommunity/makehuman assets/makehuman
  git -C assets/makehuman sparse-checkout set makehuman/data/3dobjs makehuman/data/eyes \
    makehuman/data/targets/macrodetails makehuman/data/targets/expression
fi
# 4) Rhubarb Lip Sync (MIT): turns a voice wav into mouth-shape timings
if [ ! -x assets/rhubarb/rhubarb ]; then
  curl -sL -o /tmp/rhubarb.zip https://github.com/DanielSWolf/rhubarb-lip-sync/releases/download/v1.13.0/Rhubarb-Lip-Sync-1.13.0-Linux.zip
  unzip -q -o /tmp/rhubarb.zip -d assets && rm -rf assets/rhubarb && mv assets/Rhubarb-Lip-Sync-1.13.0-Linux assets/rhubarb
fi

# 5) rembg small background-removal model (u2netp, ~5 MB)
python3 -c "from rembg import new_session; new_session('u2netp')" >/dev/null 2>&1 || true

echo "assets ready"
