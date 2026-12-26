#!/usr/bin/env python3
"""Writes the mini games' pictures from the user's source art (docs/ux/art.md): three backgrounds, three rock tiles, and six
things cut out of their magenta.

frontend/art/mini-games/*.png -> frontend/public/games/mini/*.webp
Run from the repo root:  python3 frontend/scripts/make-mini-games.py
"""

from pathlib import Path

from PIL import Image

from cutout import cut_out, shrink

ROOT = Path(__file__).resolve().parent.parent
ART = ROOT / "art" / "mini-games"
OUT = ROOT / "public" / "games" / "mini"
OUT.mkdir(parents=True, exist_ok=True)
MAX_BYTES = 250_000
TILE = 240
# The second tile's crack is too thin to see on a small tile, so it takes on half of the third's.
HALF = {"dig-rock-2": "dig-rock-3"}
# How wide each cut-out thing is served, about three times what it's shown at.
WIDTHS = {"tug-shadow": 480, "tug-bobber": 160, "chop-trunk": 420, "chop-branch": 480, "chop-stump": 760, "chop-hive": 300}


def save(image: Image.Image, name: str) -> None:
    for quality in range(88, 40, -4):
        image.save(OUT / f"{name}.webp", "WEBP", quality=quality, method=6)
        if (OUT / f"{name}.webp").stat().st_size < MAX_BYTES:
            break
    print(name, image.size, (OUT / f"{name}.webp").stat().st_size)


for name in ("tug-water", "dig-wall", "chop-forest"):
    save(Image.open(ART / f"{name}.png").convert("RGB"), name)
for name in ("dig-rock-1", "dig-rock-2", "dig-rock-3"):
    tile = Image.open(ART / f"{name}.png").convert("RGB")
    if name in HALF:
        tile = Image.blend(tile, Image.open(ART / f"{HALF[name]}.png").convert("RGB"), 0.5)
    save(tile.resize((TILE, TILE), Image.LANCZOS), name)
for name, width in WIDTHS.items():
    thing = cut_out(ART / f"{name}.png", holes=name in ("tug-bobber", "chop-branch"))
    thing = thing.crop(thing.getbbox())
    save(shrink(thing, (width, round(width * thing.height / thing.width))), name)
