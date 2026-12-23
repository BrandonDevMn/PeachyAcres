"""Shrink one large picture from an image generator to game size (docs/ux/art.md, "Importing").

  python3 -I import-big-picture.py scene big.png frontend/public/scenes/<id>-1.png   256 x 240, 64 colours
  python3 -I import-big-picture.py icon  big.png frontend/art/pixel/<id>.png         48 x 48, magenta around it removed
"""
import sys

from PIL import Image

SCENE, ICON = (256, 240), (48, 48)


def is_magenta(rgb):
    r, g, b = rgb
    return min(r, b) - g >= 60


def main(kind, source, target):
    big = Image.open(source).convert("RGB")
    if kind == "scene":
        big.resize(SCENE, Image.BOX).quantize(64, dither=Image.Dither.NONE).save(target, optimize=True)
        return
    small = big.resize(ICON, Image.BOX)
    colours = small.quantize(32, dither=Image.Dither.NONE).convert("RGB")
    out = colours.convert("RGBA")
    w, h = ICON
    # From the edges only, so purple inside the picture stays.
    todo = [(x, y) for x in range(w) for y in range(h) if x in (0, w - 1) or y in (0, h - 1)]
    seen = set()
    while todo:
        x, y = todo.pop()
        if (x, y) in seen or not (0 <= x < w and 0 <= y < h) or not is_magenta(small.getpixel((x, y))):
            continue
        seen.add((x, y))
        out.putpixel((x, y), (0, 0, 0, 0))
        todo += [(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)]
    out.save(target)


if __name__ == "__main__":
    main(*sys.argv[1:4])
