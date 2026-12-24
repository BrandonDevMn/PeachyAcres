#!/usr/bin/env python3
"""Writes the Dice page's pictures from the user's source art (docs/ux/art.md): the eight dice, cut out of one sheet and all
at one scale, and the parchment they land on. Both come on magenta.

frontend/art/dice/*.png -> frontend/public/dice/*.webp
Run from the repo root:  python3 frontend/scripts/make-dice.py
"""

from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = Path(__file__).resolve().parent.parent
ART = ROOT / "art" / "dice"
OUT = ROOT / "public" / "dice"
OUT.mkdir(parents=True, exist_ok=True)
MAX_BYTES = 200_000
SIDES = (2, 4, 6, 8, 10, 12, 20, 100)  # the sheet's order, four to a row
DIE = 320
PARCHMENT = 1320


def cut_out(path: Path) -> Image.Image:
    """The magenta reachable from the edges goes; purple inside a die stays. The pinkish rim takes the outline's colour."""
    rgb = np.array(Image.open(path).convert("RGB")).astype(int)
    pink = np.minimum(rgb[..., 0], rgb[..., 2]) - rgb[..., 1]
    areas, _ = ndimage.label(pink > 60)
    edge = np.unique(np.concatenate([areas[0], areas[-1], areas[:, 0], areas[:, -1]]))
    away = np.isin(areas, edge[edge > 0])
    inside = ~ndimage.binary_dilation(away, iterations=3)
    nearest = ndimage.distance_transform_edt(~inside, return_distances=False, return_indices=True)
    clean = rgb[nearest[0], nearest[1]]
    alpha = np.where(ndimage.binary_dilation(away), 0, 255)
    return Image.fromarray(np.dstack([clean, alpha]).astype(np.uint8))


def shrink(image: Image.Image, size: tuple[int, int]) -> Image.Image:
    return image.convert("RGBa").resize(size, Image.LANCZOS).convert("RGBA")


sheet = cut_out(ART / "sheet.png")
w, h = sheet.width // 4, sheet.height // 2
dice = []
for n in range(8):
    cell = sheet.crop((n % 4 * w, n // 4 * h, (n % 4 + 1) * w, (n // 4 + 1) * h))
    dice.append(cell.crop(cell.getbbox()))
side = max(max(d.size) for d in dice) + 4
for sides, die in zip(SIDES, dice):
    square = Image.new("RGBA", (side, side))
    square.paste(die, ((side - die.width) // 2, (side - die.height) // 2))
    shrink(square, (DIE, DIE)).save(OUT / f"d{sides}.webp", "WEBP", quality=88, method=6)

parchment = cut_out(ART / "parchment.png")
parchment = parchment.crop(parchment.getbbox())
parchment = shrink(parchment, (PARCHMENT, round(PARCHMENT * parchment.height / parchment.width)))
for quality in range(88, 40, -4):
    parchment.save(OUT / "parchment.webp", "WEBP", quality=quality, method=6)
    if (OUT / "parchment.webp").stat().st_size < MAX_BYTES:
        break

for f in sorted(OUT.iterdir()):
    print(f.name, Image.open(f).size, f.stat().st_size)
