#!/usr/bin/env python3
"""Writes Peachy Cart's pictures from the user's source art (docs/ux/art.md): eight carts cut out of their magenta or green, and the orchard.

frontend/art/cart/*.png -> frontend/public/games/cart/*.webp
Run from the repo root:  python3 frontend/scripts/make-peachy-cart.py

A cart's sheet has six angles, 3 across and 2 down: from behind, a little to the right, halfway, the side, coming, and the front. They become
one row, all at the same scale and place, so a cart never jumps when it turns. The game flips them for left.
"""

from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = Path(__file__).resolve().parent.parent
ART = ROOT / "art" / "cart"
OUT = ROOT / "public" / "games" / "cart"
OUT.mkdir(parents=True, exist_ok=True)
MAGENTA = ("peach", "lemon", "cherry", "watermelon", "coconut")
GREEN = ("blueberry", "plum", "blackberry")
# Each angle is this square of its cell, served this wide.
CELL, EDGE, SQUARE, SERVED = 512, 32, 448, 176


def cut(path: Path, green: bool = False) -> Image.Image:
    """The background goes, also where the picture shuts it in, and the rim takes the outline's colour."""
    rgb = np.array(Image.open(path).convert("RGB")).astype(int)
    away = (rgb[..., 1] - np.maximum(rgb[..., 0], rgb[..., 2]) if green else np.minimum(rgb[..., 0], rgb[..., 2]) - rgb[..., 1]) > 70
    inside = ~ndimage.binary_dilation(away, iterations=3)
    near = ndimage.distance_transform_edt(~inside, return_distances=False, return_indices=True)
    return Image.fromarray(np.dstack([rgb[near[0], near[1]], np.where(ndimage.binary_dilation(away), 0, 255)]).astype(np.uint8))


def small(image: Image.Image, size: tuple[int, int]) -> Image.Image:
    return image.convert("RGBa").resize(size, Image.BOX).convert("RGBA")


def save(image: Image.Image, name: str, quality: int = 90) -> None:
    path = OUT / f"{name}.webp"
    image.save(path, "WEBP", quality=quality, method=6)
    print(name, image.size, path.stat().st_size)


for fruit in MAGENTA + GREEN:
    sheet = cut(ART / f"cart-{fruit}.png", fruit in GREEN)
    row = Image.new("RGBA", (SERVED * 6, SERVED))
    for i in range(6):
        x, y = i % 3 * CELL + EDGE, i // 3 * CELL + EDGE
        angle = sheet.crop((x, y, x + SQUARE, y + SQUARE))
        if fruit == "peach" and i == 4:  # the one that was painted facing left
            angle = angle.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
        row.paste(small(angle, (SERVED, SERVED)), (i * SERVED, 0))
        if i == 5:
            face = angle.crop(angle.getbbox())
            side = max(face.size)
            square = Image.new("RGBA", (side, side))
            square.paste(face, ((side - face.width) // 2, side - face.height))
            save(small(square, (144, 144)), f"face-{fruit}")
    save(row, f"cart-{fruit}")
tree = cut(ART / "orchard-tree.png")
tree = tree.crop(tree.getbbox())
save(small(tree, (384, round(384 * tree.height / tree.width))), "tree")
save(Image.open(ART / "orchard-sky.png").convert("RGB").resize((1086, 362), Image.Resampling.BOX), "sky")
for ground in ("grass", "dirt"):
    save(Image.open(ART / f"ground-{ground}.png").convert("RGB").resize((512, 512), Image.Resampling.BOX), ground)
