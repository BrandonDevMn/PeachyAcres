#!/usr/bin/env python3
"""Writes golf's pictures from the user's source art (docs/ux/art.md): four grounds, and everything else cut out of its magenta or
green. It also traces the four hazards, so the game's edges are the pictures' edges (GOLF-12).

frontend/art/golf/*.png -> frontend/public/games/golf/*.webp and frontend/src/golf/shapes.ts
Run from the repo root:  python3 frontend/scripts/make-golf.py
"""

from math import cos, pi, sin
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

from cutout import cut_out, shrink

ROOT = Path(__file__).resolve().parent.parent
ART = ROOT / "art" / "golf"
OUT = ROOT / "public" / "games" / "golf"
OUT.mkdir(parents=True, exist_ok=True)
GREEN = {"ball-blueberry", "ball-plum", "ball-blackberry"}
BALLS = [f"ball-{b}" for b in ("peach", "blueberry", "lemon", "plum", "cherry", "watermelon", "coconut", "blackberry")]
# How wide each is served, about three times what it's shown at on the user's phone.
WIDTHS = {"rail": 330, "post": 72, "hole": 108, "pond": 480, "soil": 480, "leaves": 480, "ice": 640, "hay": 180, "flag": 90, "pot": 120, "crate": 120, "snowman": 126} | {b: 120 for b in BALLS}
HAZARDS = ("pond", "soil", "leaves", "ice")
RAYS = 48


def green_out(path: Path) -> Image.Image:
    """A blue or purple thing cut out of its green (magenta would take holes out of it). Its rim takes the outline's colour."""
    rgb = np.array(Image.open(path).convert("RGB"))
    away = rgb[..., 1].astype(int) - np.maximum(rgb[..., 0], rgb[..., 2]) > 60
    inside = ~ndimage.binary_dilation(away, iterations=3)
    near = ndimage.distance_transform_edt(~inside, return_distances=False, return_indices=True)
    alpha = np.where(ndimage.binary_dilation(away), 0, 255)
    return Image.fromarray(np.dstack([rgb[near[0], near[1]], alpha]).astype(np.uint8))


def save(image: Image.Image, name: str, most: int = 200_000) -> None:
    for quality in range(88, 40, -4):
        image.save(OUT / f"{name}.webp", "WEBP", quality=quality, method=6)
        if (OUT / f"{name}.webp").stat().st_size < most:
            break
    print(name, image.size, (OUT / f"{name}.webp").stat().st_size)


def trace(image: Image.Image, water: bool) -> list[float]:
    """How far the picture (the pond: its water) reaches from its middle on each ray, as a share of its width."""
    rgba = np.array(image).astype(int)
    solid = rgba[..., 3] > 128
    if water:
        solid &= rgba[..., 2] > rgba[..., 0] + 40
        solid |= (rgba[..., 1] > rgba[..., 0] + 15) & (rgba[..., 3] > 128)  # the lily pads
    h, w = solid.shape
    out = []
    for i in range(RAYS):
        a = 2 * pi * i / RAYS
        far = 0.0
        for r in range(0, w):
            x, y = int(w / 2 + r * cos(a)), int(h / 2 + r * sin(a))
            if not (0 <= x < w and 0 <= y < h):
                break
            if solid[y, x]:
                far = r
        out.append(round(far / w, 3))
    return out


for season in ("spring", "summer", "fall", "winter"):
    save(Image.open(ART / f"golf-ground-{season}.png").convert("RGB"), f"ground-{season}", 260_000)
shapes, tall = {}, {}
for name, width in WIDTHS.items():
    path = ART / f"golf-{name}.png"
    thing = green_out(path) if name in GREEN else cut_out(path)
    thing = thing.crop(thing.getbbox())
    tall[name] = round(thing.height / thing.width, 3)
    if name in HAZARDS:
        shapes[name] = trace(thing, name == "pond")
    save(shrink(thing, (width, round(width * thing.height / thing.width))), name)

lines = ["// Written by scripts/make-golf.py from the user's art. Don't edit it here.", "", "/** GOLF-12: how far each hazard reaches from its middle, going round clockwise from the right, as a share of its width. */", "export const HAZARD_SHAPES = {"]
lines += [f"  {n}: [{', '.join(str(v) for v in shapes[n])}]," for n in HAZARDS]
lines += ["} as const;", "", "/** Each picture's height for a width of 1. */", "export const TALL = {"]
lines += [f"  {n}: {tall[n]}," for n in WIDTHS if not n.startswith("ball")]
lines += ["} as const;", ""]
(ROOT / "src" / "golf").mkdir(exist_ok=True)
(ROOT / "src" / "golf" / "shapes.ts").write_text("\n".join(lines))
