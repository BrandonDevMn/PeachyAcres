#!/usr/bin/env python3
"""Cuts large painted sheets on magenta into 48 x 48 icons (docs/ux/art.md, "Importing a zip").

    python3 frontend/scripts/import-pose-sheets.py <sheet.png> <columns> <id> [<id> ...]

The ids are in reading order. All pictures of a sheet of poses (ids that end in -1 to -4) share one scale and stand on
the same line, so a monster doesn't change size between poses. Then run make-pixel-icons.py.
Needs: pip install opencv-python-headless numpy pillow
"""

import re
import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

OUT = Path(__file__).resolve().parent.parent / "art" / "pixel"
GRID, SIZE, COLORS = 48, 46, 32


def widest_gap(empty: np.ndarray, near: float, reach: float) -> int:
    """The middle of the widest empty run around `near`."""
    best, start = (0, int(near)), None
    for i, e in enumerate([*empty, False]):
        if e and start is None:
            start = i
        elif not e and start is not None:
            middle = (start + i) // 2
            if abs(middle - near) < reach and i - start > best[0]:
                best = (i - start, middle)
            start = None
    return best[1]


def cells(solid: np.ndarray, columns: int, rows: int):
    h, w = solid.shape
    ys = [0, *(widest_gap(~solid.any(1), h * r / rows, h / rows * 0.3) for r in range(1, rows)), h]
    for y0, y1 in zip(ys, ys[1:]):
        band = ~solid[y0:y1].any(0)
        xs = [0, *(widest_gap(band, w * c / columns, w / columns * 0.35) for c in range(1, columns)), w]
        for x0, x1 in zip(xs, xs[1:]):
            part = solid[y0:y1, x0:x1]
            yy, xx = np.where(part.sum(1) > 2)[0], np.where(part.sum(0) > 2)[0]
            yield x0 + xx[0], y0 + yy[0], x0 + xx[-1] + 1, y0 + yy[-1] + 1


def few_colours(rgb: np.ndarray, solid: np.ndarray) -> np.ndarray:
    """At most COLORS. Counted by distinct colour, not by pixel, so a small bright eye keeps its own."""
    lab = cv2.cvtColor(rgb.astype(np.uint8), cv2.COLOR_RGB2LAB).astype(np.float32)
    points = lab[solid]
    distinct = np.unique((points / 6).round(), axis=0).astype(np.float32) * 6
    cv2.setRNGSeed(1)
    _, _, centres = cv2.kmeans(distinct, min(COLORS, len(distinct)), None, (3, 40, 0.5), 5, cv2.KMEANS_PP_CENTERS)
    nearest = ((points[:, None] - centres[None]) ** 2).sum(2).argmin(1)
    lab[solid] = centres[nearest]
    return cv2.cvtColor(lab.clip(0, 255).astype(np.uint8), cv2.COLOR_LAB2RGB)


def main() -> None:
    sheet, columns, ids = Path(sys.argv[1]), int(sys.argv[2]), sys.argv[3:]
    rgb = np.asarray(Image.open(sheet).convert("RGB")).astype(int)
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    clear = np.abs(rgb - [254, 1, 254]).max(2) < 70
    pinkish = (np.minimum(r, b) - g > 120) & (np.abs(r - b) < 60)
    for _ in range(4):  # the blended edge around a picture
        clear |= cv2.dilate(clear.astype(np.uint8), np.ones((3, 3), np.uint8)).astype(bool) & pinkish
    solid = ~clear
    boxes = list(cells(solid, columns, len(ids) // columns))
    poses = all(re.search(r"-[1-4]$", i) for i in ids)
    shared = max(max(x1 - x0, y1 - y0) for x0, y0, x1, y1 in boxes)
    for icon, (x0, y0, x1, y1) in zip(ids, boxes, strict=True):
        side = shared if poses else max(x1 - x0, y1 - y0)
        colour, alpha = np.zeros((side, side, 3)), np.zeros((side, side))
        top = side - (y1 - y0) if poses else (side - (y1 - y0)) // 2
        left = (side - (x1 - x0)) // 2
        a = solid[y0:y1, x0:x1].astype(float)
        colour[top : top + y1 - y0, left : left + x1 - x0] = rgb[y0:y1, x0:x1] * a[..., None]
        alpha[top : top + y1 - y0, left : left + x1 - x0] = a
        small, cover = (cv2.resize(v, (SIZE, SIZE), interpolation=cv2.INTER_AREA) for v in (colour, alpha))
        keep = cover >= 0.5
        flat = np.where(keep[..., None], small / np.maximum(cover, 1e-3)[..., None], 0).clip(0, 255)
        out = np.zeros((GRID, GRID, 4), np.uint8)
        out[1:-1, 1:-1, :3] = np.where(keep[..., None], few_colours(flat, keep), 0)
        out[1:-1, 1:-1, 3] = np.where(keep, 255, 0)
        Image.fromarray(out).save(OUT / f"{icon}.png")
        print(icon)


if __name__ == "__main__":
    main()
