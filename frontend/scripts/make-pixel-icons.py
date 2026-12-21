#!/usr/bin/env python3
"""Builds the 48 x 48 pixel-art icons (docs/ux/design-system.md DS-4, docs/ux/art.md) into frontend/public/icons.

Run from the repo root:  python3 frontend/scripts/make-pixel-icons.py
Needs: pip install opencv-python-headless numpy pillow

For every icon id:
- a hand-made 48 x 48 PNG in frontend/art/pixel/<id>.png wins (copied as is, after checks);
- otherwise frontend/art/cut/<id>.png (today's large art) is converted: shrunk to 48 x 48,
  reduced to at most 32 colours (k-means, no dithering), edges made fully opaque or clear.
The ids are the file names in art/cut and art/pixel. frontend/src/icons.ts lists the same ids, and
a test checks the two agree.
"""

from pathlib import Path

import cv2
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
CUT = ROOT / "art" / "cut"
PIXEL = ROOT / "art" / "pixel"
OUT = ROOT / "public" / "icons"
GRID = 48
COLORS = 32


def convert(path: Path) -> Image.Image:
    im = cv2.imread(str(path), cv2.IMREAD_UNCHANGED)
    if im.shape[2] == 3:
        im = np.dstack([im, np.full(im.shape[:2], 255, np.uint8)])
    small = cv2.resize(im, (GRID, GRID), interpolation=cv2.INTER_AREA)
    alpha = np.where(small[..., 3] > 128, 255, 0).astype(np.uint8)
    lab = cv2.cvtColor(small[..., :3], cv2.COLOR_BGR2LAB).reshape(-1, 3).astype(np.float32)
    criteria = (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 30, 0.5)
    cv2.setRNGSeed(1)  # same input, same output
    _, labels, centers = cv2.kmeans(lab, COLORS, None, criteria, 5, cv2.KMEANS_PP_CENTERS)
    quant = centers[labels.flatten()].reshape(GRID, GRID, 3).astype(np.uint8)
    bgr = cv2.cvtColor(quant, cv2.COLOR_LAB2BGR)
    rgba = cv2.cvtColor(np.dstack([bgr, alpha]), cv2.COLOR_BGRA2RGBA)
    return Image.fromarray(rgba)


def save(img: Image.Image, target: Path) -> None:
    # A palette PNG keeps files tiny; at most COLORS colours plus transparency.
    img.quantize(colors=COLORS + 1, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE).save(target, optimize=True)


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    ids = sorted({p.stem for p in CUT.glob("*.png")} | {p.stem for p in PIXEL.glob("*.png")})
    for old in OUT.glob("*.png"):
        if old.stem not in ids:
            old.unlink()
    for icon_id in ids:
        hand = PIXEL / f"{icon_id}.png"
        if hand.exists():
            img = Image.open(hand).convert("RGBA")
            if img.size != (GRID, GRID):
                raise SystemExit(f"{hand} must be {GRID} x {GRID}, not {img.size}")
        else:
            img = convert(CUT / f"{icon_id}.png")
        save(img, OUT / f"{icon_id}.png")
    print(f"{len(ids)} icons written to {OUT}")


if __name__ == "__main__":
    main()
