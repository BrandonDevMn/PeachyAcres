#!/usr/bin/env python3
"""Writes Peachy Dash's pictures from the user's source art (docs/ux/art.md), cut out of their magenta or green.

frontend/art/dash/*.png -> frontend/public/games/dash/*.webp
Run from the repo root:  python3 frontend/scripts/make-peachy-dash.py

Everything is served at the size it's drawn, two dots to a unit of the level (src/dash/paint.ts), with hard edges, so nothing is
shrunk on the phone.
"""

from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = Path(__file__).resolve().parent.parent
ART = ROOT / "art" / "dash"
OUT = ROOT / "public" / "games" / "dash"
OUT.mkdir(parents=True, exist_ok=True)
GREEN = {"run-blueberry", "run-plum", "run-blackberry", "foe-crow"}
FRUITS = ("peach", "blueberry", "lemon", "plum", "cherry", "watermelon", "coconut", "blackberry")


def cut(name: str) -> Image.Image:
    """As in make-peachy-cart.py: the background goes, holes too, and the rim takes the outline's colour."""
    rgb = np.array(Image.open(ART / f"{name}.png").convert("RGB")).astype(int)
    away = (rgb[..., 1] - np.maximum(rgb[..., 0], rgb[..., 2]) if name in GREEN else np.minimum(rgb[..., 0], rgb[..., 2]) - rgb[..., 1]) > 70
    inside = ~ndimage.binary_dilation(away, iterations=3)
    near = ndimage.distance_transform_edt(~inside, return_distances=False, return_indices=True)
    return Image.fromarray(np.dstack([rgb[near[0], near[1]], np.where(ndimage.binary_dilation(away), 0, 255)]).astype(np.uint8))


def small(image: Image.Image, size: tuple[int, int]) -> Image.Image:
    done = np.array(image.convert("RGBa").resize(size, Image.BOX).convert("RGBA"))
    done[..., 3] = np.where(done[..., 3] > 110, 255, 0)
    return Image.fromarray(done)


def save(image: Image.Image, name: str, lossless: bool = True) -> None:
    path = OUT / f"{name}.webp"
    image.save(path, "WEBP", lossless=lossless, quality=100 if lossless else 88, method=6)
    print(name, image.size, path.stat().st_size)


def row(name: str, cells: int, across: int, cell: tuple[int, int], served: int, to: str) -> None:
    """A sheet's cells, side by side."""
    sheet = cut(name)
    out = Image.new("RGBA", (served * cells, served))
    for i in range(cells):
        x, y = i % across * cell[0], i // across * cell[1]
        out.paste(small(sheet.crop((x, y, x + cell[0], y + cell[1])), (served, served)), (i * served, 0))
    save(out, to)


def whole(name: str, to: str, wide: int) -> None:
    thing = cut(name)
    thing = thing.crop(thing.getbbox())
    save(small(thing, (wide, round(wide * thing.height / thing.width))), to)


for fruit in FRUITS:
    row(f"run-{fruit}", 6, 3, (512, 512), 96, f"run-{fruit}")
    stand = cut(f"run-{fruit}").crop((0, 0, 512, 512))
    stand = stand.crop(stand.getbbox())
    side = max(stand.size)
    face = Image.new("RGBA", (side, side))
    face.paste(stand, ((side - stand.width) // 2, side - stand.height))
    save(face.convert("RGBa").resize((144, 144), Image.BOX).convert("RGBA"), f"face-{fruit}", False)
row("foe-beetle", 3, 3, (512, 512), 76, "beetle")
row("foe-crow", 3, 3, (512, 512), 82, "crow")
whole("foe-hay", "hay", 56)
whole("foe-thorns", "thorns", 88)
whole("block-crate", "crate", 48)
whole("land-platform", "platform", 320)
whole("land-finish", "finish", 172)
flags = cut("land-checkpoint")
box = flags.getbbox()
for i, name in enumerate(("flag-down", "flag-up")):
    half = flags.crop((i * 768, box[1], (i + 1) * 768, box[3]))
    left = half.getbbox()[0]
    save(small(half.crop((left, 0, left + 420, half.height)), (round(420 * 104 / half.height), 104)), name)
grass = cut("land-grass")
full = np.array(grass)[..., 3].mean(axis=1) > 250
top, bottom = np.flatnonzero(full)[[0, -1]]
print("grass: the flat top is", round((top - grass.getbbox()[1]) / 4), "dots under the highest tuft")
save(small(grass.crop((0, grass.getbbox()[1], 1536, grass.getbbox()[3])), (384, round((grass.getbbox()[3] - grass.getbbox()[1]) / 4))), "grass")
save(Image.open(ART / "land-dirt.png").convert("RGB").resize((192, 192), Image.BOX), "dirt")
save(Image.open(ART / "back-far.png").convert("RGB").resize((1620, 540), Image.BOX), "far", False)
save(small(cut("back-near"), (1050, 350)), "near")
