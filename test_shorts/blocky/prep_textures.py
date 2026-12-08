"""Cut face / torso textures and sample kit colours from the player reference images.

    python test_shorts/blocky/prep_textures.py <messi_body> <messi_faces> <ronaldo_body> <ronaldo_faces>
Writes test_shorts/blocky/players/<name>/{face_neutral,face_shock,face_happy,torso,icon}.png + colors.json
"""
import json
import os
import sys

import numpy as np
from PIL import Image
from scipy import ndimage as nd

HERE = os.path.dirname(os.path.abspath(__file__))

SPEC = {
    "messi": dict(
        faces=[(90, 150, 385, 495), (485, 160, 782, 500), (864, 160, 1192, 505)],
        torso=(280, 405, 566, 763),
        colors=dict(hair=(420, 85), skin=(360, 175), beard=(410, 382), sleeve=(215, 470), band=(215, 553),
                    arm=(200, 650), shorts=(350, 830), stripe=(285, 840), sock=(320, 1030), sockband=(320, 985),
                    boot=(310, 1120), shirt=(300, 600)),
        # leg layout (fractions of leg height from top): shorts, skin, sock, boot
        leg=dict(shorts=0.36, skin=0.46, boot=0.86), arm=dict(sleeve=0.42, band=0.06),
    ),
    "ronaldo": dict(
        faces=[(100, 120, 365, 500), (495, 120, 760, 505), (890, 120, 1158, 520)],
        torso=(302, 398, 535, 726),
        colors=dict(hair=(420, 90), skin=(420, 180), beard=(420, 330), sleeve=(255, 470), band=(250, 540),
                    arm=(215, 640), shorts=(350, 800), stripe=(350, 800), sock=(330, 990), sockband=(330, 945),
                    boot=(300, 1100), shirt=(330, 600), fade=(312, 185)),
        leg=dict(shorts=0.36, skin=0.48, boot=0.86), arm=dict(sleeve=0.38, band=0.06),
    ),
}


def sample(a, xy, r=4):
    x, y = xy
    return [int(v) for v in np.median(a[y - r:y + r, x - r:x + r].reshape(-1, 3), 0)]


def face_tex(im, box, skin, hair, px=64):
    a = np.asarray(im.crop(box).convert("RGB")).astype(int)
    white = a.min(2) > 228
    lab, _ = nd.label(white)
    border = set(np.unique(np.r_[lab[0], lab[-1], lab[:, 0], lab[:, -1]])) - {0}
    bg = np.isin(lab, list(border))
    h = a.shape[0]
    top = np.zeros_like(bg)
    top[: int(h * 0.3)] = True
    a[bg & top] = hair
    a[bg & ~top] = skin
    img = Image.fromarray(a.astype(np.uint8))
    w = px
    hh = int(px * img.height / img.width)
    return img.resize((w, hh), Image.LANCZOS)   # mild pixelation to match the blocky bodies


def main(mb, mf, rb, rf):
    for name, body, faces in (("messi", mb, mf), ("ronaldo", rb, rf)):
        s = SPEC[name]
        out = os.path.join(HERE, "players", name)
        os.makedirs(out, exist_ok=True)
        B = Image.open(body).convert("RGB")
        Fi = Image.open(faces).convert("RGB")
        a = np.asarray(B).astype(int)
        cols = {k: sample(a, v) for k, v in s["colors"].items()}
        cols["leg"], cols["armlayout"] = s["leg"], s["arm"]
        for nm, box in zip(("neutral", "shock", "happy"), s["faces"]):
            face_tex(Fi, box, cols["skin"], cols["hair"]).save(os.path.join(out, f"face_{nm}.png"))
        B.crop(s["torso"]).resize((64, int(64 * (s["torso"][3] - s["torso"][1]) / (s["torso"][2] - s["torso"][0]))),
                                  Image.LANCZOS).save(os.path.join(out, "torso.png"))
        x0, y0, x1, y1 = s["faces"][0]
        Fi.crop((x0 - 10, y0 - 40, x1 + 10, y1)).resize((180, int(180 * (y1 - y0 + 40) / (x1 - x0 + 20))),
                                                        Image.LANCZOS).save(os.path.join(out, "icon.png"))
        json.dump(cols, open(os.path.join(out, "colors.json"), "w"), indent=1)
        print(name, cols)


if __name__ == "__main__":
    main(*sys.argv[1:5])
