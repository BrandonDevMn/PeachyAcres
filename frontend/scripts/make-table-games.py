#!/usr/bin/env python3
"""Writes chess's, carrom's and poker's pictures from the user's source art (docs/ux/art.md), cut out of their magenta or green.

frontend/art/{chess,carrom,poker}/*.png -> frontend/public/games/{chess,carrom,poker}/*.webp
Run from the repo root:  python3 frontend/scripts/make-table-games.py
"""

from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

from cutout import cut_out, shrink

ROOT = Path(__file__).resolve().parent.parent
ART = ROOT / "art"
OUT = ROOT / "public" / "games"
GREEN = {"poker-chip-blue", "poker-chip-purple"}
# Every chess piece is cut to this same square, so the set keeps its one scale and one bottom line.
PIECE = (62, 62, 962, 962)


def green_out(path: Path) -> Image.Image:
    """A blue or purple thing cut out of its green, as in make-golf.py."""
    rgb = np.array(Image.open(path).convert("RGB"))
    away = rgb[..., 1].astype(int) - np.maximum(rgb[..., 0], rgb[..., 2]) > 60
    inside = ~ndimage.binary_dilation(away, iterations=3)
    near = ndimage.distance_transform_edt(~inside, return_distances=False, return_indices=True)
    return Image.fromarray(np.dstack([rgb[near[0], near[1]], np.where(ndimage.binary_dilation(away), 0, 255)]).astype(np.uint8))


def save(image: Image.Image, to: str, most: int) -> None:
    path = OUT / f"{to}.webp"
    path.parent.mkdir(parents=True, exist_ok=True)
    for quality in range(88, 40, -4):
        image.save(path, "WEBP", quality=quality, method=6)
        if path.stat().st_size < most:
            break
    print(to, image.size, path.stat().st_size)


def round_thing(name: str, to: str, width: int) -> None:
    path = ART / name.split("-")[0] / f"{name}.png"
    thing = green_out(path) if name in GREEN else cut_out(path)
    save(shrink(thing.crop(thing.getbbox()), (width, width)), to, 40_000)


for side in ("light", "dark"):
    for piece in ("king", "queen", "rook", "bishop", "knight", "pawn"):
        save(shrink(cut_out(ART / "chess" / f"chess-{side}-{piece}.png").crop(PIECE), (180, 180)), f"chess/{side}-{piece}", 40_000)
    save(Image.open(ART / "chess" / f"chess-square-{side}.png").convert("RGB").resize((512, 512), Image.LANCZOS), f"chess/square-{side}", 60_000)
save(Image.open(ART / "chess" / "games-table.png").convert("RGB"), "chess/table", 260_000)
save(Image.open(ART / "carrom" / "carrom-board.png").convert("RGB").resize((1200, 1200), Image.LANCZOS), "carrom/board", 260_000)
for disc in ("white", "black", "queen"):
    round_thing(f"carrom-{disc}", f"carrom/{disc}", 96)
for striker in ("orange-peach", "orange-sun", "teal-leaf", "teal-star"):
    round_thing(f"carrom-striker-{striker}", f"carrom/{striker}", 160)
for chip in ("red", "orange", "yellow", "green", "teal", "blue", "purple", "black"):
    round_thing(f"poker-chip-{chip}", f"poker/{chip}", 144)
round_thing("poker-dealer", "poker/dealer", 96)
table = cut_out(ART / "poker" / "poker-table.png")
table = table.crop(table.getbbox())
print("table's shape", round(table.height / table.width, 3))
save(shrink(table, (1000, round(1000 * table.height / table.width))), "poker/table", 200_000)
