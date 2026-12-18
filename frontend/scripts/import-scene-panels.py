#!/usr/bin/env python3
"""Imports scenes delivered as a grid of panels, one per place (the way the artist sent them on
2026-12-18), instead of the two-frame template sheet.

    python3 frontend/scripts/import-scene-panels.py <image.png> <columns> <rows> <id,id,...>

Panels are found by their white gutters, in reading order. From each tall panel a window with the
scene's shape (256 x 240) is cut, starting a fixed share down the panel (ponds lower, to keep the
water and dock; tunnels higher, to keep the mouth and rails), shrunk to 256 x 240 and reduced to
64 colours. The same picture is used for both frames (no ripple until a second frame is drawn).
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent))
from art_sheets import SCENE_COLORS, SCENE_SIZE  # noqa: E402

SCENES = Path(__file__).resolve().parent.parent / "public" / "scenes"
TOP = {"pond": 0.36, "tunnel": 0.28}


def runs(share, length):
    """Stretches that aren't white gutter, longer than 50 pixels."""
    out, start = [], None
    for i in range(length):
        if share[i] < 0.9 and start is None:
            start = i
        if share[i] >= 0.9 and start is not None:
            out.append((start, i - 1))
            start = None
    if start is not None:
        out.append((start, length - 1))
    return [r for r in out if r[1] - r[0] > 50]


def main(path, columns, rows, ids):
    img = Image.open(path).convert("RGB")
    white = np.array(img).min(axis=2) > 235
    xs, ys = runs(white.mean(axis=0), img.width), runs(white.mean(axis=1), img.height)
    if len(xs) != columns or len(ys) != rows or len(ids) != columns * rows:
        sys.exit(f"Found {len(xs)} x {len(ys)} panels; expected {columns} x {rows} for {len(ids)} ids.")
    w, h = SCENE_SIZE
    for i, scene_id in enumerate(ids):
        (x0, x1), (y0, y1) = xs[i % columns], ys[i // columns]
        pw, ph = x1 - x0 + 1, y1 - y0 + 1
        ch = round(pw * h / w)
        top = min(y0 + round(ph * TOP["pond" if "pond" in scene_id else "tunnel"]), y1 + 1 - ch)
        out = img.crop((x0, top, x1 + 1, top + ch)).resize(SCENE_SIZE, Image.BOX)
        out = out.quantize(colors=SCENE_COLORS, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
        for frame in (1, 2):
            out.save(SCENES / f"{scene_id}-{frame}.png", optimize=True)
    print(f"{len(ids)} scenes imported.")


if __name__ == "__main__":
    if len(sys.argv) != 5:
        sys.exit(__doc__)
    main(sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4].split(","))
