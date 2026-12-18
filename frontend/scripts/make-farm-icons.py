#!/usr/bin/env python3
"""Cuts the 4 farm icons (spec 004) out of the user's sheet into frontend/public/farms.

Run from the repo root:  python3 frontend/scripts/make-farm-icons.py
Needs: pip install opencv-python-headless numpy

Source: frontend/art/farm-icons-source.png, four rounded tiles with a dark outline on a plain
background, 2 x 2. Each tile keeps its own outline; the background outside the rounded corners
becomes transparent. Saved at 432 x 432 (144 points at 3x).
"""

from pathlib import Path

import cv2
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "art" / "farm-icons-source.png"
OUT = ROOT / "public" / "farms"
SIZE = 432

# Tile edges measured from the sheet (rows, then columns), in reading order.
ROWS = [(60, 604), (648, 1191)]
COLS = [(71, 607), (651, 1182)]
IDS = ["cottage", "tech-dome", "swamp-hut", "desert-oasis"]


def cut(img: np.ndarray, top: int, bottom: int, left: int, right: int) -> np.ndarray:
    tile = img[top - 2 : bottom + 3, left - 2 : right + 3].copy()
    h, w = tile.shape[:2]
    bg = img[5, 5].astype(int)
    near_bg = (np.abs(tile.astype(int) - bg).sum(axis=2) < 40).astype(np.uint8)
    # Only the background connected to the corners goes transparent, not sky inside the tile.
    outside = np.zeros((h + 2, w + 2), np.uint8)
    for x, y in ((0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)):
        if near_bg[y, x]:
            cv2.floodFill(near_bg, outside, (x, y), 2)
    alpha = np.where(near_bg == 2, 0, 255).astype(np.uint8)
    rgba = np.dstack([tile, alpha])
    side = max(h, w)
    square = np.zeros((side, side, 4), np.uint8)
    square[(side - h) // 2 : (side - h) // 2 + h, (side - w) // 2 : (side - w) // 2 + w] = rgba
    return cv2.resize(square, (SIZE, SIZE), interpolation=cv2.INTER_AREA)


def main() -> None:
    img = cv2.imread(str(SOURCE), cv2.IMREAD_COLOR)
    OUT.mkdir(parents=True, exist_ok=True)
    for i, icon_id in enumerate(IDS):
        (top, bottom), (left, right) = ROWS[i // 2], COLS[i % 2]
        cv2.imwrite(str(OUT / f"{icon_id}.png"), cut(img, top, bottom, left, right))


if __name__ == "__main__":
    main()
