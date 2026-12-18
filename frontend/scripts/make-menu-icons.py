#!/usr/bin/env python3
"""Cuts menu icons (spec 005) into frontend/public/menus.

Run from the repo root:  python3 frontend/scripts/make-menu-icons.py
Needs: pip install opencv-python-headless numpy

Sources: frontend/art/*-icon-source.png, each one rounded tile on black. The black outside the
rounded corners becomes transparent. Saved at 240 x 240 (enough for 40 points at 3x, and larger).
"""

from pathlib import Path

import cv2
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "menus"
SIZE = 240

# (id, source file, tile edges top, bottom, left, right measured from the art)
ICONS = [
    ("crossroads", ROOT / "art" / "crossroads-icon-source.png", (44, 1207, 45, 1204)),
    ("peachyville", ROOT / "art" / "peachyville-icon-source.png", (24, 1213, 34, 1220)),
    ("your-page", ROOT / "art" / "your-page-icon-source.png", (39, 1211, 45, 1210)),
]


def cut(img: np.ndarray, top: int, bottom: int, left: int, right: int) -> np.ndarray:
    tile = img[top : bottom + 1, left : right + 1].copy()
    h, w = tile.shape[:2]
    dark = (tile.astype(int).sum(axis=2) < 60).astype(np.uint8)
    outside = np.zeros((h + 2, w + 2), np.uint8)
    for x, y in ((0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)):
        if dark[y, x]:
            cv2.floodFill(dark, outside, (x, y), 2)
    alpha = np.where(dark == 2, 0, 255).astype(np.uint8)
    side = max(h, w)
    square = np.zeros((side, side, 4), np.uint8)
    y0, x0 = (side - h) // 2, (side - w) // 2
    square[y0 : y0 + h, x0 : x0 + w] = np.dstack([tile, alpha])
    return cv2.resize(square, (SIZE, SIZE), interpolation=cv2.INTER_AREA)


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    for icon_id, source, (top, bottom, left, right) in ICONS:
        img = cv2.imread(str(source), cv2.IMREAD_COLOR)
        cv2.imwrite(str(OUT / f"{icon_id}.png"), cut(img, top, bottom, left, right))


if __name__ == "__main__":
    main()
