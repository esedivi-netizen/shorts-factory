#!/usr/bin/env python3
"""Contact sheet: sheet.py <dir> <out.png> [cols] [width]  - every PNG in <dir>, labelled with its frame number."""
import sys, glob, os
from PIL import Image, ImageDraw
d, out = sys.argv[1], sys.argv[2]; cols = int(sys.argv[3]) if len(sys.argv) > 3 else 6; tw = int(sys.argv[4]) if len(sys.argv) > 4 else 240
fs = sorted(glob.glob(os.path.join(d, "*.png")))
ims = [Image.open(f).convert("RGB") for f in fs]; th = int(tw * ims[0].height / ims[0].width)
rows = -(-len(ims) // cols); S = Image.new("RGB", (cols * tw, rows * th), "#111")
for i, (f, im) in enumerate(zip(fs, ims)):
    x, y = (i % cols) * tw, (i // cols) * th
    S.paste(im.resize((tw, th)), (x, y)); dr = ImageDraw.Draw(S); dr.rectangle([x, y, x + 64, y + 16], fill="#000"); dr.text((x + 3, y + 2), f"{i+1}:{os.path.basename(f)[1:6]}", fill="#ff0")
S.save(out); print(out, S.size)
