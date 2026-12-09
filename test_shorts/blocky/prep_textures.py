"""Turn a player's two reference images into textures for the blocky renderer.

Each player lives in test_shorts/blocky/source/<name>/:
    body.png|jpg   full-body blocky figure, straight front view, white background
    faces.png|jpg  3 heads side by side: neutral, shock, happy (white background)
    spec.json      crop boxes, colour sample points, hair/beard style, celebration text

    python test_shorts/blocky/prep_textures.py              # every player in source/
    python test_shorts/blocky/prep_textures.py messi kane   # just these
Writes test_shorts/blocky/players/<name>/{face_neutral,face_shock,face_happy,torso,icon}.png + colors.json
"""
import glob
import json
import os
import sys

import numpy as np
from PIL import Image
from scipy import ndimage as nd

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, "source")


def sample(a, xy, r=4):
    x, y = xy
    return [int(v) for v in np.median(a[y - r:y + r, x - r:x + r].reshape(-1, 3), 0)]


def face_tex(im, box, skin, hair, px=64):
    a = np.asarray(im.crop(box).convert("RGB")).astype(int)
    white = a.min(2) > 228
    lab, _ = nd.label(white)
    border = set(np.unique(np.r_[lab[0], lab[-1], lab[:, 0], lab[:, -1]])) - {0}
    bg = np.isin(lab, list(border))       # background showing round the head -> hair (top) / skin (rest)
    top = np.zeros_like(bg)
    top[: int(a.shape[0] * 0.3)] = True
    a[bg & top] = hair
    a[bg & ~top] = skin
    img = Image.fromarray(a.astype(np.uint8))
    return img.resize((px, int(px * img.height / img.width)), Image.LANCZOS)  # mild pixelation


def find(folder, stem):
    hits = [p for p in glob.glob(os.path.join(folder, stem + ".*")) if p.lower().endswith((".png", ".jpg", ".jpeg"))]
    if not hits:
        sys.exit(f"missing {stem}.png/.jpg in {folder}")
    return hits[0]


def prep(name):
    folder = os.path.join(SRC, name)
    s = json.load(open(os.path.join(folder, "spec.json")))
    out = os.path.join(HERE, "players", name)
    os.makedirs(out, exist_ok=True)
    body = Image.open(find(folder, "body")).convert("RGB")
    faces = Image.open(find(folder, "faces")).convert("RGB")
    a = np.asarray(body).astype(int)
    cols = {k: sample(a, v) for k, v in s["colors"].items()}
    cols.update(leg=s["leg"], armlayout=s["arm"], style=s.get("style", {}),
                celebration=s.get("celebration", "GOAL!"))
    for nm, box in zip(("neutral", "shock", "happy"), s["faces"]):
        face_tex(faces, box, cols["skin"], cols["hair"]).save(os.path.join(out, f"face_{nm}.png"))
    x0, y0, x1, y1 = s["torso"]
    body.crop((x0, y0, x1, y1)).resize((64, int(64 * (y1 - y0) / (x1 - x0))), Image.LANCZOS) \
        .save(os.path.join(out, "torso.png"))
    x0, y0, x1, y1 = s["faces"][0]
    faces.crop((x0 - 10, y0 - 40, x1 + 10, y1)).resize((180, int(180 * (y1 - y0 + 40) / (x1 - x0 + 20))),
                                                       Image.LANCZOS).save(os.path.join(out, "icon.png"))
    json.dump(cols, open(os.path.join(out, "colors.json"), "w"), indent=1)
    print(name, "->", out)


if __name__ == "__main__":
    names = sys.argv[1:] or sorted(os.path.basename(d) for d in glob.glob(os.path.join(SRC, "*")) if os.path.isdir(d))
    for n in names:
        prep(n)
