#!/usr/bin/env python3
"""Writes the playing cards' pictures from the user's source art (docs/ux/art.md): the four animal suits (black on white, coloured
here), the aces and face cards (on magenta), and the back.

frontend/art/cards/*.png -> frontend/public/cards/*.webp
Run from the repo root:  python3 frontend/scripts/make-cards.py
"""

from pathlib import Path

import numpy as np
from PIL import Image

from cutout import cut_out, shrink

ROOT = Path(__file__).resolve().parent.parent
ART = ROOT / "art" / "cards"
OUT = ROOT / "public" / "cards"
OUT.mkdir(parents=True, exist_ok=True)
RED, DARK = (185, 28, 28), (73, 49, 39)
SUITS = {"dog": RED, "hen": RED, "pig": DARK, "cow": DARK}


def square(picture: Image.Image, side: int) -> Image.Image:
    """The picture without its empty edges, in the middle of a square."""
    picture = picture.crop(picture.getbbox())
    long = max(picture.size)
    whole = Image.new("RGBA", (long, long))
    whole.paste(picture, ((long - picture.width) // 2, (long - picture.height) // 2))
    return shrink(whole, (side, side))


for suit, colour in SUITS.items():
    ink = 255 - np.array(Image.open(ART / f"suit-{suit}.png").convert("L"))
    flat = np.dstack([np.full_like(ink, c) for c in colour] + [ink])
    square(Image.fromarray(flat), 128).save(OUT / f"suit-{suit}.webp", "WEBP", lossless=True, method=6)
    # An ace has magenta shut in behind its wreath, and nothing purple of its own.
    for rank in ("ace", "jack", "queen", "king"):
        square(cut_out(ART / f"{rank}-{suit}.png", holes=rank == "ace"), 192).save(OUT / f"{rank}-{suit}.webp", "WEBP", quality=88, method=6)

Image.open(ART / "card-back.png").convert("RGB").resize((300, 420), Image.LANCZOS).save(OUT / "back.webp", "WEBP", quality=88, method=6)

for f in sorted(OUT.iterdir()):
    print(f.name, Image.open(f).size, f.stat().st_size)
