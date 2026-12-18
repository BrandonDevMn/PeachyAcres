#!/usr/bin/env python3
"""Cuts menu and item icons (specs 005 to 008) into frontend/public/menus and frontend/public/items.

Run from the repo root:  python3 frontend/scripts/make-menu-icons.py
Needs: pip install opencv-python-headless numpy

Sources: frontend/art/*-icon-source.png, each one rounded tile on black. The black outside the
rounded corners becomes transparent. Saved at 240 x 240 (enough for 40 points at 3x, and larger).
"""

from pathlib import Path

import cv2
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
PUBLIC = ROOT / "public"
SIZE = 240

# (output path under public/, source file, tile edges top, bottom, left, right measured from the art)
ICONS = [
    ("menus/crossroads.png", ROOT / "art" / "crossroads-icon-source.png", (44, 1207, 45, 1204)),
    ("menus/peachyville.png", ROOT / "art" / "peachyville-icon-source.png", (24, 1213, 34, 1220)),
    ("menus/your-page.png", ROOT / "art" / "your-page-icon-source.png", (39, 1211, 45, 1210)),
    ("menus/inventory.png", ROOT / "art" / "inventory-backpack-icon-source.png", (38, 1210, 42, 1208)),
    ("menus/settings.png", ROOT / "art" / "settings-icon-source.png", (38, 1210, 42, 1210)),
    ("menus/profile.png", ROOT / "art" / "profile-icon-source.png", (38, 1210, 43, 1210)),
    ("items/gold.png", ROOT / "art" / "gold-icon-source.png", (38, 1210, 42, 1209)),
    ("items/fishing-pole.png", ROOT / "art" / "fishing-pole-icon-source.png", (64, 1197, 64, 1189)),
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
    for out, source, (top, bottom, left, right) in ICONS:
        target = PUBLIC / out
        target.parent.mkdir(parents=True, exist_ok=True)
        img = cv2.imread(str(source), cv2.IMREAD_COLOR)
        cv2.imwrite(str(target), cut(img, top, bottom, left, right))


if __name__ == "__main__":
    main()
