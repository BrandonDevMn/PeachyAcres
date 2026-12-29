#!/usr/bin/env python3
"""Writes Garden Snakes' pictures, and the thumb controls', from the user's source art (docs/ux/art.md), cut out of their magenta or green.

frontend/art/snakes/*.png -> frontend/public/games/snakes/*.webp and public/games/controls/*.webp
Run from the repo root:  python3 frontend/scripts/make-garden-snakes.py
"""

from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = Path(__file__).resolve().parent.parent
ART = ROOT / "art" / "snakes"
OUT = ROOT / "public" / "games"
for folder in ("snakes", "controls"):
    (OUT / folder).mkdir(parents=True, exist_ok=True)
GREEN = {"snake-blue", "snake-purple", "snake-pink"}
SNAKES = ("red", "orange", "yellow", "green", "white", "blue", "purple", "pink")
CELL = 128


def cut(name: str) -> Image.Image:
    """As in make-peachy-cart.py: the background goes, holes too, and the rim takes the outline's colour."""
    rgb = np.array(Image.open(ART / f"{name}.png").convert("RGB")).astype(int)
    away = (rgb[..., 1] - np.maximum(rgb[..., 0], rgb[..., 2]) if name in GREEN else np.minimum(rgb[..., 0], rgb[..., 2]) - rgb[..., 1]) > 70
    inside = ~ndimage.binary_dilation(away, iterations=3)
    near = ndimage.distance_transform_edt(~inside, return_distances=False, return_indices=True)
    return Image.fromarray(np.dstack([rgb[near[0], near[1]], np.where(ndimage.binary_dilation(away), 0, 255)]).astype(np.uint8))


def small(image: Image.Image, size: tuple[int, int]) -> Image.Image:
    """With soft edges: snakes turn, so nothing is drawn dot for dot."""
    return image.convert("RGBa").resize(size, Image.BOX).convert("RGBA")


def save(image: Image.Image, name: str) -> None:
    path = OUT / f"{name}.webp"
    image.save(path, "WEBP", quality=90, method=6)
    print(name, image.size, path.stat().st_size)


for snake in SNAKES:
    # In a row: the head, eating, dizzy, the two body pieces and the tail, each in the middle of its cell.
    sheet = cut(f"snake-{snake}")
    out = Image.new("RGBA", (CELL * 6, CELL))
    for i in range(6):
        cell = sheet.crop((i % 3 * 512, i // 3 * 512, i % 3 * 512 + 512, i // 3 * 512 + 512))
        x0, y0, x1, y1 = cell.getbbox()
        middle = Image.new("RGBA", (512, 512))
        middle.paste(cell.crop((x0, y0, x1, y1)), ((512 - x1 + x0) // 2, (512 - y1 + y0) // 2))
        print(snake, i, (x1 - x0, y1 - y0))
        out.paste(small(middle, (CELL, CELL)), (i * CELL, 0))
    save(out, f"snakes/{snake}")
    save(small(cut(f"snake-{snake}").crop((0, 0, 512, 512)).crop((60, 90, 452, 482)), (144, 144)), f"snakes/face-{snake}")
save(Image.open(ART / "field-ground.png").convert("RGB").resize((512, 512), Image.BOX), "snakes/ground")
edge = cut("field-edge")
print("the hedge is", edge.getbbox()[3], "of 512 high")
save(small(edge.crop((0, 0, 1536, 320)), (768, 160)), "snakes/edge")
save(small(cut("field-corner"), (512, 512)), "snakes/corner")
for thing in ("ring", "knob", "boost"):
    whole = cut(f"control-{thing}")
    whole = whole.crop(whole.getbbox())
    save(small(whole, (264, 264)), f"controls/{thing}")
