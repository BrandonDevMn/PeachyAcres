#!/usr/bin/env python3
"""Writes Mexican Train's pictures from the user's source art (docs/ux/art.md), cut out of their magenta or green.

frontend/art/train/*.png -> frontend/public/games/train/*.webp
Run from the repo root:  python3 frontend/scripts/make-mexican-train.py
"""

from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

from cutout import shrink

ROOT = Path(__file__).resolve().parent.parent
ART = ROOT / "art" / "train"
OUT = ROOT / "public" / "games" / "train"
OUT.mkdir(parents=True, exist_ok=True)
FRUITS = ("peach", "blueberry", "lemon", "plum", "cherry", "watermelon", "coconut", "blackberry")
GREEN = {"train-blueberry", "train-plum", "train-blackberry"}
# Every engine sits at the same place on its picture, and both signals too, so one box fits all of them.
ENGINE = (115, 92, 1428, 954)
CAB = (712, 92, 1348, 728)
SIGNAL = (455, 112, 1016, 1132)


def cut(name: str) -> Image.Image:
    """As in make-peachy-dash.py: the background goes, the cab's window too, and the rim takes the outline's colour."""
    rgb = np.array(Image.open(ART / f"{name}.png").convert("RGB")).astype(int)
    away = (rgb[..., 1] - np.maximum(rgb[..., 0], rgb[..., 2]) if name in GREEN else np.minimum(rgb[..., 0], rgb[..., 2]) - rgb[..., 1]) > 70
    inside = ~ndimage.binary_dilation(away, iterations=3)
    near = ndimage.distance_transform_edt(~inside, return_distances=False, return_indices=True)
    return Image.fromarray(np.dstack([rgb[near[0], near[1]], np.where(ndimage.binary_dilation(away), 0, 255)]).astype(np.uint8))


def save(image: Image.Image, wide: int, to: str) -> None:
    path = OUT / f"{to}.webp"
    shrink(image, (wide, round(wide * image.height / image.width))).save(path, "WEBP", quality=88, method=6)
    print(to, image.size, path.stat().st_size)


for who in (*FRUITS, "mexican"):
    engine = cut(f"train-{who}")
    save(engine.crop(ENGINE), 240, f"engine-{who}")
    if who != "mexican":
        save(engine.crop(CAB), 144, f"face-{who}")
for name, to, wide in (("domino-face", "domino", 144), ("domino-back", "back", 144), ("train-station", "station", 240)):
    thing = cut(name)
    save(thing.crop(thing.getbbox()), wide, to)
for name in ("signal-open", "signal-closed"):
    save(cut(name).crop(SIGNAL), 72, name)
