#!/usr/bin/env python3
"""Cuts the 21 character icons (spec 003) out of the user's sheet into frontend/public/characters.

Run from the repo root:  python3 frontend/scripts/make-character-icons.py
Needs: pip install opencv-python-headless numpy

Source: frontend/art/character-icons-source.png, a 4 x 6 grid of portraits with dark borders.
Three portraits are skipped on purpose (too close to famous characters): see SKIP.
Each icon is a square cut around the portrait, saved at 216 x 216 (72 points at 3x).
"""

from pathlib import Path

import cv2
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "art" / "character-icons-source.png"
OUT = ROOT / "public" / "characters"
SIZE = 216

# Inner edges of each grid cell (inside the dark border lines), measured from the sheet.
ROWS = [(10, 245), (257, 477), (489, 682), (695, 883), (895, 1059), (1071, 1243)]
COLS = [(11, 309), (320, 621), (632, 934), (945, 1246)]

# Reading order of the sheet. None marks the portraits left out (mermaid, elf archer, princess).
IDS = [
    "robot", "farmer", None, "knight",
    "witch", "wizard", None, "vampire",
    "ghost", "fairy", "archer", "pirate",
    None, "viking", "soldier", "plague-doctor",
    "mushroom", "fox", "dryad", "frog",
    "beekeeper", "cactus", "rogue", "lilac",
]


def cut(img: np.ndarray, top: int, bottom: int, left: int, right: int) -> np.ndarray:
    cell = img[top + 3 : bottom - 3, left + 3 : right - 3]
    h, w = cell.shape[:2]
    # Centre the square on the portrait: columns that differ from the cell's background colour.
    bg = np.median(cell[:6].reshape(-1, 3), axis=0)
    diff = np.abs(cell.astype(int) - bg).sum(axis=2) > 60
    xs = np.flatnonzero(diff.any(axis=0))
    centre = (xs[0] + xs[-1]) // 2 if xs.size else w // 2
    side = min(h, w)
    x0 = int(np.clip(centre - side // 2, 0, w - side))
    return cv2.resize(cell[h - side :, x0 : x0 + side], (SIZE, SIZE), interpolation=cv2.INTER_AREA)


def main() -> None:
    img = cv2.imread(str(SOURCE), cv2.IMREAD_COLOR)
    OUT.mkdir(parents=True, exist_ok=True)
    for i, icon_id in enumerate(IDS):
        if icon_id is None:
            continue
        (top, bottom), (left, right) = ROWS[i // 4], COLS[i % 4]
        cv2.imwrite(str(OUT / f"{icon_id}.png"), cut(img, top, bottom, left, right))


if __name__ == "__main__":
    main()
