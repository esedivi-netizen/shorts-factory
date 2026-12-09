"""Draw a labelled pixel grid over an image so you can read crop boxes for spec.json.

    python test_shorts/blocky/grid.py test_shorts/blocky/source/kane/body.png out/kane_body_grid.png
Red lines every 100 px (labelled), yellow every 50 px.
"""
import sys

from PIL import Image, ImageDraw

src, dst = sys.argv[1], sys.argv[2]
im = Image.open(src).convert("RGB")
d = ImageDraw.Draw(im)
for x in range(0, im.width, 50):
    d.line([(x, 0), (x, im.height)], fill=(255, 0, 0) if x % 100 == 0 else (255, 200, 0), width=1)
    if x % 100 == 0:
        d.text((x + 2, 2), str(x), fill=(255, 0, 0))
for y in range(0, im.height, 50):
    d.line([(0, y), (im.width, y)], fill=(255, 0, 0) if y % 100 == 0 else (255, 200, 0), width=1)
    if y % 100 == 0:
        d.text((2, y + 2), str(y), fill=(255, 0, 0))
im.save(dst)
print("wrote", dst, im.size)
